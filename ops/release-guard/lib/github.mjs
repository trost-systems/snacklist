import process from 'node:process';
import { Buffer } from 'node:buffer';
import { sign, createHmac, timingSafeEqual } from 'node:crypto';

export const repo = 'trost-systems/snacklist';
export const stateRepo = 'trost-systems/snacklist-release-state';
export const repoId = 1429864759;
export const owner = 17020705;
export const bot = 341616691;
export const appId = 6298472;
export const installation = 194849351;
export const origin = 'https://snacklist-release-guard.vercel.app';
export const checkName = 'Snacklist release authorization';

export class Refusal extends Error {
  constructor(status, reason) {
    super(reason);
    this.status = status;
  }
}
export function config() {
  const app = JSON.parse(process.env.GUARD_GITHUB);
  if (app.id !== appId) throw new Refusal(503, 'Unexpected application');
  return app;
}
export function signedBody(raw, supplied, secret) {
  if (!/^sha256=[a-f0-9]{64}$/.test(supplied || '')) return false;
  return timingSafeEqual(createHmac('sha256', secret).update(raw).digest(),
    Buffer.from(supplied.slice(7), 'hex'));
}
function appJwt() {
  const now = Math.floor(Date.now() / 1000);
  const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url');
  const message = encode({ alg: 'RS256', typ: 'JWT' }) + '.' +
    encode({ iss: appId, iat: now - 60, exp: now + 480 });
  return message + '.' + sign('RSA-SHA256', Buffer.from(message), config().pem).toString('base64url');
}

