import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { publishWeb } from './candidate.mjs';
import { install } from './web.mjs';

const sha = 'a'.repeat(40);
const tag = 'web-' + sha;
const url = 'https://github.com/trost-systems/snacklist/releases/download/' + tag + '/';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function fixture(t) {
  const personalKey = process.env.POSTHOG_PERSONAL_API_KEY;
  delete process.env.POSTHOG_PERSONAL_API_KEY;
  t.after(() => { if (personalKey !== undefined) process.env.POSTHOG_PERSONAL_API_KEY = personalKey; });
  const root = mkdtempSync(join(tmpdir(), 'web-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const src = join(root, 'src');
  mkdirSync(join(src, 'join'), { recursive: true });
  mkdirSync(join(src, '.well-known'));
  const version = '1.0.10';
  const build = 1800;
  writeFileSync(join(src, 'version.json'), JSON.stringify({ version, build_number: String(build) }));
  writeFileSync(join(src, 'join/config.js'), readFileSync('app/web/join/config.js'));
  for (const name of ['.well-known/apple-app-site-association', '.well-known/assetlinks.json']) {
    writeFileSync(join(src, name), '{}');
  }
  for (const name of ['index.html', 'flutter_bootstrap.js', 'main.dart.js', 'main.dart.mjs', 'main.dart.wasm', 'app.map']) {
    writeFileSync(join(src, name), name);
  }
  execFileSync(process.execPath, ['scripts/release/web.mjs', 'seal', src, sha, version, String(build)]);
  const { startup } = JSON.parse(readFileSync(join(src, 'release.json')));
  const pack = () => execFileSync('tar', ['-C', src, '-czf', '-', '.']);
  const bytes = pack();
  const descriptor = { sha, version, build, web: digest(bytes), startup };
  return { root, src, out: join(root, 'web'), bytes, descriptor, pack };
}

test('Production publishes only the exact Actions bundle and verifies both public assets even on retry', async t => {
  const { root, bytes, descriptor } = fixture(t);
  writeFileSync(join(root, 'web.tar.gz'), bytes);
  execFileSync('python3', ['-m', 'zipfile', '-c', 'artifact.zip', 'web.tar.gz'], { cwd: root });
  const zip = readFileSync(join(root, 'artifact.zip'));
  const candidate = { ...descriptor, artifact: '123', archive: digest(zip), run: '11', attempt: '2' };
  const refs = [];
  const ref = { ref: 'refs/tags/' + tag, object: { type: 'commit', sha } };
  const release = { 'tag_name': tag, draft: false, prerelease: true, assets: [] };
  const api = path => ({
    '/actions/artifacts/123/zip': 'https://results.blob.core.windows.net/signed',
    ['/git/matching-refs/tags/' + tag]: refs,
    ['/git/ref/tags/' + tag]: ref,
    ['/releases/tags/' + tag]: release,
  })[path] ?? assert.fail(path);
  t.mock.method(globalThis, 'fetch', (target, options) => {
    assert.equal(target, 'https://results.blob.core.windows.net/signed');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers, undefined);
    return new Response(zip);
  });
  for (const key of ['archive', 'web']) {
    await assert.rejects(publishWeb({ ...candidate, [key]: '0'.repeat(64) }, api, assert.fail), /checksum mismatch/);
  }
  await publishWeb(candidate, api, (tool, args, { cwd }) => {
    assert.equal(tool, 'gh');
    assert.deepEqual(args.slice(0, 9), ['release', 'create', tag, '--repo', 'trost-systems/snacklist',
      '--prerelease', '--latest=false', '--target', sha]);
    assert.deepEqual(args.slice(-2), ['web.tar.gz', 'web.json']);
    assert.deepEqual(readFileSync(join(cwd, 'web.tar.gz')), bytes);
    assert.deepEqual(JSON.parse(readFileSync(join(cwd, 'web.json'))), descriptor);
    for (const name of args.slice(-2)) {
      release.assets.push({ name, state: 'uploaded', digest: 'sha256:' + digest(readFileSync(join(cwd, name))) });
    }
    refs.push(ref);
  });
  await publishWeb(candidate, api, assert.fail);
  for (const patch of [{ build: 1801 }, { web: '0'.repeat(64) }, { startup: '0'.repeat(64) }]) {
    await assert.rejects(publishWeb({ ...candidate, ...patch }, api, assert.fail), /Published asset/);
  }
  release.draft = true;
  await assert.rejects(publishWeb(candidate, api, assert.fail), /prerelease/);
  ref.object.sha = 'b'.repeat(40);
  await assert.rejects(publishWeb(candidate, api, assert.fail), /tag target/);
});

test('Vercel installs both assets over anonymous HTTPS and rechecks the sealed files after map removal', async t => {
  const { out, bytes, descriptor } = fixture(t);
  const routes = new Map([
    [url + 'web.json', Response.redirect('https://objects.githubusercontent.com/descriptor')],
    ['https://objects.githubusercontent.com/descriptor', Response.json(descriptor)],
    [url + 'web.tar.gz', Response.redirect('https://release-assets.githubusercontent.com/bundle')],
    ['https://release-assets.githubusercontent.com/bundle', new Response(bytes)],
  ]);
  t.mock.method(globalThis, 'fetch', (target, options) => {
    assert.equal(options.redirect, 'manual');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.headers, undefined);
    const response = routes.get(target);
    assert(response);
    routes.delete(target);
    return response;
  });
  await install(sha, out);
  assert.equal(routes.size, 0);
  assert.equal(existsSync(join(out, 'app.map')), false);
  assert.equal(JSON.parse(readFileSync(join(out, 'release.json'))).startup, descriptor.startup);
});

