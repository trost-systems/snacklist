// Reuse the app's bilingual Market still fixture. The catalog is an internal
// component example. No network, screenshots of real accounts or device needed.
// With the repo's pinned Flutter on PATH, run npx tsx scripts/demo-screen.tsx.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const captures = mkdtempSync(join(tmpdir(), 'snacklist-email-'));
const out = join(root, 'site/public/email/demo-list-de.png');
try {
  execFileSync('flutter', [
    'test', '--no-pub', '--update-goldens', 'test/list/market_site_screenshot_test.dart',
  ], {
    cwd: join(root, 'app'),
    env: { ...process.env, SCREENSHOT_DIR: captures },
    stdio: 'inherit',
  });
  copyFileSync(join(captures, 'hero-de-compact.png'), out);
  console.log(`wrote ${out}`);
} finally {
  rmSync(captures, { recursive: true, force: true });
}