export async function api(path, token, method = 'GET', body = undefined) {
  const asyncMerge = /\/pulls\/[1-9]\d*\/merge-async(?:\/|$)/.test(path);
  const r = await fetch('https://api.github.com' + path, {
    method, redirect: 'error', signal: AbortSignal.timeout(12000),
    headers: {
      Authorization: 'Bearer ' + token, Accept: 'application/vnd.github+json',
      // The 2026 PR response dropped merge_commit_sha. Keep the receipt
      // reader on the existing version, including for a grouped rebase.
      'Content-Type': 'application/json', 'X-GitHub-Api-Version':
        asyncMerge || path.includes('/stacks/') ? '2026-03-10' : '2022-11-28',
      'User-Agent': 'snacklist-release-guard',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  // An identical in-flight request can be followed by UUID. The caller
  // must still match its head, merge options and bypass flag.
  if (asyncMerge && method === 'PUT' && r.status === 409) {
    const pending = await r.json();
    if (pending.status === 'pending') return pending;
  }
  if (!r.ok) throw new Refusal(r.status, 'GitHub request failed');
  return r.status === 204 ? undefined : r.json();
}

const tokens = new Map();
export function resetGithubTokens() { tokens.clear(); }
// Never give the installation token to a runner. Limit each token to one
// repository and to the rights of its specific operation.
export async function github(purpose) {
  const state = purpose === 'state' || purpose === 'readState';
  const permissions = {
    inspect: { actions: 'read', contents: 'read', pull_requests: 'read', checks: 'read' },
    // Requested only for merge-group membership. GitHub's installation token
    // key is merge_queues (read|write). Ordinary inspect must not ask for it:
    // if the App has not been granted Merge queues yet, token creation fails.
    queue: { merge_queues: 'read', pull_requests: 'read', contents: 'read' },
    // GraphQL enqueuePullRequest needs Merge queues: write. Direct merges
    // keep the narrower publish token. Native stacks still use merge-async.
    enqueue: { contents: 'write', pull_requests: 'write', merge_queues: 'write' },
    check: { checks: 'write' },
    publish: { contents: 'write', pull_requests: 'write' },
    readState: { contents: 'read' },
    state: { contents: 'write' },
    dispatch: { contents: 'write' },
    deployment: { deployments: 'write' },
  }[purpose];
  if (!permissions) throw new Error('Unknown GitHub capability');
  let saved = tokens.get(purpose);
  if (!saved || saved.until < Date.now()) {
    let data;
    try {
      data = await api('/app/installations/' + installation + '/access_tokens', appJwt(), 'POST', {
        repository_ids: [state ? 1503200288 : repoId], permissions,
      });
    } catch (error) {
      if (purpose === 'queue') throw new Refusal(409, 'Merge queue membership unavailable');
      if (purpose === 'enqueue') throw new Refusal(409, 'Merge queue enqueue unavailable');
      throw error;
    }
    saved = { token: data.token, until: Date.parse(data.expires_at) - 120000 };
    tokens.set(purpose, saved);
  }
  const call = async (path, method, body) => {
    if (!path.startsWith('/') || path.split('/').includes('..')) throw new Error('Invalid API path');
    if (purpose === 'readState' && method && method !== 'GET') throw new Refusal(403, 'Read-only release state');
    const base = '/repos/' + (state ? stateRepo : repo);
    if (state && method && method !== 'GET') {
      const current = await api(base, saved.token);
      if (current.id !== 1503200288 || current.private !== true || current.default_branch !== 'main') {
        throw new Refusal(503, 'Private release state unavailable');
      }
    }
    return api(base + (path === '/' ? '' : path), saved.token, method, body);
  };
  // Only a ledger rebase needs a non-fast-forward update. GitHub must
  // compare the old tip atomically with the write, even on a retry.
  if (purpose === 'publish') call.moveRecord = async (build, before, after) => {
    if (!Number.isSafeInteger(build) || build < 1 || ![before, after].every(v =>
        typeof v === 'string' && /^(?!0{40}$)[a-f0-9]{40}$/.test(v))) {
      throw new Refusal(400, 'Invalid record update');
    }
    const result = await api('/graphql', saved.token, 'POST', {
      query: 'mutation Record($input: UpdateRefsInput!) { updateRefs(input: $input) { clientMutationId } }',
      variables: { input: { repositoryId: 'R_kgDOVToBNw', clientMutationId: after, refUpdates: [{
        name: 'refs/heads/release-record/' + build, beforeOid: before, afterOid: after, force: true,
      }] } },
    });
    if (result?.errors || result?.data?.updateRefs?.clientMutationId !== after) {
      throw new Refusal(409, 'Could not confirm the record branch update');
    }
  };
  if (purpose === 'inspect') {
    call.artifact = async id => {
      if (!/^[1-9]\d+$/.test(id)) throw new Refusal(400, 'Invalid artifact identifier');
      const r = await fetch('https://api.github.com/repos/' + repo + '/actions/artifacts/' + id + '/zip', {
        redirect: 'manual', signal: AbortSignal.timeout(10000), headers: {
          Authorization: 'Bearer ' + saved.token, Accept: 'application/vnd.github+json',
          'User-Agent': 'snacklist-release-guard',
        },
      });
      const url = r.headers.get('location');
      if (r.status !== 302 || !url?.startsWith('https://')) throw new Refusal(409, 'GitHub archive unavailable');
      return url;
    };
  }
  if (purpose === 'queue') {
    call.graphql = (query, variables) => {
      if (typeof query !== 'string' || !query.includes('mergeQueue') ||
          variables?.owner !== 'trost-systems' || variables?.name !== 'snacklist') {
        throw new Refusal(400, 'Unexpected GraphQL request');
      }
      return api('/graphql', saved.token, 'POST', { query, variables });
    };
  }
  // PUT /merge-async accepts this App token and then fails the async
  // worker with "Enqueuer is not authorized to merge" (github/gh-stack#497).
  // GraphQL enqueuePullRequest succeeds with the same installation token.
  // expectedHeadOid makes GitHub refuse if the approved head moved.
  if (purpose === 'enqueue') {
    call.dequeuePullRequest = id => {
      if (typeof id !== 'string' || !/^[A-Za-z0-9_=-]{8,200}$/.test(id)) {
        throw new Refusal(400, 'Invalid merge queue withdrawal');
      }
      return api('/graphql', saved.token, 'POST', {
        query: `mutation Withdraw($id: ID!) {
          dequeuePullRequest(input: { id: $id }) { mergeQueueEntry { id } }
        }`,
        variables: { id },
      });
    };
    call.enqueuePullRequest = (pullRequestId, expectedHeadOid) => {
      if (typeof pullRequestId !== 'string' || !/^[A-Za-z0-9_=-]{8,200}$/.test(pullRequestId) ||
          typeof expectedHeadOid !== 'string' || !/^(?!0{40}$)[a-f0-9]{40}$/.test(expectedHeadOid)) {
        throw new Refusal(400, 'Invalid merge queue enqueue');
      }
      return api('/graphql', saved.token, 'POST', {
        query: `mutation EnqueuePullRequest($pullRequestId: ID!, $expectedHeadOid: GitObjectID!) {
          enqueuePullRequest(input: { pullRequestId: $pullRequestId, expectedHeadOid: $expectedHeadOid }) {
            mergeQueueEntry { id position state }
          }
        }`,
        variables: { pullRequestId, expectedHeadOid },
      });
    };
  }
  return call;
}

export async function verifyAccess() {
  const list = await api('/app/installations/' + installation, appJwt());
  if (list.app_id !== appId || list.account?.id !== 267752722 || list.repository_selection !== 'selected' ||
      list.suspended_at) throw new Refusal(503, 'Check installation scope');
  const [main, state] = await Promise.all(['inspect', 'state'].map(async scope => (await github(scope))('/')));
  if (main.id !== repoId || state.id !== 1503200288 || !state.private) throw new Refusal(503, 'Check repository access');
  return { application: appId, project: main.full_name, privateState: state.full_name };
}

// Old snapshots remain in private Git history. Pruning stale evidence
// requires fresh approval if a later production range spans a long backlog.
export function compact(s, now) {
  function retire(rows, done, keep) {
    const old = Object.entries(rows || {}).filter(([, row]) => done(row));
    for (const [id] of old.slice(0, Math.max(0, old.length - keep))) delete rows[id];
  }
  retire(s.requests, row => row.status === 'closed' && !s.queueClaims?.[row.number], 500);
  retire(s.queueGroups, group => group.retiredAt || !group.members.some(m =>
    s.queueClaims?.[m.number]?.key === m.key) && group.at < now - 86400000, 50);
  retire(s.queueStops, stop => stop.at < now - 7 * 86400000, 50);
  retire(s.releases, row => row.run !== s.active && row.run !== s.web &&
    ['complete', 'superseded', 'rejected'].includes(row.status), 30);
  retire(s.grants, row => row.revoked || row.expires < now, 0);
  retire(s.jobs, row => row.created < now - 90 * 86400000, 0);
  retire(s.watch, row => row.expires < now, 0);
  retire(s.workers, row => row.expires < now, 0);
  retire(s.incidents, row => ['resolved', 'superseded'].includes(row.status) &&
    row.firstSeen < now - 2 * 86400000, 100);
}

// One private, non-executable JSON file. Replacement needs the blob SHA we
// actually read. Retry concurrent decisions against the latest snapshot.
export async function readState(client) {
  try {
    const file = await client('/contents/guard.json?ref=main');
    if (file.encoding !== 'base64') throw new Refusal(503, 'State file unavailable');
    const data = JSON.parse(Buffer.from(file.content, 'base64'));
    if (data.schema !== 1) throw new Refusal(503, 'State version mismatch');
    return { data, sha: file.sha };
  } catch (e) {
    if (e.status !== 404) throw e;
    // A missing installation must not be mistaken for an empty state store.
    const check = await client('/git/ref/heads/main');
    if (!check.object?.sha) throw e;
    return { data: { schema: 1, devices: [], requests: {}, grants: {}, releases: {}, incidents: {} } };
  }
}

export async function change(reason, apply, client) {
  client ||= await github('state');
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, sha } = await readState(client);
    const before = JSON.stringify(data);
    const result = apply(data);
    if (result instanceof Promise) throw new Error('State transitions must be synchronous');
    if (Buffer.byteLength(before) > 400000) compact(data, Date.now());
    const after = JSON.stringify(data);
    if (after === before) return result;
    if (Buffer.byteLength(after) > 900000) throw new Refusal(503, 'State needs archiving');
    try {
      await client('/contents/guard.json', 'PUT', {
        sha, message: reason, content: Buffer.from(after).toString('base64'), branch: 'main',
      });
      return result;
    } catch (e) {
      if (e.status !== 409 && !(e.status === 422 && !sha)) throw e;
    }
  }
  throw new Refusal(409, 'Concurrent update, please retry');
}