test('a release asset permits only one redirect to a trusted HTTPS host', async t => {
  let target;
  let calls = 0;
  t.mock.method(globalThis, 'fetch', () => {
    calls++;
    return Response.redirect(target);
  });
  await assert.rejects(install('../main'), /Git commit/);
  assert.equal(calls, 0);
  for (target of ['http://github.com/file', 'https://github.com.example.net/file',
    'https://githubusercontent.com.example.net/file', 'https://fakegithubusercontent.com/file',
    'https://name@github.com/file', 'https://github.com:444/file', 'https://example.net/file']) {
    calls = 0;
    await assert.rejects(install(sha), /Untrusted/);
    assert.equal(calls, 1);
  }
  target = 'https://github.com/bundle';
  calls = 0;
  await assert.rejects(install(sha), /unavailable/);
  assert.equal(calls, 2);
});

test('wrong revision, checksum, tar paths, links, metadata and changed assets fail closed', async t => {
  const { out, src, bytes, descriptor, pack } = fixture(t);
  let bundle = bytes;
  let data;
  t.mock.method(globalThis, 'fetch', target => {
    if (target === url + 'web.json') return Response.json(data);
    assert.equal(target, url + 'web.tar.gz');
    return new Response(bundle);
  });
  const reject = (patch, reason) => {
    data = { ...descriptor, web: digest(bundle), ...patch };
    return assert.rejects(install(sha, out), reason);
  };
  await reject({ sha: 'b'.repeat(40) }, /Unapproved/);
  await reject({ web: '0'.repeat(64) }, /checksum/);
  await reject({ startup: '0'.repeat(64) }, /startup files/);
  await reject({ build: 1801 }, /identity/);
  bundle = execFileSync('python3', ['-c', [
    'import tarfile,sys',
    'with tarfile.open(fileobj=sys.stdout.buffer,mode="w:gz") as archive:',
    '    archive.addfile(tarfile.TarInfo("../outside"))',
  ].join('\n')]);
  await reject({}, /archive paths/);
  symlinkSync('index.html', join(src, 'link'));
  bundle = pack();
  await reject({}, /file types/);
  rmSync(join(src, 'link'));
  writeFileSync(join(src, 'main.dart.js'), 'changed');
  bundle = pack();
  await reject({}, /assets changed/);
});
