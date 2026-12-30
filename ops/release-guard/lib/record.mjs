import { Buffer } from 'node:buffer';
import { change, github, readState, Refusal } from './github.mjs';
import { webVerified } from './progress.mjs';
import { liveMode } from './publication.mjs';
import { rolloutAllowed } from './rollout.mjs';
import { healthy } from './signals.mjs';
import { digest, sha } from './policy.mjs';
import { clearBlocked } from './attention.mjs';
import { validClaim } from './queue-evidence.mjs';

const recordPath = 'releases/releases.json';
function matchesLedger(row, ledger) {
  return (!row.recordDigest || row.recordDigest === digest(ledger)) && matches(row, ledger.releases.at(-1));
}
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

// Check the production origin independently of the workflow.
async function confirmOrigin(row) {
  const response = await fetch('https://app.snacklist.app/release.json?verify=' + row.sha,
    { redirect: 'error', signal: AbortSignal.timeout(10000), cache: 'no-store' });
  const deployed = await response.json();
  if (!response.ok || deployed.sha !== row.sha || row.version !== deployed.version || row.build !== deployed.build ||
      !row.startup || row.startup !== deployed.startup) {
    throw new Refusal(409, 'Production web is still catching up');
  }
  return Date.now();
}

function authorized(s, identity, verifiedAt) {
  const current = s.releases[s.active];
  if (current?.identity !== identity || !rolloutAllowed(current) || s.web !== current.run ||
      !['web', 'record'].includes(current.phase)) {
    throw new Refusal(409, 'Different or paused candidate');
  }
  webVerified(current, verifiedAt);
  return current;
}

function complete(s, identity, verifiedAt) {
  const current = authorized(s, identity, verifiedAt);
  current.phase = 'complete';
  current.status = 'complete';
  current.completedAt = Date.now();
  clearBlocked(s, current.run);
  s.firstRelease ||= current.completedAt;
  s.last = { sha: current.sha, version: current.version, build: current.build, run: current.run, purchases: current.purchases };
  // Later tester uploads may still carry the version that just went live.
  // Remember their receipts so recovery cannot reopen that store version.
  if (s.queued?.version === current.version) {
    s.releases[s.queued.run] = { ...s.queued, status: 'superseded' };
    const failure = s.incidents?.['blocked-' + s.queued.run];
    if (failure?.status === 'pending') failure.status = 'superseded';
    delete s.queued;
  }
  delete s.active;
  return { step: 'complete' };
}

// A ledger PR is bookkeeping after all three public targets were verified.
// Compare the guard-created tree, protected merge and live origin. Never
// touch a branch, consume a store credential or propose another PR here.
function recentReceipt(s, row, now) {
  return (!s.last || s.last.sha === row.from) && row.observed?.apple === 'live' && row.observed.play === 'live' &&
    row.observed.at <= row.verifiedWebAt && row.verifiedWebAt <= now &&
    now - row.observed.at < 20 * 60000 && healthy(s, row, now);
}

function pendingRecord(data) {
  const row = data.releases[data.active];
  if (!liveMode() || row?.phase !== 'record' || !row.verifiedWebAt || row.run !== data.web || row.run !== data.active ||
      !sha(row.recordHead) || !sha(row.recordBase) || !rolloutAllowed(row)) return null;
  return row;
}

// The merge queue can replay the signed ledger on a newer main. Compare
// complete root trees. The releases directory covers the ledger, pending
// notes, deletions and file modes. No other entry may change in this PR.
async function rootTree(read, tree) {
  const root = await read('/git/trees/' + tree);
  if (root.sha !== tree || root.truncated !== false || !Array.isArray(root.tree)) return null;
  const seen = new Set();
  const rest = [];
  let releases;
  for (const { path, sha: id, type, mode } of root.tree) {
    if (!path || seen.has(path) || !sha(id) || !type || !mode) return null;
    seen.add(path);
    if (path === 'releases') {
      if (mode !== '040000' || type !== 'tree') return null;
      releases = id;
    } else rest.push([path, id, type, mode]);
  }
  return releases && { releases, other: digest(rest) };
}

// A changed parent is only valid for a verified queue landing. The private
// receipt is written after checking the actual squash commit and group CI.
function queuedRecord(data, pr, parent) {
  const group = data.queueGroups?.[pr.merged];
  if (!group || group.revokedAt || !group.admittedAt || !group.retiredAt || pr.queueUnverified ||
      pr.source !== 'release-record' || pr.hold || data.queueStops?.[pr.number]?.head === pr.head ||
      group.sha !== pr.merged || group.base !== parent || group.number !== pr.number ||
      !Array.isArray(group.members) || !group.members.length || group.external !== pr.queueReceipt ||
      digest(group.members) !== pr.queueReceipt) return false;
  const tip = group.members.at(-1);
  return tip.number === pr.number && tip.head === pr.head && tip.parent === parent &&
    tip.commit === pr.merged && tip.source === 'release-record' && tip.status === 'authorized';
}

