import { Buffer } from 'node:buffer';
import { change, github, readState, Refusal } from './github.mjs';
import { webVerified } from './progress.mjs';
import { liveMode } from './publication.mjs';
import { rolloutAllowed } from './rollout.mjs';

const recordPath = 'releases/releases.json';
function matches(row, entry) {
  return entry?.channel === 'public' && entry.sha === row.sha && entry.version === row.version &&
    entry.build === row.build && entry.previous_sha === row.from && entry.stores?.app_store === true &&
    entry.stores.play === true && entry.stores.web === true &&
    ['app_store', 'play'].every(platform => ['de', 'en'].every(lang =>
      typeof row.store?.[platform]?.[lang] === 'string' &&
      entry.changelog?.store?.[platform]?.[lang] === row.store[platform][lang]));
}

export function validateRecord(row, base, changes) {
  const keys = Object.keys(changes);
  const versions = [row.version];
  if (base.releases.at(-1)?.version === '1.0.3') versions.unshift('1.0.4');
  const deletions = versions.flatMap(v => ['releases/changelog/' + v + '.json', 'releases/changelog/' + v + '.override.md']);
  if (!keys.every(k => k === recordPath || k === 'releases/changelog/pending.json' ||
      (deletions.includes(k) && changes[k] === null))) throw new Refusal(400, 'Unexpected record path');
  const next = JSON.parse(changes[recordPath]);
  const last = next.releases.at(-1);
  const prefix = { ...next, releases: next.releases.slice(0, -versions.length) };
  if (JSON.stringify(prefix) !== JSON.stringify(base) ||
      !matches(row, last) ||
      JSON.stringify(next.releases.slice(-versions.length).map(x => x.version)) !== JSON.stringify(versions)) {
    throw new Refusal(409, 'Public record does not match the approved release');
  }
  if (versions.length === 2) {
    const historical = next.releases.at(-2);
    if (historical.sha !== 'b946f978ca7eac4d389c3318515b0d26a15a2d28' || historical.build !== 1701) {
      throw new Refusal(409, 'Unexpected historical record');
    }
  }
  return keys.map(path => ({
    path, mode: '100644', type: 'blob', ...(changes[path] === null ? { sha: null } : { content: changes[path] }),
  }));
}

export async function record(identity, changes) {
  const { data } = await readState(await github('state'));
  const row = data.releases[data.active];
  if (!liveMode() || !row || row.identity !== identity || data.web !== row.run ||
      !['web', 'record'].includes(row.phase) || !rolloutAllowed(row)) {
    throw new Refusal(409, 'Release was not verified');
  }
  // Check the production origin independently of the workflow.
  const response = await fetch('https://app.snacklist.app/release.json?verify=' + row.sha,
    { redirect: 'error', signal: AbortSignal.timeout(10000), cache: 'no-store' });
  const deployed = await response.json();
  if (!response.ok || deployed.sha !== row.sha || row.version !== deployed.version || row.build !== deployed.build ||
      !row.startup || row.startup !== deployed.startup) {
    throw new Refusal(409, 'Production web is still catching up');
  }
  const verifiedAt = Date.now();
  function authorized(s) {
    const current = s.releases[s.active];
    if (current?.identity !== identity || !rolloutAllowed(current) || s.web !== current.run ||
        !['web', 'record'].includes(current.phase)) {
      throw new Refusal(409, 'Different or paused candidate');
    }
    webVerified(current, verifiedAt);
    return current;
  }
  const read = await github('inspect');
  const main = await read('/commits/main');
  const file = await read('/contents/' + recordPath + '?ref=' + main.sha);
  const base = JSON.parse(Buffer.from(file.content, 'base64'));
  if (base.releases.at(-1)?.sha === row.sha) {
    if (!matches(row, base.releases.at(-1))) throw new Refusal(409, 'Landed record differs from approval');
    return change('All stores, web and release record verified', s => {
      const current = authorized(s);
      current.phase = 'complete';
      current.status = 'complete';
      current.completedAt = Date.now();
      s.firstRelease ||= current.completedAt;
      s.last = { sha: row.sha, version: row.version, build: row.build, run: row.run, purchases: row.purchases };
      delete s.active;
      return { step: 'complete' };
    });
  }
  const tree = validateRecord(row, base, changes);
  const branch = 'release-record/' + row.build;
  const title = 'Record Snacklist ' + row.version;
  const write = await github('publish');
  let head = row.recordHead;
  if (!head || row.recordBase !== main.sha) {
    const next = await write('/git/trees', 'POST', { 'base_tree': main.commit.tree.sha, tree });
    const commit = await write('/git/commits', 'POST', {
      message: title + '\n\n## Changelog\n\nnone', tree: next.sha, parents: [main.sha],
    });
    head = commit.sha;
    await change('Bind the release record to its exact tree', s => {
      const current = authorized(s);
      Object.assign(current, { recordHead: head, recordBase: main.sha, phase: 'record' });
    });
  }
  let ref;
  try { ref = await read('/git/ref/heads/' + branch); } catch (e) { if (e.status !== 404) throw e; }
  if (!ref) await write('/git/refs', 'POST', { ref: 'refs/heads/' + branch, sha: head });
  else if (ref.object.sha !== head) {
    if (ref.object.sha !== row.recordHead) throw new Refusal(409, 'Record branch changed outside the guard');
    await write('/git/refs/heads/' + branch, 'PATCH', { sha: head, force: true });
  }
  const pulls = await read('/pulls?state=open&base=main&head=trost-systems:' + branch);
  const pr = pulls[0] || await write('/pulls', 'POST', {
    title, base: 'main', head: branch, body: 'Both stores and the app origin have build ' +
      row.build + ' from ' + row.sha + '.\n\n## Changelog\n\nnone',
  });
  return { step: 'record', number: pr.number };
}
