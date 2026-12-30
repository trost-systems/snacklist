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
import { github, webDescriptor } from './candidate.mjs';

const guard = 'https://snacklist-release-guard.vercel.app';
const host = 'https://app.snacklist.app';
const hex = /^[0-9a-f]{64}$/;
export function validDescriptor(d, sha) {
  return /^[a-f0-9]{40}$/.test(sha) && d?.sha === sha && /^\d+\.\d+\.\d+$/.test(d.version) &&
    Number.isSafeInteger(d.build) && d.build > 0 && hex.test(d.web) && hex.test(d.archive) && hex.test(d.startup) &&
    typeof d.download === 'string' && d.download.startsWith('https://') &&
    /(?:^|\.)(?:blob\.core\.windows\.net|actions\.githubusercontent\.com|githubusercontent\.com)$/.test(new URL(d.download).hostname);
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
async function request(url, timeout = 15000, headers = {}) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(timeout), redirect: 'error', cache: 'no-store' });
  if (!response.ok) throw new Error('Release resource unavailable (' + response.status + ')');
  return response;
}
async function descriptor(sha) {
  const reader = process.env.SNACKLIST_ACTIONS_READ_TOKEN;
  delete process.env.SNACKLIST_ACTIONS_READ_TOKEN;
  const token = process.env.VERCEL_OIDC_TOKEN;
  delete process.env.VERCEL_OIDC_TOKEN;
  if (reader) return webDescriptor(sha, github(reader));
  // Transition deployments still using the original OIDC integration.
  if (!token) throw new Error('Production identity required');
  return (await request(guard + '/api/web?sha=' + sha, 15000, { Authorization: 'Bearer ' + token })).json();
}
async function install(sha) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('Production requires a Git commit');
  const d = await descriptor(sha);
  if (!validDescriptor(d, sha)) throw new Error('Unapproved web deployment');
  const dir = mkdtempSync(join(tmpdir(), 'snacklist-'));
  const out = 'app/build/web';
  try {
    const zip = join(dir, 'artifact.zip');
    const bundle = join(dir, 'web.tar.gz');
    const download = await request(d.download, 90000);
    await pipeline(download.body, createWriteStream(zip, { flags: 'wx' }));
    const digest = data => createHash('sha256').update(data).digest('hex');
    if (digest(readFileSync(zip)) !== d.archive) throw new Error('GitHub artifact checksum mismatch');
    const bytes = execFileSync('unzip', ['-p', zip, 'web.tar.gz'], { maxBuffer: 256 * 1024 * 1024 });
    if (digest(bytes) !== d.web) throw new Error('Web archive checksum mismatch');
    writeFileSync(bundle, bytes);
    const names = execFileSync('tar', ['-tzf', bundle], { encoding: 'utf8' }).trim().split('\n');
    if (names.some(name => name.startsWith('/') || name.split('/').includes('..'))) throw new Error('Invalid archive paths');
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