async function sameRecordChange(read, row, proposal, landed) {
  const parent = landed.parents?.[0]?.sha;
  if (proposal.sha !== row.recordHead || proposal.parents?.length !== 1 ||
      proposal.parents[0].sha !== row.recordBase || !sha(proposal.tree?.sha) ||
      landed.parents?.length !== 1 || !sha(parent) || !sha(landed.tree?.sha)) return false;
  if (parent === row.recordBase) return proposal.tree.sha === landed.tree.sha;
  if (![row.recordDigest, row.recordFiles].every(value => /^[a-f0-9]{64}$/.test(value || ''))) return false;
  const [ancestry, before, after] = await Promise.all([
    read('/compare/' + row.recordBase + '...' + parent + '?per_page=1'),
    read('/git/commits/' + row.recordBase), read('/git/commits/' + parent),
  ]);
  if (ancestry.status !== 'ahead' || ancestry.merge_base_commit?.sha !== row.recordBase ||
      before.sha !== row.recordBase || after.sha !== parent ||
      !sha(before.tree?.sha) || !sha(after.tree?.sha)) return false;
  const [base, next, planned, merged] = await Promise.all(
    [before, after, proposal, landed].map(c => rootTree(read, c.tree.sha)));
  return Boolean(base && next && planned && merged && base.releases === next.releases &&
    planned.releases === merged.releases && base.releases !== planned.releases &&
    base.other === planned.other && next.other === merged.other);
}

export async function reconcileRecord(data, read, update = change) {
  const row = pendingRecord(data);
  if (!row) return false;
  const requests = Object.values(data.requests).filter(r => r.head === row.recordHead);
  if (requests.length !== 1) return false;
  const [pr] = requests;
  const main = await read('/commits/main');
  if (pr.status === 'authorized' && pr.source === 'release-record' && pr.base === row.recordBase) {
    // A lower queue entry can land before our own signed merge receipt.
    // Don't open a publisher for that intermediate checkout.
    const now = Date.now();
    if (pr.hold || data.queueStops?.[pr.number]?.head === pr.head) return false;
    return main.sha === row.recordBase || Boolean(validClaim(data, pr, now) && pr.queued?.phase === 'enqueued' &&
      pr.queued.head === row.recordHead && pr.identity && pr.queued.identity === pr.identity &&
      pr.queued.at >= row.verifiedWebAt && pr.queued.at <= now && recentReceipt(data, row, now));
  }
  if (pr.status !== 'closed' || pr.previous !== 'authorized' || pr.queueUnverified || !sha(pr.merged) ||
      main.sha !== pr.merged || !recentReceipt(data, row, Date.now())) return false;
  const [proposal, landed, ref, ledger] = await Promise.all([
    read('/git/commits/' + row.recordHead), read('/git/commits/' + pr.merged),
    read('/git/ref/heads/release'), read('/contents/' + recordPath + '?ref=' + main.sha),
  ]);
  const parent = landed.parents?.[0]?.sha;
  const queued = parent !== row.recordBase || pr.queueReceipt !== undefined;
  if (landed.sha !== pr.merged || ref.object?.sha !== row.sha || queued && !queuedRecord(data, pr, parent) ||
      !matchesLedger(row, JSON.parse(Buffer.from(ledger.content, 'base64'))) ||
      !await sameRecordChange(read, row, proposal, landed)) return false;
  const verifiedAt = await confirmOrigin(row);
  // The tree walk and live origin fetch can overlap a second merge.
  const [tip, release] = await Promise.all([read('/commits/main'), read('/git/ref/heads/release')]);
  if (tip.sha !== main.sha || release.object?.sha !== row.sha) return false;
  return update('Confirm the protected public record without publisher access', s => {
    const active = pendingRecord(s);
    const current = s.requests[pr.number];
    if (active?.identity !== row.identity || active.recordHead !== row.recordHead ||
        active.recordBase !== row.recordBase || active.rollout.at !== row.rollout.at ||
        active.recordFiles !== row.recordFiles || active.recordDigest !== row.recordDigest ||
        current?.head !== row.recordHead || current.merged !== pr.merged ||
        current.status !== 'closed' || current.previous !== 'authorized' || current.queueUnverified ||
        current.queueReceipt !== pr.queueReceipt || queued && !queuedRecord(s, current, parent) ||
        !recentReceipt(s, active, Date.now())) return false;
    complete(s, row.identity, verifiedAt);
    return true;
  });
}

