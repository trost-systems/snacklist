import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reserved } from '../lib/lead-reservation.mjs';

const now = 1800000000000;
const lifetime = { issued: now - 9000, expires: now + 60000 };
const job = '9'.repeat(64);
const direction = 'maintenance-scope-1';
const assignment = 'assigned-task-1234';
const branch = 'lead/small-change';
const author = 341616691;
const issue = '12345678-9abc-4def-a234-56789abcdef0';
const head = 'a'.repeat(40);
const target = 'list/count.dart';
const signal = { feature: 'list', issue, build: 1785, version: '1.0.9', platform: 'ios' };
function setup(route = 'maintenance') {
  const parent = { ...lifetime, id: direction, route, kinds: ['refactor'], approvedBy: 17020705 };
  const entry = { ...lifetime, id: assignment, route, kind: 'refactor', branch, author, issued: now - 8000, pull: 91,
    origin: 'engineering-lead', paths: ['app/lib/list/count.dart'], head, direction, job, target, ...signal };
  const proof = { sender: author, author, action: 'synchronize', at: now - 1000, branch, head, assignment,
    delivery: '550e8400-e29b-41d4-a716-446655440000' };
  const row = { number: 91, head, branch, author, route, created: now - 5000, hold: false, manual: [], legal: [],
    paths: [...entry.paths], incident: { issue, feature: 'list' } };
  const state = {
    lead: { assignments: { [assignment]: entry }, directions: { [direction]: parent }, revisions: { 91: proof } },
    jobs: { [job]: { id: job, ...signal, status: 'claimed', assignment, author, branch, target, origin: 'engineering-lead' } },
    last: { version: signal.version, build: signal.build }, health: { at: now - 60000 },
    incidents: { signal: { ...signal, kind: 'error', status: 'pending', observedAt: now - 60000, nonInternal: 2 } },
  };
  return { parent, entry, proof, row, state };
}

test('require an independent private direction, prior narrower reservation and verified actor on this revision', () => {
  const a = setup();
  assert(reserved(a.row, a.state, now));
  for (const edit of [
    f => { delete f.state.lead.revisions; },
    f => { f.proof.action = 'labeled'; },
    f => { f.proof.sender = 1; },
    f => { f.proof.at = now - 6000; },
    f => { f.proof.head = 'f'.repeat(40); },
    f => { f.proof.branch = 'other'; },
    f => { f.row.legal.push('sensitive-sdk'); },
    f => { f.row.hold = true; },
    f => { f.row.paths.push('app/lib/list/other.dart'); },
    f => { f.row.paths = f.entry.paths = ['app/lib/list/file.dart', 'scripts/deploy.sh']; },
    f => { f.entry.kind = 'docs'; },
    f => { f.entry.origin = 'caller'; },
    f => { f.entry.issued = now - 3000; },
    f => { f.entry.expires = now; },
    f => { f.entry.pull++; },
    f => { f.entry.head = 'b'.repeat(40); },
    f => { f.entry.revoked = true; },
    f => { f.parent.revoked = true; },
    f => { f.parent.issued = now - 7000; },
    f => { f.parent.approvedBy = author; },
    f => { f.parent.kinds = ['tests', 'tooling']; },
  ]) {
    const f = setup();
    edit(f);
    assert(!reserved(f.row, f.state, now), String(edit));
  }
});

test('Dependabot cannot borrow the author of an earlier revision', () => {
  const { row, proof, state } = setup('dependabot');
  row.author = proof.author = proof.sender = 49699333;
  row.branch = proof.branch = 'dependabot/pub/app/patch';
  delete state.lead.assignments;
  assert(reserved(row, state, now));
  proof.sender = author;
  assert(!reserved(row, state, now));
});

test('incident reservation requires a live matching report, exact app target and active build', () => {
  const a = setup('posthog');
  assert(reserved(a.row, a.state, now));
  for (const edit of [
    f => { f.entry.job = 'unknown'; },
    f => { f.row.incident.issue = 'other'; },
    f => { f.entry.build++; },
    f => { f.state.last.build++; },
    f => { f.state.jobs[job].assignment = 'other'; },
    f => { f.state.jobs[job].status = 'manual'; },
    f => { f.state.jobs[job].target = 'list/other.dart'; },
    f => { f.state.incidents.signal.status = 'resolved'; },
    f => { f.state.incidents.signal.platform = 'android'; },
    f => { f.state.incidents.signal.nonInternal = 0; },
    f => { f.state.health.at = f.state.incidents.signal.observedAt = now - 3600001; },
    f => { f.row.paths.push('app/lib/list/extra.dart'); },
    f => { f.row.paths.push('app/test/tips/extra_test.dart'); },
  ]) {
    const f = setup('posthog');
    edit(f);
    assert(!reserved(f.row, f.state, now), String(edit));
  }
});
