import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHmac, generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { test } from 'node:test';
import { installation, repoId } from '../lib/github.mjs';
import { checkIssuer, inspectProofs, leadApp, leadCheck, leadDelivery, leadInstallation,
  proofBinding, reviewMessage } from '../lib/lead-proof.mjs';

const now = 1800000000000;
const head = 'a'.repeat(40);
const branch = 'dependabot/pub/app/patch';
const author = 49699333;
const slug = 'snacklist-engineering-lead';
const permissions = { metadata: 'read', contents: 'read', 'pull_requests': 'read', checks: 'write' };
const secret = randomBytes(32);
function signed(event) {
  const raw = Buffer.from(JSON.stringify(event));
  const signature = 'sha256=' + createHmac('sha256', secret).update(raw).digest('hex');
  return leadDelivery(raw, signature, secret);
}

function setup({ proofs = ['independent-codex', 'reproduced-npm-lock'],
  digest = proofs.includes('reproduced-npm-lock') ? '2'.repeat(64) : undefined, signedDigest = digest } = {}) {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const reviewer = publicKey.export({ type: 'spki', format: 'der' }).toString('base64url');
  const policy = 'c'.repeat(40);
  const c = { nonce: 'n'.repeat(43), issued: now - 1000, expires: now + 60000, direction: 'dependabot' };
  const row = { number: 42, head, branch, author, base: 'b'.repeat(40), route: 'dependabot',
    digest: 'd'.repeat(64), created: now - 4000, legal: [], manual: [], proofs, upgrades: digest ? { npmDigest: digest } : {} };
  const report = { mode: 'report-only', outcome: 'needs-evidence', layers: [row] };
  c.binding = proofBinding(report.layers, 42, policy, c);
  const reviewedAt = now - 500;
  const message = reviewMessage(c.binding, reviewedAt, row.proofs, signedDigest);
  c.review = { reviewedAt, signature: sign(null, Buffer.from(message), privateKey).toString('base64url') };
  if (signedDigest !== undefined) c.review.npmDigest = signedDigest;
  const check = { id: 223, name: leadCheck, app: { id: leadApp, slug }, 'head_sha': head, status: 'completed',
    conclusion: 'success', 'external_id': c.binding };
  const event = { installation: { id: installation }, action: 'completed', repository: { id: repoId }, 'check_run': check };
  c.delivery = signed(event);
  c.issuer = { app: leadApp, installation: leadInstallation, check: check.id, binding: c.binding };
  const run = { id: 35, 'run_number': 31, repository: { id: repoId }, path: '.github/workflows/ci.yml',
    'workflow_id': 393139098, 'head_sha': head, event: 'pull_request', status: 'completed', conclusion: 'success' };
  const jobs = ['changes', 'lint', 'ci-ok'].map(name => ({ name, conclusion: 'success', 'head_sha': head }));
  const listing = { 'total_count': 1, 'check_runs': [structuredClone(check)] };
  const read = path => {
    if (path === '/check-runs/223') return check;
    if (path === '/commits/' + head + '/check-runs?check_name=Snacklist%20Engineering%20Lead&filter=all&per_page=100') return listing;
    if (path === '/actions/workflows/393139098/runs?event=pull_request&head_sha=' + head + '&per_page=100') {
      return { 'total_count': 1, 'workflow_runs': [run] };
    }
    if (path === '/actions/runs/35/jobs?filter=latest&per_page=100') return { jobs };
    throw new Error('Unrecognized route');
  };
  const lead = { policy, reviewer, isolated: true, legalCurrent: true, challenges: { 42: c },
    revisions: { 42: { sender: author, author, action: 'opened', head, branch, at: now - 2000, delivery: 'v'.repeat(32) } } };
  const state = { lead };
  return { c, check, listing, state, lead, report, row, read, event, jobs, run };
}

test('signed delivery identifies Guard, while the independent read must pin the issuing App and installation', () => {
  const app = { id: leadApp, slug, 'client_id': 'Iv23lirgFnUD0LRTCciK', owner: { id: 267752722 }, permissions };
  const installed = { id: leadInstallation, 'app_id': leadApp, account: app.owner,
    'target_type': 'Organization', 'repository_selection': 'selected', 'suspended_at': null, permissions };
  const access = { 'total_count': 1, repositories: [{ id: repoId }] };
  assert(checkIssuer(app, installed, access));
  assert(!checkIssuer(app, installed, { ...access, 'total_count': 2 }));
  assert(!checkIssuer(app, installed, { ...access, repositories: [{ id: 2 }] }));
  for (const changes of [{ id: installation }, { 'app_id': 42 }, { 'repository_selection': 'all' }, { 'suspended_at': 4 },
    { permissions: { ...permissions, secrets: 'write' } }, { account: { id: 3 } }]) {
    assert(!checkIssuer(app, { ...installed, ...changes }, access));
  }
  const { event } = setup();
  assert(signed(event));
  assert.equal(leadDelivery(Buffer.from(JSON.stringify(event)), '', secret), undefined);
  assert.equal(leadDelivery(Buffer.from(JSON.stringify(event)), 'sha256=' + '0'.repeat(64), secret), undefined);
  for (const changes of [{ action: 'created' }, { repository: { id: 12 } }, { installation: { id: leadInstallation } },
    { 'check_run': { ...event.check_run, app: { id: 99, slug } } }, { 'check_run': { ...event.check_run, conclusion: 'failure' } }]) {
    assert.equal(signed({ ...event, ...changes }), undefined);
  }
});

