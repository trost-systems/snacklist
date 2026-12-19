import process from 'node:process';
// Run once on the owner's Mac. GitHub only offers app registration in the
// signed-in browser. The short-lived callback is bound to the loopback interface.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const project = new URL('../../ops/release-guard/', import.meta.url);
const linked = JSON.parse(readFileSync(new URL('.vercel/project.json', project)));
if (linked.projectId !== 'prj_gHXc6MFAn3zUkXiyGJFj5Hrg4YiG' ||
    linked.orgId !== 'team_IudIeLeFCx8U5zncDHnUOczr') throw new Error('Wrong Vercel project');
const origin = 'https://snacklist-release-guard.vercel.app';
const session = randomBytes(32).toString('hex');
const state = randomBytes(32).toString('hex');
const plain = (res, status, message) => {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(message);
};
let processing = false;
const server = createServer(async (req, res) => {
  const host = '127.0.0.1:' + server.address().port;
  const local = 'http://' + host;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'none'; form-action https://github.com; frame-ancestors 'none'; base-uri 'none'");
  if (req.method !== 'GET' || req.headers.host !== host || processing) return plain(res, 403, 'Denied');
  const url = new URL(req.url, local);
  if (url.pathname === '/') {
    const manifest = {
      name: 'Snacklist Release Guard', url: origin,
      description: 'Owner-controlled approvals and publication for Snacklist.',
      'hook_attributes': { url: origin + '/api/webhook', active: true },
      'redirect_url': local + '/created', 'callback_urls': [origin + '/api/callback'],
      public: false, 'default_events': ['pull_request', 'workflow_run'],
      'default_permissions': { actions: 'read', checks: 'write', contents: 'write', 'pull_requests': 'write' },
    };
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Set-Cookie': 'register=' + session + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=1800',
    });
    res.end('<!doctype html><meta charset="utf-8"><title>Release Guard</title>' +
      '<h1>Register Snacklist Release Guard</h1><p>Create a private app in trost-systems. ' +
      'This Mac will send its credentials directly to the production Release Guard project on Vercel.</p>' +
      '<form method="post" action="https://github.com/organizations/trost-systems/settings/apps/new?state=' + state +
      '"><input type="hidden" name="manifest" value="' + JSON.stringify(manifest).replaceAll('"', '&quot;') +
      '"><button>Continue to GitHub</button></form>');
    return;
  }
  if (url.pathname !== '/created' || url.searchParams.get('state') !== state ||
      !req.headers.cookie?.split('; ').includes('register=' + session) ||
      !/^[a-zA-Z0-9_-]{10,256}$/.test(url.searchParams.get('code') || '')) return plain(res, 403, 'Denied');
  processing = true;
  try {
    const response = await fetch('https://api.github.com/app-manifests/' +
      encodeURIComponent(url.searchParams.get('code')) + '/conversions', {
      method: 'POST', headers: { Accept: 'application/vnd.github+json' }, redirect: 'error',
    });
    if (response.status !== 201) throw new Error('Registration failed');
    const { id, pem, owner, client_id, client_secret, webhook_secret, slug } = await response.json();
    if (owner?.id !== 267752722 || !id || !pem || !client_id || !client_secret || !webhook_secret ||
        !/^[a-z0-9-]+$/.test(slug)) throw new Error('Unexpected GitHub App');
    // No disk file, CLI argument, stdout or browser response contains a credential.
    const add = spawnSync('vercel', ['env', 'add', 'GUARD_GITHUB', 'production', '--sensitive',
      '--scope', 'peter-trost', '--yes'], {
      cwd: project, timeout: 90000, input: JSON.stringify({ id, pem, client_id, client_secret, webhook_secret }),
    });
    if (add.status !== 0) throw new Error('Vercel refused registration');
    console.log('Registered GitHub App', slug, id, 'with credentials in Vercel.');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<h1>Registered</h1><p>Choose trost-systems, then Only select repositories. Select both ' +
      '<strong>snacklist</strong> and <strong>snacklist-release-state</strong>.</p>' +
      '<a href="https://github.com/apps/' + slug + '/installations/new">Install the private GitHub App</a>');
  } catch {
    console.error('Registration did not complete. Check the app and Vercel settings before retrying.');
    plain(res, 502, 'Registration did not complete. Please leave the app uninstalled.');
    process.exitCode = 1;
  } finally { server.close(); }
});
server.listen(0, '127.0.0.1', () => console.log('Open http://127.0.0.1:' + server.address().port + '/'));
setTimeout(() => server.close(), 4 * 60 * 60 * 1000).unref();