export async function record(identity, changes, automatic = false) {
  const { data } = await readState(await github('state'));
  const row = data.releases[data.active];
  if (!liveMode() || !row || Boolean(row.appleFirst) !== automatic || row.identity !== identity || data.web !== row.run ||
      !['web', 'record'].includes(row.phase) || !rolloutAllowed(row)) {
    throw new Refusal(409, 'Release was not verified');
  }
  const verifiedAt = await confirmOrigin(row);
  const read = await github('inspect');
  const main = await read('/commits/main');
  const file = await read('/contents/' + recordPath + '?ref=' + main.sha);
  const base = JSON.parse(Buffer.from(file.content, 'base64'));
  // A proposal created before the digest was stored still has an immutable head.
  if (!row.recordDigest && sha(row.recordHead)) {
    const proposal = await read('/contents/' + recordPath + '?ref=' + row.recordHead);
    row.recordDigest = digest(JSON.parse(Buffer.from(proposal.content, 'base64')));
  }
  if (base.releases.at(-1)?.sha === row.sha) {
    if (!row.recordDigest || !matchesLedger(row, base)) throw new Refusal(409, 'Landed record differs from approval');
    return change('All stores, web and release record verified', s => complete(s, identity, verifiedAt));
  }
  const tree = validateRecord(row, base, changes);
  const ledger = JSON.parse(changes[recordPath]);
  const recordDigest = digest(ledger);
  const recordFiles = digest(Object.keys(changes).sort().map(path => [path, changes[path]]));
  if (row.recordDigest && row.recordDigest !== recordDigest || row.recordFiles && row.recordFiles !== recordFiles) {
    throw new Refusal(409, 'Record changed during retry');
  }
  const branch = 'release-record/' + row.build;
  const title = 'Record Snacklist ' + row.version;
  const write = await github('publish');
  async function branchHead() {
    try {
      const ref = await read('/git/ref/heads/' + branch);
      if (!sha(ref?.object?.sha)) throw new Refusal(409, 'Unknown record branch');
      return ref.object.sha;
    } catch (e) { if (e.status !== 404) throw e; }
  }
  // Accept only the proposed head or the single predecessor still being
  // replaced. GitHub may have applied the write before losing its response.
  const actual = await branchHead();
  if (actual !== row.recordHead && actual !== row.recordUpdatingFrom) {
    throw new Refusal(409, 'Record branch changed outside the guard');
  }
  let previous = row.recordUpdatingFrom;
  let head = row.recordHead;
  if (!head || row.recordBase !== main.sha) {
    const next = await write('/git/trees', 'POST', { 'base_tree': main.commit.tree.sha, tree });
    const commit = await write('/git/commits', 'POST', {
      message: title + '\n\n## Changelog\n\nnone', tree: next.sha, parents: [main.sha],
    });
    head = commit.sha;
    previous = actual;
    await change('Bind the release record to its exact tree', s => {
      const current = authorized(s, identity, verifiedAt);
      if (current.recordHead !== row.recordHead || current.recordUpdatingFrom !== row.recordUpdatingFrom) {
        throw new Refusal(409, 'Record moved during preparation');
      }
      Object.assign(current, { recordHead: head, recordBase: main.sha, recordUpdatingFrom: previous,
        recordDigest, recordFiles, recordDate: ledger.releases.at(-1).date, phase: 'record' });
    });
  }
  if (!actual) await write('/git/refs', 'POST', { ref: 'refs/heads/' + branch, sha: head });
  else if (actual !== head) await write.moveRecord(row.build, actual, head);
  if (previous) {
    if (await branchHead() !== head) throw new Refusal(409, 'Record moved during update');
    await change('Confirm release record branch update', s => {
      const current = authorized(s, identity, verifiedAt);
      if (current.recordHead !== head) throw new Refusal(409, 'Record moved during update');
      delete current.recordUpdatingFrom;
    });
  }
  const pulls = await read('/pulls?state=open&base=main&head=trost-systems:' + branch);
  const pr = pulls[0] || await write('/pulls', 'POST', {
    title, base: 'main', head: branch, body: 'Both stores and the app origin have build ' +
      row.build + ' from ' + row.sha + '.\n\n## Changelog\n\nnone',
  });
  return { step: 'record', number: pr.number };
}