test('read-only diagnostics require fresh independent review, clean CI, current signed evidence and private scope', async () => {
  const { report, state, read } = setup();
  const prior = structuredClone(state);
  assert.deepEqual(await inspectProofs(report, state, read, now), []);
  assert.deepEqual(state, prior);
  for (const edit of [
    f => { f.report.outcome = 'held'; },
    f => { f.lead.paused = true; },
    f => { f.lead.adminWindow = true; },
    f => { f.lead.isolated = false; },
    f => { delete f.lead.legalCurrent; },
    f => { f.lead.holds = { 42: 'no-go' }; },
    f => { f.lead.policy = '4'.repeat(40); },
    f => { f.lead.reviewer = setup().lead.reviewer; },
    f => { f.state.workers = { [f.lead.reviewer]: {} }; },
    f => { f.c.usedAt = now; },
    f => { f.c.revoked = true; },
    f => { f.c.expires = now; },
    f => { f.c.issued = now + 1; },
    f => { f.c.nonce = 'w'.repeat(43); },
    f => { f.c.direction = 'maintenance'; },
    f => { f.c.review.reviewedAt++; },
    f => { delete f.c.review.npmDigest; },
    f => { f.row.upgrades.npmDigest = f.c.review.npmDigest = '9'.repeat(64); },
    f => { f.c.review = { status: 'clean' }; },
    f => { delete f.c.review; },
    f => { f.row.proofs.push('targeted-review'); },
    f => { f.row.base = 'e'.repeat(40); },
    f => { f.row.digest = 'e'.repeat(64); },
    f => { f.row.head = 'f'.repeat(40); },
    f => { f.row.number++; },
    f => { f.lead.revisions[42].sender = 341616691; },
    f => { f.c.issuer.installation = installation; },
    f => { f.c.delivery.id++; },
    f => { f.run.workflow_id++; },
    f => { f.jobs.pop(); },
    f => { f.jobs[0].head_sha = 'd'.repeat(40); },
    f => { f.check.app.id++; },
    f => { f.check.external_id = 'e'.repeat(64); },
    f => { f.check.head_sha = 'd'.repeat(40); },
    f => { f.listing.total_count++; },
    f => { f.listing.check_runs[0].conclusion = 'failure'; },
    f => { f.listing.total_count++; f.listing.check_runs.push({ ...f.check, id: 224, status: 'in_progress' }); },
    f => { f.read = () => { throw new Error('internal response'); }; },
  ]) {
    const f = setup();
    edit(f);
    assert((await inspectProofs(f.report, f.state, f.read, now)).length, String(edit));
  }
});

test('a signature over requirements alone, another lock or unsupported machine evidence cannot clear a report', async () => {
  for (const signedDigest of [null, '4'.repeat(64), '']) {
    const { report, state, read } = setup({ signedDigest });
    assert.deepEqual(await inspectProofs(report, state, read, now), ['independent-review']);
  }
  for (const proof of ['reproduced-pub-lock', 'reproduced-widgetbook-lock', 'unchanged-pub-licenses', 'regression-before-after']) {
    const { report, state, read } = setup({ proofs: ['independent-codex', proof] });
    assert.deepEqual(await inspectProofs(report, state, read, now), ['missing-execution-evidence']);
  }
  const { report, state, read } = setup({ proofs: ['independent-codex'], signedDigest: '4'.repeat(64) });
  assert.deepEqual(await inspectProofs(report, state, read, now), ['independent-review', 'missing-execution-evidence']);
});

test('a restack changes the child challenge and an upper approval cannot cover its parent', () => {
  const { row, c, lead } = setup();
  const upper = { ...row, number: 43, head: 'f'.repeat(40), base: head };
  const chain = [row, upper];
  const parent = proofBinding(chain, row.number, lead.policy, c);
  const child = proofBinding(chain, upper.number, lead.policy, c);
  assert.equal(parent, c.binding);
  assert.notEqual(parent, child);
  row.digest = 'c'.repeat(64);
  assert.notEqual(proofBinding(chain, upper.number, lead.policy, c), child);
  assert.notEqual(proofBinding([upper], upper.number, lead.policy, c), child);
});
