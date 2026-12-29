"""One-time macOS administrator setup. No privileged process handles jobs."""
import grp
import hashlib
import os
from pathlib import Path
import plistlib
import pwd
import shutil
import stat
import subprocess as sp
import sys
import tempfile
import uuid

SLOTS = {'1': '', '2': '2', '3': '3'}
SLOT = sys.argv[2] if __name__ == '__main__' and len(sys.argv) == 3 else '1'
SUFFIX = SLOTS[SLOT]
USER = '_snacklistci' + SUFFIX
ROOT = Path('/private/var/snacklist-ci' + SUFFIX)
HOME = ROOT / 'home'
LABEL = 'app.snacklist.native-helper' + SUFFIX
SOCKET = '/private/var/run/' + LABEL + '.sock'
UNIT = Path('/Library/LaunchDaemons/' + LABEL + '.plist')
SOURCE = Path(__file__).resolve().parent


def dscl(record, key=None, value=None):
    command = ['/usr/bin/dscl', '.', '-create', record]
    if key:
        command.extend((key, str(value)))
    sp.run(command, check=True, stdin=sp.DEVNULL)


def account():
    # Fail on pre-existing names, UIDs, GIDs or files. Never adopt another user.
    users, groups = pwd.getpwall(), grp.getgrall()
    if any(u.pw_name == USER for u in users) or any(g.gr_name == USER for g in groups):
        raise SystemExit('Existing account. Inspect the installation before updating.')
    used = {u.pw_uid for u in users} | {g.gr_gid for g in groups}
    uid = next(i for i in range(472, 498) if i not in used)
    ROOT.mkdir(mode=0o755)
    group = '/Groups/' + USER
    person = '/Users/' + USER
    dscl(group)
    dscl(group, 'PrimaryGroupID', uid)
    dscl(group, 'GeneratedUID', str(uuid.uuid4()).upper())
    dscl(group, 'Password', '*')
    dscl(person)
    for name, value in {
        'UserShell': '/usr/bin/false', 'Password': '*', 'IsHidden': 1,
        'NFSHomeDirectory': HOME, 'GeneratedUID': str(uuid.uuid4()).upper(),
        'PrimaryGroupID': uid, 'UniqueID': uid, 'RealName': 'Snacklist simulator tests',
    }.items():
        dscl(person, name, value)
    HOME.mkdir(mode=0o700)
    os.chown(HOME, uid, uid)
    # The helper can write this one diagnostic file. The operator can read it.
    with (ROOT / 'latest.log').open('x') as log:
        os.fchown(log.fileno(), uid, grp.getgrnam('admin').gr_gid)
        os.fchmod(log.fileno(), 0o640)
    (ROOT / 'uid').write_text(str(uid))
    print('Created login-disabled test user', uid)


def identity(root, name):
    if root.is_symlink() or root.stat().st_uid or root.stat().st_mode & 0o022:
        raise SystemExit('Unexpected helper directory')
    uid = int((root / 'uid').read_text())
    home = root / 'home'
    user = pwd.getpwnam(name)
    if not (472 <= uid < 498 and user.pw_uid == user.pw_gid == uid and user.pw_dir == str(home)
            and user.pw_shell == '/usr/bin/false' and grp.getgrgid(uid).gr_name == name
            and grp.getgrnam('admin').gr_gid not in os.getgrouplist(name, uid)
            and home.is_dir() and not home.is_symlink() and home.stat().st_uid == uid
            and stat.S_IMODE(home.stat().st_mode) == 0o700):
        raise SystemExit('Unexpected worker identity')
    return uid


def driver_hashes(source):
    # Pin only the test entry points and toolchain. Package version bumps
    # are ordinary owner-reviewed changes, independent of this installation.
    paths = [
        '.github/actions/xcode/action.yml', '.fvmrc', 'scripts/flutter-version.sh', 'scripts/lib.sh',
        'scripts/gates/ios.sh', 'scripts/gates/ios-storekit.sh', 'scripts/ios/build-for-testing.sh',
        'scripts/release/qualify-mac.sh', 'scripts/release/ios-simulator.sh',
        'scripts/release/ios-smoke.rb', 'scripts/release/ios-smoke.swift',
        'scripts/app-shortcuts-bundle.py', 'scripts/siri-vocabulary.py', 'app/ios/HomeWidget/Tests/run.sh',
        'app/.ruby-version', 'app/Gemfile', 'app/Gemfile.lock',
    ]
    rows = []
    for path in paths:
        file = source / path
        if not stat.S_ISREG(file.lstat().st_mode) or file.resolve() != file:
            raise SystemExit('Expected a regular driver file')
        rows.append(hashlib.sha256(file.read_bytes()).hexdigest() + '  ' + path + '\n')
    return ''.join(rows)


