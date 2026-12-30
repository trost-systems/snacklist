// Production Vercel deployments consume the exact web archive qualified by
// Release. No credentials in arguments, public files or error messages.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, mkdirSync, writeFileSync, createWriteStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import process from 'node:process';
import { webBudget } from './performance.mjs';

const host = 'https://app.snacklist.app';
const hex = /^[0-9a-f]{64}$/;
export function validDescriptor(d, sha) {
  return typeof sha === 'string' && /^[a-f0-9]{40}$/.test(sha) && d?.sha === sha &&
    Object.keys(d).length === 5 && typeof d.version === 'string' && /^\d+\.\d+\.\d+$/.test(d.version) &&
    Number.isSafeInteger(d.build) && d.build > 0 && d.build <= 2100000000 &&
    [d.web, d.startup].every(value => typeof value === 'string' && hex.test(value));
}
function matching(release, versionFile, sha, version, build) {
  if (release.sha !== sha || release.version !== version || release.build !== Number(build) ||
      versionFile.version !== version || versionFile.build_number !== String(build)) {
    throw new Error('Public web identity differs from the qualified mobile pair');
  }
}
// Bind every file served to a browser. Source maps are build
// intermediates and the release metadata contains the digest itself.
export function publicDigest(out) {
  const files = [];
  for (const entry of readdirSync(out, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    if (!entry.isFile()) throw new Error('Unsupported web asset');
    const file = join(entry.parentPath, entry.name);
    const name = relative(out, file);
    if (name === 'release.json' || name.endsWith('.map')) continue;
    files.push(name);
  }
  if (!files.length) throw new Error('Empty web release');
  const hash = createHash('sha256');
  for (const name of files.sort()) {
    hash.update(JSON.stringify([name, createHash('sha256').update(readFileSync(join(out, name))).digest('hex')]));
  }
  return hash.digest('hex');
}
// The exact URLs fetched at startup or when handling a shared list link.
// Never follow paths supplied by a response or let a stale CDN mix releases.
const entries = ['index.html', 'flutter_bootstrap.js', 'main.dart.js', 'main.dart.mjs', 'main.dart.wasm',
  'version.json', 'join/config.js', '.well-known/apple-app-site-association', '.well-known/assetlinks.json'];
export function startupDigest(read) {
  const hash = createHash('sha256');
  for (const name of entries) {
    const bytes = read(name);
    if (!bytes?.length) throw new Error('Empty startup asset ' + name);
    hash.update(JSON.stringify([name, createHash('sha256').update(bytes).digest('hex')]));
  }
  return hash.digest('hex');
}
function seal(out, sha, version, build) {
  if (!/^[a-f0-9]{40}$/.test(sha) || !/^\d+\.\d+\.\d+$/.test(version) || !/^[1-9]\d*$/.test(build)) {
    throw new Error('Missing web identity');
  }
  const startup = startupDigest(name => readFileSync(join(out, name)));
  writeFileSync(join(out, 'release.json'), JSON.stringify({ sha, version, build: Number(build), assets: publicDigest(out), startup }));
  verify(out, sha, version, build);
}
export function productionJoinConfig(text) {
  // JavaScript also terminates line comments on a lone CR, LS or PS.
  // Permit LF and CRLF so an ignored comment cannot hide executable code.
  if (/\r(?!\n)|[\u2028\u2029]/.test(text)) return false;
  const values = text.split(/\r?\n/).map(s => s.trim()).filter(s => s && !s.startsWith('//'));
  // Accept the exact switch declaration in previously staged archives.
  const knownShape = values.length === 2 ||
    (values.length === 3 && values[2] === 'export const marketPreview = false;');
  return knownShape &&
    values[0] === "export const supabaseUrl = 'https://jdwqrallbpdbshrdhenk.supabase.co';" &&
    /^export const publishableKey = 'sb_publishable_[a-zA-Z0-9_-]+';$/.test(values[1]);
}
export function verify(out, sha, version, build, expected) {
  const json = name => JSON.parse(readFileSync(join(out, name), 'utf8'));
  const release = json('release.json');
  matching(release, json('version.json'), sha, version, build);
  if (release.assets !== publicDigest(out)) throw new Error('Browser assets changed after staging');
  webBudget(out);
  if (release.startup !== startupDigest(name => readFileSync(join(out, name))) ||
      expected !== undefined && expected !== release.startup) throw new Error('Unexpected browser startup files');
  json('.well-known/apple-app-site-association');
  json('.well-known/assetlinks.json');
  const js = readFileSync(join(out, 'join/config.js'), 'utf8');
  if (!productionJoinConfig(js)) throw new Error('Unexpected public web configuration');
  console.log('Verified web ' + version + '+' + build + ' at ' + sha);
}
async function request(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error', cache: 'no-store' });
  if (!response.ok) throw new Error('Release resource unavailable (' + response.status + ')');
  return response;
}

// Only the fixed public release URLs may redirect. Production smoke requests
// above must still fail on redirects, even to another trusted GitHub host.
async function asset(sha, name, timeout) {
  const url = 'https://github.com/trost-systems/snacklist/releases/download/web-' + sha + '/' + name;
  const options = { signal: AbortSignal.timeout(timeout), redirect: 'manual', cache: 'no-store', credentials: 'omit' };
  let response = await fetch(url, options);
  if (response.status === 302) {
    const target = new URL(response.headers.get('location'));
    if (target.protocol !== 'https:' || target.username || target.password || target.port ||
        !(target.hostname === 'github.com' || target.hostname.endsWith('.githubusercontent.com'))) {
      throw new Error('Untrusted GitHub release redirect');
    }
    response = await fetch(target.href, options);
  }
  if (response.status !== 200) throw new Error('Web release asset unavailable (' + response.status + ')');
  return response;
}

function checkArchive(bundle) {
  const list = flags => execFileSync('tar', [flags, bundle], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
    .trimEnd().split('\n');
  const names = list('-tzf');
  // Reject links and special files before tar can write through them.
  if (names.some(name => !name || name.startsWith('/') || name.includes('\\') || name.split('/').includes('..')) ||
      list('-tvzf').some(line => !/^[-d]/.test(line))) throw new Error('Invalid archive paths or file types');
}

export async function install(sha, out = 'app/build/web') {
  if (typeof sha !== 'string' || !/^[0-9a-f]{40}$/.test(sha)) throw new Error('Production requires a Git commit');
  const d = await (await asset(sha, 'web.json', 15000)).json();
  if (!validDescriptor(d, sha)) throw new Error('Unapproved web deployment');
  const dir = mkdtempSync(join(tmpdir(), 'snacklist-'));
  try {
    const bundle = join(dir, 'web.tar.gz');
    const download = await asset(sha, 'web.tar.gz', 90000);
    const digest = createHash('sha256');
    await pipeline(download.body, async function* (stream) {
      let size = 0;
      for await (const chunk of stream) {
        size += chunk.length;
        if (size > 256 * 1024 * 1024) throw new Error('Web archive too large');
        digest.update(chunk);
        yield chunk;
      }
    }, createWriteStream(bundle, { flags: 'wx' }));
    if (digest.digest('hex') !== d.web) throw new Error('Web archive checksum mismatch');
    checkArchive(bundle);
    rmSync(out, { recursive: true, force: true });
    mkdirSync(out, { recursive: true });
    execFileSync('tar', ['--no-same-owner', '-xzf', bundle, '-C', out]);
    verify(out, sha, d.version, d.build, d.startup);
    const manifest = readFileSync(join(out, 'release.json'));
    if (process.env.POSTHOG_PERSONAL_API_KEY && process.env.POSTHOG_PROJECT_ID) {
      try { execFileSync('scripts/release/sourcemaps.sh', ['upload', out], { stdio: 'ignore', timeout: 90000 }); }
      catch { console.warn('PostHog source map upload failed. Stacks may be minified.'); }
    }
    for (const name of readdirSync(out, { recursive: true })) {
      if (name.endsWith('.map')) rmSync(join(out, name));
    }
    if (!manifest.equals(readFileSync(join(out, 'release.json')))) throw new Error('Release metadata changed');
    verify(out, sha, d.version, d.build, d.startup);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
// Module scripts and streamed WebAssembly require the correct response
// type. A byte-identical CDN response can still be unusable in a browser.
export function checkType(name, response) {
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const valid = name.endsWith('.html') ? type === 'text/html' :
    name.endsWith('.wasm') ? type === 'application/wasm' :
    name.endsWith('.js') || name.endsWith('.mjs') ? ['text/javascript', 'application/javascript'].includes(type) :
    type === 'application/json';
  if (!response.ok || !valid) throw new Error('Invalid production response type for ' + name);
}
export async function smoke(sha, version, build, expected, get = request) {
  if (!hex.test(expected)) throw new Error('Missing approved startup digest');
  const metadata = await get(host + '/release.json?candidate=' + sha);
  checkType('release.json', metadata);
  const release = await metadata.json();
  if (release.startup !== expected) throw new Error('The deployment is still pending');
  const assets = new Map(await Promise.all(entries.map(async name => {
    const url = host + '/' + (name === 'index.html' ? '' : name);
    const response = await get(url);
    checkType(name, response);
    return [name, new Uint8Array(await response.arrayBuffer())];
  })));
  const file = name => assets.get(name);
  if (startupDigest(file) !== expected) throw new Error('The origin serves stale or mixed browser assets');
  const text = name => new TextDecoder().decode(file(name));
  matching(release, JSON.parse(text('version.json')), sha, version, build);
  if (!text('index.html').includes('flutter_bootstrap.js')) throw new Error('Flutter bootstrap missing at production origin');
  console.log('Verified production web ' + version + '+' + build);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , mode, ...args] = process.argv;
  if (mode === 'install') await install(process.env.VERCEL_GIT_COMMIT_SHA);
  else if (mode === 'seal') seal(...args);
  else if (mode === 'verify') verify(...args);
  else if (mode === 'smoke') await smoke(...args);
  else throw new Error('Use seal, verify, install or smoke');
}
