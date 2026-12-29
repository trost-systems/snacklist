import process from 'node:process';
import { Buffer } from 'node:buffer';
import { randomBytes, createHash } from 'node:crypto';
import { SignJWT, jwtVerify, createRemoteJWKSet } from 'jose';
import { api, config, owner, origin, repo, repoId, Refusal } from './github.mjs';
import { readReview, reviewHash } from '../public/review-link.js';

export const keys = () => JSON.parse(process.env.GUARD_KEYS);
const secret = () => Buffer.from(keys().key, 'base64url');
export const nonce = () => randomBytes(32).toString('base64url');
export const hash = data => createHash('sha256').update(data).digest('base64url');
const sign = (body, purpose, duration) => new SignJWT(body).setProtectedHeader({ alg: 'HS256' })
  .setAudience(purpose).setIssuer(origin).setIssuedAt().setExpirationTime(duration).sign(secret());
const cookie = (name, value, seconds) => '__Host-' + name + '=' + value +
  '; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + seconds;

async function session(request, purpose) {
  const name = '__Host-' + purpose + '=';
  const token = request.headers.get('cookie')?.split(/;\s*/).find(s => s.startsWith(name))?.slice(name.length);
  try {
    const { payload } = await jwtVerify(token || '', secret(), {
      issuer: origin, audience: purpose, algorithms: ['HS256'], requiredClaims: ['iat', 'exp'],
    });
    return payload;
  } catch { throw new Refusal(401, 'Sign in with GitHub'); }
}
export async function requireOwner(req) {
  const { sub } = await session(req, 'owner');
  if (sub !== String(owner)) throw new Refusal(403, 'Owner access required');
  if (req.method === 'POST' && (req.headers.get('origin') !== origin ||
    req.headers.get('content-type') !== 'application/json' || req.headers.get('x-snacklist') !== 'approve')) {
    throw new Refusal(403, 'Invalid request origin');
  }
}
// Only the signed-in inbox can issue and return this short-lived form.
// The server supplies the time. A store job cannot post its own proof.
export function playForm(context, now) {
  return sign({ sub: String(owner), context, at: now }, 'play-check', '10m');
}
export async function readPlayForm(form) {
  if (!form || form.managed !== true || form.empty !== true || typeof form.ticket !== 'string') {
    throw new Refusal(409, 'Check Managed publishing and the entire Play batch');
  }
  try {
    const { payload } = await jwtVerify(form.ticket, secret(), {
      issuer: origin, audience: 'play-check', subject: String(owner), algorithms: ['HS256'],
      requiredClaims: ['iat', 'exp', 'at', 'context'],
    });
    return { at: payload.at, context: payload.context };
  } catch { throw new Refusal(409, 'Refresh and check Play Console again'); }
}
export async function login(request) {
  const state = nonce();
  const verifier = nonce();
  // Carry only a validated PR and revision through sign-in. The OAuth
  // redirect URI and the callback's destination origin are always fixed.
  const review = readReview(new URL(request.url).searchParams.get('review'));
  const url = new URL('https://github.com/login/oauth/authorize');
  url.search = new URLSearchParams({ client_id: config().client_id, state, redirect_uri: origin + '/api/callback',
    code_challenge: hash(verifier), code_challenge_method: 'S256', allow_signup: 'false' });
  return new Response(null, { status: 303, headers: {
    location: url.href,
    'Set-Cookie': cookie('login', await sign({ state, verifier, review }, 'login', '10m'), 600),
  } });
}
export async function callback(req) {
  const { state, verifier, review } = await session(req, 'login');
  const params = new URL(req.url).searchParams;
  if (params.get('state') !== state || !params.get('code')) throw new Refusal(403, 'Expired login');
  const { client_id, client_secret } = config();
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10000), headers: { Accept: 'application/json' },
    body: new URLSearchParams({ client_id, client_secret, code: params.get('code'),
      code_verifier: verifier, redirect_uri: origin + '/api/callback' }),
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) throw new Refusal(403, 'Sign in again');
  const user = await api('/user', result.access_token);
  if (user.id !== owner) throw new Refusal(403, 'Only the Snacklist owner may approve');
  const headers = new Headers({ location: origin + '/' + reviewHash(review) });
  headers.append('Set-Cookie', cookie('login', '', 0));
  headers.append('Set-Cookie', cookie('owner', await sign({ sub: String(owner) }, 'owner', '12h'), 43200));
  return new Response(null, { status: 303, headers });
}
export function logout() {
  return new Response(null, { status: 204, headers: { 'Set-Cookie': cookie('owner', '', 0) } });
}
// Share short read-only probes within one function instance, including
// concurrent requests and outages. Never use this for permission to act.
export function sharedProbe(load) {
  let promise;
  let until = 0;
  return (now = Date.now()) => {
    if (!promise || now >= until) {
      until = now + 60000;
      promise = Promise.resolve().then(load);
    }
    return promise;
  };
}

export function restrict(handler, methods) {
  return async request => {
    try {
      if (!methods.includes(request.method)) throw new Refusal(405, 'Method not allowed');
      const result = await handler(request);
      const response = result instanceof Response ? result : Response.json(result);
      response.headers.set('Cache-Control', 'private, no-store');
      return response;
    } catch (e) {
      // No request bodies, OAuth codes, provider output, device URLs or tokens in logs.
      const status = e instanceof Refusal ? e.status : 503;
      if (status >= 500) console.error('Guard service failed', status, e.name);
      return Response.json({ error: e instanceof Refusal ? e.message : 'Service temporarily unavailable' },
        { status, headers: { 'Cache-Control': 'private, no-store' } });
    }
  };
}

const githubKeys = createRemoteJWKSet(new URL('https://token.actions.githubusercontent.com/.well-known/jwks'));
export function workflowClaims(p, file, environment) {
  const workflow = repo + '/.github/workflows/' + file + '@refs/heads/main';
  if (p.repository !== repo || p.repository_id !== String(repoId) || p.repository_owner_id !== '267752722' ||
      p.ref !== 'refs/heads/main' || p.ref_protected !== 'true' && p.ref_protected !== true ||
      p.workflow_ref !== workflow || p.job_workflow_ref && p.job_workflow_ref !== workflow ||
      p.environment !== environment || p.sub !== 'repo:trost-systems@267752722/snacklist@1429864759:environment:' + environment ||
      p.runner_environment !== 'github-hosted' || !/^[0-9a-f]{40}$/.test(p.sha || '') ||
      p.workflow_sha !== p.sha || !/^[1-9]\d+$/.test(p.run_id || '') ||
      !(p.event_name === 'repository_dispatch' && p.actor_id === '371076044' ||
        p.event_name === 'workflow_dispatch' && p.actor_id === String(owner) ||
        p.event_name === 'workflow_run' || p.event_name === 'schedule' &&
          (environment === 'ops' || file === 'release.yml' && environment === 'internal'))) {
    throw new Refusal(403, 'Unexpected workflow identity');
  }
  return p;
}
export async function requireWorkflow(request, file, environment) {
  try {
    const { payload } = await jwtVerify(request.headers.get('authorization')?.replace(/^Bearer /, '') || '', githubKeys,
      { issuer: 'https://token.actions.githubusercontent.com', audience: origin, algorithms: ['RS256'],
        maxTokenAge: '5m', requiredClaims: ['iat', 'exp', 'jti'] });
    return workflowClaims(payload, file, environment);
  } catch { throw new Refusal(403, 'Invalid workflow identity'); }
}
