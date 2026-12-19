import { restrict, keys, sharedProbe } from '../lib/http.mjs';
import { enabled } from '../lib/pulls.mjs';
import { liveMode } from '../lib/publication.mjs';
import { requireProtection } from '../lib/protection.mjs';
import { github, verifyAccess } from '../lib/github.mjs';

const check = sharedProbe(async () => {
  if (!keys().push?.publicKey) throw new Error('Keys unavailable');
  await verifyAccess();
  await requireProtection(await github('inspect'));
});

export const GET = restrict(async () => {
  await check();
  return { ready: enabled(), mode: liveMode() ? 'ship' : 'gate' };
}, ['GET']);
