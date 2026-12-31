// npm run motion stages the reviewed bytes. No local renders or cache needed.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dewdrop } from './dewdrop.mjs';

execFileSync('python3', [fileURLToPath(new URL('../../design/brand/market/check.py', import.meta.url))], {
  stdio: 'inherit',
});
const out = 'out/dewdrop';
mkdirSync(out, { recursive: true });
for (const suffix of ['-4x5.mp4', '-9x16.mp4', '.mov', '.wav', '.mid']) {
  const file = dewdrop(suffix);
  copyFileSync(file, join(out, basename(file)));
}
console.log('Dewdrop ready in ' + out);
