"""Exercise the same local protocol in CI, without a Mac, sudo or real downloads."""
import io
from pathlib import Path
import subprocess as sp
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

import helper
import provision

TREE = 'b' * 40


def request(action='run', tree=TREE, size=1):
    return f'{action} {tree} {size}\n'.encode()


class NativeTests(unittest.TestCase):
    def test_installed_driver_list_checks_code_but_allows_dependency_updates(self):
        project = Path(__file__).resolve().parents[3]
        manifest = provision.driver_hashes(project)
        names = {line.split('  ')[1] for line in manifest.splitlines()}
        self.assertTrue({'scripts/gates/ios.sh', 'scripts/gates/ios-storekit.sh',
                         'scripts/ios/build-for-testing.sh', 'scripts/release/qualify-mac.sh',
                         'scripts/release/ios-simulator.sh', 'app/ios/HomeWidget/Tests/run.sh',
                         '.fvmrc', 'app/Gemfile.lock'} <= names)
        self.assertNotIn('app/pubspec.lock', names)
        self.assertFalse(any(name.endswith('Package.resolved') for name in names))
        with tempfile.TemporaryDirectory() as temp:
            path = Path(temp).resolve()
            for name in names:
                (path / name).parent.mkdir(exist_ok=True, parents=True)
                (path / name).write_bytes((project / name).read_bytes())
            self.assertEqual(provision.driver_hashes(path), manifest)
            target = path / 'scripts/gates/ios.sh'
            target.write_bytes(b'exit 0')
            self.assertNotEqual(provision.driver_hashes(path), manifest)
            target.unlink()
            target.symlink_to(project / 'scripts/gates/ios.sh')
            with self.assertRaises(SystemExit):
                provision.driver_hashes(path)

    def test_exact_identity(self):
        worker = SimpleNamespace(pw_name='_snacklistci', pw_dir=str(helper.HOME), pw_shell='/usr/bin/false')
        owner = SimpleNamespace(pw_dir='/Users/operator')
        with patch.object(helper.pwd, 'getpwuid', side_effect=lambda uid: owner if uid == 502 else worker), \
                patch.object(helper.os, 'access', return_value=False) as access, \
                patch.object(helper.os, 'getuid', return_value=472), \
                patch.object(helper.os, 'getgid', return_value=472), \
                patch.object(helper.os, 'getgroups', return_value=[472]) as groups, \
                patch.object(helper, 'peer', return_value=502):
            helper.validate_identity(502)
            for path in ('/Users/operator', '/private/var/snacklist-ci2/home',
                         '/private/var/snacklist-ci3/home', '/opt/homebrew/bin', '/Applications/Xcode.app'):
                access.side_effect = lambda name, _mode, allowed=path: str(name) == allowed
                with self.assertRaises(PermissionError):
                    helper.validate_identity(502)
            access.side_effect = None
            with self.assertRaises(PermissionError):
                helper.validate_identity(501)
            groups.return_value = [472, 80]
            with self.assertRaises(PermissionError):
                helper.validate_identity(502)
            groups.return_value = [472]
            worker.pw_shell = '/bin/zsh'
            with self.assertRaises(PermissionError):
                helper.validate_identity(502)

    def test_protocol_has_no_command_or_path(self):
        self.assertEqual(helper.header(request()), (TREE, 1))
        for line in (b'', request('bash'), request('warm'), request('prime'), request('run', '0' * 39), request(size=0),
                     request(size=helper.LIMIT + 1), request(tree='../test'), request()[:-1],
                     request() + b'more', request(tree='a' * 39 + '\n'), request(size='01')):
            with self.subTest(line=line), self.assertRaises(ValueError):
                helper.header(line)

    def test_each_checkout_and_scratch_directory_is_fresh(self):
        seen = []

        def checkout(_stream, _size, _tree, repo, _log):
            self.assertEqual(list(repo.iterdir()), [])
            (repo / 'marker').touch()
            seen.append(repo)

        with tempfile.TemporaryDirectory() as home, patch.object(helper, 'HOME', Path(home)), \
                patch.object(helper, 'checkout', side_effect=checkout), patch.object(helper, 'run') as run:
            for _ in range(2):
                helper.serve(io.BytesIO(request() + b'approved\n'), lambda _: None, None)
                self.assertEqual(list(Path(home).iterdir()), [])
            self.assertEqual(len(set(seen)), 2)
            self.assertTrue(all(p.parent.parent == Path(home) and p.name == 'source' for p in seen))
            self.assertEqual([c.args[0][-1] for c in run.call_args_list], ['check', 'test'] * 2)

    def test_stages_and_cleanup(self):
        for authorization, failure, expected, steps in [
            (b'', None, ['ready', 'checked'], ['check']),
            (b'yes\n', None, ['ready', 'checked'], ['check']),
            (b'approved\n', 'check', ['ready'], ['check']),
            (b'approved\n', 'test', ['ready', 'checked'], ['check', 'test']),
            (b'approved\n', None, ['ready', 'checked', 'passed'], ['check', 'test']),
        ]:
            replies = []

            def command(args, _repo, _timeout, _log):
                if args[-1] == failure:
                    raise RuntimeError(failure)

            with self.subTest(authorization=authorization, failure=failure), \
                    tempfile.TemporaryDirectory() as home, patch.object(helper, 'HOME', Path(home)), \
                    patch.object(helper, 'checkout'), patch.object(helper, 'run', side_effect=command) as run:
                stream = io.BytesIO(request() + authorization)
                if failure:
                    with self.assertRaises(RuntimeError):
                        helper.serve(stream, replies.append, None)
                else:
                    helper.serve(stream, replies.append, None)
                self.assertEqual(replies, expected)
                self.assertEqual([call.args[0][-1] for call in run.call_args_list], steps)
                self.assertEqual(list(Path(home).iterdir()), [])

    def test_short_archive_never_runs(self):
        with tempfile.TemporaryDirectory() as home, patch.object(helper, 'HOME', Path(home)), \
                patch.object(helper, 'run') as run, self.assertRaises(EOFError):
            helper.serve(io.BytesIO(request()), lambda _: None, None)
        run.assert_not_called()

    def test_link_or_metadata_cannot_be_used(self):
        for name, target in [('.git', 'missing'), ('absolute', '/etc'), ('outside', '../elsewhere')]:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as home, \
                    patch.object(helper, 'run') as run:
                repo = Path(home) / 'source'
                repo.mkdir()
                (repo / name).symlink_to(target)
                with self.assertRaises(ValueError):
                    helper.checkout(io.BytesIO(b'a'), 1, TREE, repo, None)
                self.assertEqual(run.call_count, 1)

    def test_another_tree_cannot_reach_the_build(self):
        with tempfile.TemporaryDirectory() as home, patch.object(helper, 'HOME', Path(home)), \
                patch.object(helper, 'run', return_value=b'0' * 40) as run:
            with self.assertRaisesRegex(ValueError, 'Tree mismatch'):
                helper.serve(io.BytesIO(request() + b'aapproved\n'), lambda _: None, None)
            self.assertEqual(run.call_args.args[0][-1], 'write-tree')
            self.assertEqual(list(Path(home).iterdir()), [])

    def test_process_uses_normal_tools_with_clean_environment(self):
        with patch.object(sp, 'Popen') as popen, patch.object(helper.os, 'killpg') as stop:
            child = popen.return_value.__enter__.return_value
            child.communicate.return_value = (None, None)
            child.returncode = 0
            helper.run(['example'], helper.HOME, 10, None)
            self.assertEqual(popen.call_args.args[0], ['example'])
            self.assertEqual(popen.call_args.kwargs['stdin'], sp.DEVNULL)
            self.assertTrue(popen.call_args.kwargs['start_new_session'])
            env = popen.call_args.kwargs['env']
            self.assertEqual(env['HOME'], str(helper.HOME))
            self.assertEqual(env['USER'], helper.USER)
            self.assertEqual(env['PATH'], '/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin')
            self.assertEqual(env['GIT_CONFIG_GLOBAL'], '/dev/null')
            self.assertFalse({'GH_TOKEN', 'GITHUB_TOKEN', 'SSH_AUTH_SOCK', 'SUDO_USER'} & set(env))
            stop.assert_called_once()

    def test_controller_disconnect_terminates_command(self):
        with patch.object(sp, 'Popen') as popen, patch.object(helper.os, 'killpg') as stop, \
                patch.object(helper.select, 'select', return_value=([0], [], [])), \
                patch.object(helper.socket, 'fromfd') as conn:
            child = popen.return_value.__enter__.return_value
            child.communicate.side_effect = sp.TimeoutExpired('build', 3)
            child.returncode = None
            child.wait.side_effect = sp.TimeoutExpired('build', 15)
            conn.return_value.__enter__.return_value.recv.return_value = b''
            with self.assertRaises(ConnectionError):
                helper.run(['build'], helper.HOME, 60, None)
            child.wait.assert_called_once_with(timeout=15)
            self.assertEqual([c.args for c in stop.call_args_list],
                             [(child.pid, helper.signal.SIGTERM), (child.pid, helper.signal.SIGKILL)])


if __name__ == '__main__':
    unittest.main()
