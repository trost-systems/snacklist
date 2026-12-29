import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import { checkedDelivery, checkedSubmission, listingProof, prepare, reviewEvidence, reviewPacket } from './production.mjs';
import listing from '../../ops/release-guard/lib/store-listing.json' with { type: 'json' };

test('a publisher validates the actual store files and the exact authorized target', () => {
  const { sha256, ...target } = listing;
  assert.deepEqual(listingProof({ ...target, listing: sha256 }), { listing: sha256 });
  assert.deepEqual(listingProof({ build: 1757 }), {});
  assert.deepEqual(listingProof(target), {});
  assert.throws(() => listingProof({ ...target, identity: 'already-qualified' }));
  assert.throws(() => listingProof({ ...target, listing: 'bad' }));
  assert.throws(() => listingProof({ ...target, listing: sha256, attempt: '3' }));
});

test('a held release reproduces its exact review while main retires a flag and opens another', t => {
  const cwd = process.cwd();
  const tmp = mkdtempSync(join(tmpdir(), 'held-release-'));
  t.after(() => {
    process.chdir(cwd);
    rmSync(tmp, { recursive: true, force: true });
  });
  const repo = join(tmp, 'repo');
  for (const dir of ['scripts/release', 'site', 'app/lib', 'releases/changelog']) {
    mkdirSync(join(repo, dir), { recursive: true });
  }
  for (const file of ['scripts/release/changelog.mjs', 'scripts/release/record.mjs',
    'scripts/release/loc.mjs', 'site/releases.mjs']) copyFileSync(join(cwd, file), join(repo, file));
  const record = JSON.parse(readFileSync('releases/releases.json', 'utf8'));
  process.chdir(repo);
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const commit = message => {
    git('add', '.');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', message);
    return git('rev-parse', 'HEAD');
  };
  git('init', '-q', '-b', 'main');
  const base = { ...record.releases[0], sha: commit('Baseline') };
  const save = (path, data) => writeFileSync('releases/' + path, JSON.stringify(data));
  save('releases.json', { ...record, releases: [base] });
  const off = { rollout: 'off', note: 'Hidden' };
  const full = { rollout: 'full', note: 'Visible' };
  const gates = flags => save('flags.json', { flags, holds: {} });
  gates({ retired: off, future: off, visible: full });
  const pending = 'changelog/pending.json';
  const old = { category: 'new', de: 'Alt.', en: 'Old.', flag: 'retired', hold: null, pr: 1, sha: base.sha };
  save(pending, { items: [old] });
  writeFileSync('app/lib/example.dart', 'void main() {}\n');
  const sha = commit('Feature (#2)\n\n## Changelog\n' +
    'new\nde: Entfernt.\nen: Retired.\nflag: retired\n\n' +
    'new\nde: Später.\nen: Later.\nflag: future\n\n' +
    'new\nde: Jetzt.\nen: Now.\nflag: visible');
  const candidate = { version: '2.0.0', build: base.build + 1, sha, recordDate: base.date };
  const reviewed = reviewEvidence(candidate, base, tmp);
  const row = { ...candidate, ...reviewed, identity: 'a'.repeat(64), phase: 'submit-play' };
  const render = c => prepare(c, {}, {}, tmp);
  // A queued build can first qualify with newer pending notes than its SHA.
  const added = { ...old, flag: 'future', de: 'Neu.', en: 'Added.' };
  save(pending, { items: [old, added] });
  commit('Carry notes from the preceding release');
  const later = reviewEvidence(candidate, base, tmp);
  assert.notEqual(later.notes, reviewed.notes);
  assert.deepEqual(render(row).evidence, reviewed);
  gates({ future: off, visible: full });
  save(pending, { items: [added] });
  commit('Retire a feature and revise the queue');
  gates({ future: full, visible: full });
  commit('Open another feature for the next release');

  const { evidence, changes } = render(row);
  assert.deepEqual(reviewPacket({ ...row, appleFirst: {} }, base, tmp), { evidence });
  assert.deepEqual(reviewPacket({ ...row, appleFirst: {}, phase: 'release-apple' }, base, tmp), { evidence, files: changes });
  assert.deepEqual(evidence, reviewed);
  assert.deepEqual(render({ ...row, ...later }).evidence, later);
  assert.deepEqual(Object.keys(changes).sort(), ['releases/' + pending, 'releases/releases.json']);
  const entry = JSON.parse(changes['releases/releases.json']).releases.at(-1);
  assert.deepEqual(entry.changelog.store, reviewed.store);
  assert.deepEqual(entry.changelog.items.new.map(i => i.en), ['Now.']);
  assert.deepEqual(JSON.parse(changes['releases/' + pending]).items.map(i => i.en), ['Added.', 'Later.']);
  assert.throws(() => reviewEvidence(candidate, base, tmp), /changelog validation failed/);
  assert.throws(() => render({ ...row, notes: '0'.repeat(64) }), /Cannot reproduce/);
  assert.throws(() => render({ ...row, store: {} }), /store texts changed/);
  gates({ future: full, visible: off });
  commit('Close a previously public gate');
  assert.throws(() => render(row), /record validation failed/);
});

test('a pinned automatic job verifies the exact phase and independent store reads before using a grant', () => {
  const identity = 'a'.repeat(64);
  const c = { identity, notes: 'b'.repeat(64), build: 1800, version: '2.0.0', status: 'approved',
    appleFirst: { at: 100 }, approvedAt: 100 };
  const held = { state: 'ready' };
  const absent = { state: 'absent' };
  const live = { state: 'live', live: c.version, 'live_build': c.build };
  for (const [phase, apple, play, step] of [
    ['submit-apple', held, absent, 'submit-play'], ['submit-play', held, live, 'release-apple'],
    ['release-apple', live, live, 'web'], ['web', live, live, 'web'], ['record', live, live, 'record'],
  ]) {
    const row = { ...c, phase };
    const grant = { identity, step };
    assert.equal(checkedDelivery(row, apple, play, grant), step);
    for (const other of ['submit-apple', 'submit-play', 'release-apple', 'wait', 'web', 'record'].filter(x => x !== step)) {
      assert.throws(() => checkedDelivery(row, apple, play, { identity, step: other }));
    }
    for (const patch of [{ pausedAt: 2 }, { approvedAt: 99 }, { appleFirst: null }, { identity: 'changed' }]) {
      assert.throws(() => checkedDelivery({ ...row, ...patch }, apple, play, grant));
    }
    assert.throws(() => checkedDelivery(row, { state: 'review' }, play, grant));
    assert.throws(() => checkedDelivery(row, apple, { state: 'managed' }, grant));
    if (play === live) assert.throws(() => checkedDelivery(row, apple, { ...play, 'live_build': 1799 }, grant));
    if (apple === live) assert.throws(() => checkedDelivery(row, { ...apple, live: '1.0.0' }, play, grant));
    assert.throws(() => checkedSubmission(row, { identity, step: 'submit-play' }), /initial Apple review/);
  }
});
