import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { owner, repoId } from '../lib/github.mjs';
import { decide, observe, snapshot } from '../lib/policy.mjs';
import {
  authorizeMergeGroup, enqueueOptions, groupCheckBody, mergeQueueRule,
  queueMembers, tipFromMergeGroup,
} from '../lib/merge-queue.mjs';

const base = 'b'.repeat(40);
const headA = 'a'.repeat(40);
const headB = 'c'.repeat(40);
const groupSha = 'd'.repeat(40);
const now = Date.parse('2026-12-23T00:00:00Z');
const files = [{ filename: 'app/lib/list/list.dart', patch: '@@\n+item\n', status: 'modified',
  sha: '1'.repeat(40), additions: 1, deletions: 0 }];

function pull(number, head, branch = 'agent/pr-' + number) {
  return {
    user: { id: owner }, number, head: { repo: { id: repoId }, ref: branch, sha: head },
    base: { ref: 'main', repo: { id: repoId }, sha: base }, body: '## Changelog',
    title: 'Change ' + number, commits: 1, 'changed_files': 1, state: 'open',
    'created_at': new Date(now).toISOString(), additions: 1, deletions: 0,
  };
}

test('merge group tip refs encode the PR number and reviewed head', () => {
  assert.deepEqual(tipFromMergeGroup({
    base_ref: 'refs/heads/main', base_sha: base, head_sha: groupSha,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-931-' + headA,
  }), { number: 931, head: headA, groupSha, base });
  assert.equal(tipFromMergeGroup({
    base_ref: 'refs/heads/release', base_sha: base, head_sha: groupSha,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-931-' + headA,
  }), null);
  assert.equal(tipFromMergeGroup({
    base_ref: 'refs/heads/main', base_sha: base, head_sha: groupSha,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-931-deadbeef',
  }), null);
});

test('queue membership is the ordered prefix through the tip PR', async () => {
  const graphql = async () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      { position: 1, state: 'AWAITING_CHECKS', pullRequest: { number: 930, headRefOid: headA } },
      { position: 2, state: 'QUEUED', pullRequest: { number: 931, headRefOid: headB } },
      { position: 3, state: 'QUEUED', pullRequest: { number: 932, headRefOid: 'e'.repeat(40) } },
    ] } } } },
  });
  assert.deepEqual(await queueMembers(graphql, 931), [
    { number: 930, head: headA, position: 1 },
    { number: 931, head: headB, position: 2 },
  ]);
  await assert.rejects(() => queueMembers(graphql, 999), /not in the merge queue/);
});

test('a merge group check succeeds only when every member still has a valid approval', async () => {
  const snapA = snapshot(pull(930, headA), files);
  const snapB = snapshot(pull(931, headB, 'agent/pr-931'), files);
  const state = { schema: 1, requests: {}, grants: {} };
  observe(state, snapA, now);
  decide(state, snapA, 'approve', snapA.identity, now);
  observe(state, snapB, now);
  decide(state, snapB, 'approve', snapB.identity, now);
  const writes = [];
  const read = async path => {
    if (path === '/pulls/930') return pull(930, headA);
    if (path === '/pulls/931') return pull(931, headB, 'agent/pr-931');
    if (path.startsWith('/pulls/930/files')) return files;
    if (path.startsWith('/pulls/931/files')) return files;
    if (path.startsWith('/commits/' + groupSha + '/check-runs')) return { 'check_runs': [] };
    throw new Error(path);
  };
  const graphql = async () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      { position: 1, state: 'AWAITING_CHECKS', pullRequest: { number: 930, headRefOid: headA } },
      { position: 2, state: 'AWAITING_CHECKS', pullRequest: { number: 931, headRefOid: headB } },
    ] } } } },
  });
  const write = async (path, method, body) => {
    writes.push({ path, method, body });
    return {};
  };
  const body = groupCheckBody(groupSha, [snapA, snapB].map(s => ({ ...s, status: 'approved' })), true);
  assert.equal(body.conclusion, 'success');
  assert.match(body.output.title, /Approved members/);
  assert.equal(enqueueOptions(headA, 'rebase').merge_action, 'merge_queue');
  assert.equal(mergeQueueRule([{ type: 'merge_queue' }]), true);
  assert.equal(mergeQueueRule([{ type: 'required_status_checks' }]), false);

  const members = await authorizeMergeGroup(read, graphql, write, {
    base_ref: 'refs/heads/main', base_sha: base, head_sha: groupSha,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-931-' + headB,
  }, (reason, apply) => apply(state));
  assert.equal(members.length, 2);
  assert.equal(writes[0].method, 'POST');
  assert.equal(writes[0].body.head_sha, groupSha);
  assert.equal(writes[0].body.conclusion, 'success');
  assert.equal(writes[0].body.name, 'Snacklist release authorization');
});

test('a changed member contribution refuses the merge group', async () => {
  const snapA = snapshot(pull(930, headA), files);
  const state = { schema: 1, requests: {}, grants: {} };
  observe(state, snapA, now);
  decide(state, snapA, 'approve', snapA.identity, now);
  const changedFiles = [{ ...files[0], patch: '@@\n+other\n' }];
  const read = async path => {
    if (path === '/pulls/930') return pull(930, headA);
    if (path.startsWith('/pulls/930/files')) return changedFiles;
    if (path.startsWith('/commits/' + groupSha + '/check-runs')) return { 'check_runs': [] };
    throw new Error(path);
  };
  const graphql = async () => ({
    data: { repository: { mergeQueue: { entries: { nodes: [
      { position: 1, state: 'AWAITING_CHECKS', pullRequest: { number: 930, headRefOid: headA } },
    ] } } } },
  });
  await assert.rejects(() => authorizeMergeGroup(read, graphql, async () => ({}), {
    base_ref: 'refs/heads/main', base_sha: base, head_sha: groupSha,
    head_ref: 'refs/heads/gh-readonly-queue/main/pr-930-' + headA,
  }, (reason, apply) => apply(state)), /Missing release authorization for #930/);
});
