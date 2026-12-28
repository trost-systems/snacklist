import process from 'node:process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handle, json } from './_waitlist.mjs';

const STAGES = ['waitlist', 'beta', 'launch'];
const STAGE_FILE = join(dirname(fileURLToPath(import.meta.url)), '../config/stage.ts');

// The same stage line site/agent.mjs readStage uses. Outside production, SITE_STAGE overrides it,
// as it does for a preview build. Only unsubscribe remains open after launch.
function stage(env = process.env) {
  const override = env.VERCEL_ENV === 'production' ? undefined : env.SITE_STAGE || undefined;
  if (override) {
    if (!STAGES.includes(override)) throw new Error(`SITE_STAGE=${override}: allowed are ${STAGES.join(', ')}`);
    return override;
  }
  const found = /^export const stage: Stage = '([a-z]+)';$/m.exec(readFileSync(STAGE_FILE, 'utf8'))?.[1];
  if (!STAGES.includes(found)) throw new Error(`${STAGE_FILE}: needs the line "export const stage: Stage = '<${STAGES.join('|')}>';"`);
  return found;
}

export function register(route, request) {
  if (request.method === 'POST' && stage() === 'launch') {
    const res = json(410, { error: 'closed' });
    console.log(`waitlist ${route} ${res.status}`);
    return res;
  }
  return handle(route, request, { env: process.env, fetch: globalThis.fetch, now: new Date() });
}