def install(owner):
    identity(ROOT, USER)
    manifest = driver_hashes(SOURCE.parents[2])
    # One stable inode shared read-only by the three accounts. The kernel
    # holds the lock for a live test, so there is no stale PID to clean up.
    if SLOT == '1':
        lock = ROOT / 'simulator.lock'
        if not lock.exists():
            lock.touch(mode=0o644, exist_ok=False)
        if (not stat.S_ISREG(lock.lstat().st_mode) or lock.stat().st_uid or
                stat.S_IMODE(lock.stat().st_mode) != 0o644):
            raise SystemExit('Unexpected simulator lock')
    args = ['/usr/bin/python3', '-I', '-B', '-S', str(ROOT / 'helper.py'), str(owner)]
    if UNIT.is_symlink() or UNIT.exists() and plistlib.loads(UNIT.read_bytes()).get('ProgramArguments') != args:
        raise SystemExit('Existing service belongs to another installation')
    if sp.run(['/bin/launchctl', 'print', 'system/' + LABEL], stdout=sp.DEVNULL, stderr=sp.DEVNULL).returncode == 0:
        if not UNIT.is_file():
            raise SystemExit('Unknown existing launch daemon')
        sp.run(['/bin/launchctl', 'bootout', 'system/' + LABEL], check=True)
    for name in ['helper.py', 'native.sh']:
        src = SOURCE / name
        if not stat.S_ISREG(src.lstat().st_mode):
            raise SystemExit('Expected a regular source file')
        with tempfile.NamedTemporaryFile(dir=ROOT, delete=False) as dst, src.open('rb') as data:
            shutil.copyfileobj(data, dst)
            os.fchmod(dst.fileno(), 0o644)
        os.replace(dst.name, ROOT / name)
    with tempfile.NamedTemporaryFile(mode='w', dir=ROOT, delete=False) as dst:
        dst.write(manifest)
        os.fchmod(dst.fileno(), 0o644)
    os.replace(dst.name, ROOT / 'drivers.sha256')
    # launchd owns the socket. Only the operator UID can connect. launchd
    # drops privileges before starting Python, including for the first job.
    with tempfile.NamedTemporaryFile(dir=UNIT.parent, delete=False) as f:
        plistlib.dump({
            'Label': LABEL, 'ProgramArguments': args, 'UserName': USER, 'GroupName': USER,
            'WorkingDirectory': str(HOME), 'Umask': 0o077, 'SessionCreate': True,
            # Background's I/O throttle makes the three fresh source
            # checkouts contend for minutes. Keep a low CPU priority
            # and limit simulator compilation in the build gate.
            'ProcessType': 'Standard', 'Nice': 10, 'ThrottleInterval': 2,
            'inetdCompatibility': {'Wait': False},
            'Sockets': {'Listener': {'SockPathName': SOCKET, 'SockPathOwner': owner, 'SockPathMode': 0o600}},
        }, f)
        os.fchmod(f.fileno(), 0o644)
    os.replace(f.name, UNIT)
    sp.run(['/usr/bin/plutil', '-lint', UNIT], check=True)
    sp.run(['/bin/launchctl', 'bootstrap', 'system', UNIT], check=True)


if __name__ == '__main__':
    os.umask(0o022)
    owner_uid = int(os.environ.get('SUDO_UID', '0'))
    if sys.platform != 'darwin' or os.getuid() != 0 or owner_uid < 501 or os.environ.get('CI'):
        raise SystemExit('Use sudo from the signed-in Mac operator')
    if len(sys.argv) not in [2, 3]:
        raise SystemExit('Use account or install, with a slot from 1 to 3')
    if sys.argv[1] == 'account':
        account()
    elif sys.argv[1] == 'install':
        install(owner_uid)
    else:
        raise SystemExit('Use account once, then install from reviewed source')
