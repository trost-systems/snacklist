import { Buffer } from 'node:buffer';
import { config, signedBody, installation, Refusal } from '../lib/github.mjs';
import { react, enabled } from '../lib/pulls.mjs';
import { restrict } from '../lib/http.mjs';

export const POST = restrict(async request => {
  const bytes = Buffer.from(await request.arrayBuffer());
  if (!signedBody(bytes, request.headers.get('x-hub-signature-256'), config().webhook_secret)) {
    throw new Refusal(401, 'Invalid signature');
  }
  const event = request.headers.get('x-github-event');
  const payload = JSON.parse(bytes);
  if (event !== 'ping' && payload.installation?.id !== installation) throw new Refusal(403, 'Wrong installation');
  // Events are hints. Reread the PR, its current files and CI before acting,
  // so duplicates and redeliveries cannot restore an older decision.
  if (enabled()) await react(event, payload);
  return { received: true };
}, ['POST']);
