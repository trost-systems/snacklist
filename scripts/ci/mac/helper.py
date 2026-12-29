"""Fixed simulator protocol, started by launchd as a login-disabled user."""
import ctypes
import fcntl
import os
from pathlib import Path
import pwd
import re
import select
import shutil
import signal
import socket
import subprocess as sp
import sys
import tempfile
import time

SUFFIX = {'snacklist-ci2': '2', 'snacklist-ci3': '3'}.get(Path(__file__).parent.name, '')
USER = '_snacklistci' + SUFFIX
ROOT = Path('/private/var/snacklist-ci' + SUFFIX)
HOME = ROOT / 'home'
LIMIT = 524288000
ENV = {
    'HOME': str(HOME), 'USER': USER, 'LOGNAME': USER,
    'PATH': '/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin', 'LANG': 'en_US.UTF-8',
    'GIT_CONFIG_GLOBAL': '/dev/null', 'GIT_CONFIG_NOSYSTEM': '1', 'GIT_TERMINAL_PROMPT': '0',
}


def peer(fd):
    uid, gid = ctypes.c_uint(), ctypes.c_uint()
    if ctypes.CDLL(None).getpeereid(fd, ctypes.byref(uid), ctypes.byref(gid)):
        raise PermissionError('Missing local peer identity')
    return uid.value


def header(line):
    match = re.fullmatch(rb'run ([a-f0-9]{40}) ([1-9]\d{0,8})\n', line)
    if not match or int(match[2]) > LIMIT:
        raise ValueError('Invalid native request')
    return match[1].decode(), int(match[2])


def validate_identity(owner):
    user = pwd.getpwuid(os.getuid())
    if (user.pw_name != USER or user.pw_shell != '/usr/bin/false' or
            user.pw_dir != str(HOME) or not 472 <= os.getuid() < 498 or
            os.getuid() != os.getgid() or 80 in os.getgroups() or
            owner < 501 or peer(0) != owner):
        raise PermissionError('Incorrect service or client')
    # Check actual permissions (including ACLs) every time. Refuse work if
    # these accounts are accidentally added to a more privileged group.
    homes = [Path(pwd.getpwuid(owner).pw_dir)]
    homes += [Path('/private/var/snacklist-ci' + suffix) / 'home'
              for suffix in ('', '2', '3') if suffix != SUFFIX]
    if any(os.access(path, os.X_OK) or os.access(path, os.W_OK) for path in homes):
        raise PermissionError('Worker can access a private home')
    if any(os.access(path, os.W_OK) for path in ('/opt/homebrew', '/opt/homebrew/bin',
                                               '/usr/local/bin', '/Applications/Xcode.app')):
        raise PermissionError('Worker can change a shared tool')


def run(args, cwd, timeout, log, data=sp.DEVNULL, capture=False):
    with sp.Popen(args, cwd=cwd, stdin=data, env=ENV, start_new_session=True,
                  stdout=sp.PIPE if capture else log, stderr=log) as proc:
        try:
            deadline = time.monotonic() + timeout
            while True:
                try:
                    output, _ = proc.communicate(timeout=3)
                    break
                except sp.TimeoutExpired:
                    if time.monotonic() >= deadline:
                        raise
                    if select.select([0], [], [], 0)[0]:
                        with socket.fromfd(0, socket.AF_UNIX, socket.SOCK_STREAM) as conn:
                            if not conn.recv(1, socket.MSG_PEEK):
                                raise ConnectionError('Controller disconnected')
            if proc.returncode:
                raise RuntimeError('Native command failed')
            return output
        finally:
            # Give our test runner time to run its device cleanup trap
            # on cancellation. Only this command's private process group
            # can be signaled. Never wait indefinitely for a stuck tool.
            try:
                if proc.returncode is None:
                    os.killpg(proc.pid, signal.SIGTERM)
                    try:
                        proc.wait(timeout=15)
                    except sp.TimeoutExpired:
                        pass
                os.killpg(proc.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass


def checkout(stream, size, tree, repo, log):
    with tempfile.TemporaryFile(dir=repo.parent) as data:
        while size:
            block = stream.read(min(size, 1024 * 1024))
            if not block:
                raise EOFError('Short archive')
            data.write(block)
            size -= len(block)
        data.seek(0)
        run(['/usr/bin/tar', '-xzf', '-', '--strip-components=1'], repo, 120, log, data)
    if (repo / '.git').exists() or (repo / '.git').is_symlink():
        raise ValueError('Unexpected repository metadata')
    for item in repo.rglob('*'):
        if item.is_symlink() and (item.readlink().is_absolute() or repo not in item.resolve().parents):
            raise ValueError('Link outside input')
    # The throwaway Git objects only exist to reproduce the reviewed tree.
    # Avoid compressing hundreds of megabytes or starting a background GC.
    # On a newly provisioned macOS account the /usr/bin/git shim can
    # spend minutes launching Xcode before it starts a single Git command.
    # Use the same signed Apple tool directly when installed alongside Xcode.
    bundled = Path('/Applications/Xcode.app/Contents/Developer/usr/bin/git')
    git = [str(bundled) if bundled.is_file() else '/usr/bin/git',
           '-c', 'core.hooksPath=/dev/null', '-c', 'core.filemode=true',
           '-c', 'core.compression=0', '-c', 'gc.auto=0', '-c', 'maintenance.auto=false']
    run([*git, 'init', '--template=', '-q'], repo, 180, log)
    run([*git, 'add', '-f', '-A'], repo, 360, log)
    if run([*git, 'write-tree'], repo, 30, log, capture=True).strip().decode() != tree:
        raise ValueError('Tree mismatch')
    run([*git, '-c', 'user.name=CI', '-c', 'user.email=ci@localhost', 'commit', '-qm', 'input'], repo, 30, log)


def serve(stream, reply, log):
    tree, size = header(stream.readline(100))
    reply('ready')
    # Fresh sources and temporary files. Each account owns its own SDK
    # and normal package caches. No job loads the operator's environment.
    with tempfile.TemporaryDirectory(prefix='job-', dir=HOME) as folder:
        repo = Path(folder) / 'source'
        repo.mkdir()
        checkout(stream, size, tree, repo, log)
        script = ['/bin/bash', ROOT / 'native.sh']
        run([*script, 'check'], repo, 120, log)
        reply('checked')
        if stream.readline(10) != b'approved\n':
            return
        run([*script, 'test'], repo, 2700, log)
    reply('passed')


def interrupted(_signum, _frame):
    raise SystemExit(1)


def main():
    os.umask(0o077)
    if Path(__file__) != ROOT / 'helper.py':
        raise PermissionError('Use the installed helper')
    signal.signal(signal.SIGTERM, interrupted)
    signal.signal(signal.SIGALRM, interrupted)
    signal.alarm(3600)
    validate_identity(int(sys.argv[1]))
    with (HOME / 'active.lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        for folder in HOME.glob('job-*'):
            if folder.is_dir() and not folder.is_symlink():
                shutil.rmtree(folder)
        with (ROOT / 'latest.log').open('w') as log:
            os.dup2(log.fileno(), 2)
            try:
                serve(sys.stdin.buffer, lambda s: print(s, flush=True), log)
            except Exception as error:
                print(type(error).__name__, str(error)[:200], file=log)
                raise


if __name__ == '__main__':
    main()
