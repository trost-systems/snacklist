// Tie the Flutter take to a real app revision. Changing store text or artwork
// alone is safe during --compose-only. Changing a widget or fixture isn't.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { isMain } from '../../../design/studio/products/main.mjs';

const root = join(import.meta.dirname, '../../..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const inputs = ['.fvmrc', 'app/lib', 'app/assets', 'app/l10n', 'app/l10n.yaml',
  'app/pubspec.yaml', 'app/pubspec.lock', 'app/android', 'app/ios', 'app/config'];
const fixtures = ['household/market_listing_test.dart', 'household/switcher_harness.dart',
  'list/fake_repository.dart', 'list/list_preview.dart', 'design/recording_art.dart', 'design/market_fixture.dart'];

function source(commit, version) {
  assert(/^[a-f0-9]{40}$/.test(commit), 'MARKET_SOURCE must be a full Git commit');
  assert.equal(git('rev-parse', '--verify', commit + '^{commit}'), commit);
  assert(!version || /^\d+\.\d+\.\d+\+\d+$/.test(version), 'Use a release like 1.2.3+456');
  git('diff', '--quiet', commit, '--', ...inputs);
  assert.equal(git('ls-files', '--others', '--exclude-standard', '--', ...inputs), '', 'Untracked app source');
  const hash = createHash('sha256');
  for (const fixture of fixtures) hash.update(fixture).update(readFileSync(join(root, 'app/test', fixture)));
  return { commit, version, appTree: git('rev-parse', commit + ':app'), libTree: git('rev-parse', commit + ':app/lib'),
    fixtureSha256: hash.digest('hex'), method: 'Flutter widget tests with local fictional data' };
}

export function checkedSource(out) {
  const saved = JSON.parse(readFileSync(join(out, 'raw/source.json'), 'utf8'));
  const current = source(process.env.MARKET_SOURCE || saved.commit, process.env.MARKET_RELEASE || saved.version);
  assert.deepEqual(current, saved, 'App, fixture or release changed. Capture again without --compose-only.');
  return saved;
}

if (isMain(import.meta.url)) {
  const [dir] = process.argv.slice(2);
  const proof = source(process.env.MARKET_SOURCE || git('rev-parse', 'HEAD'), process.env.MARKET_RELEASE || null);
  writeFileSync(join(dir, 'source.json'), JSON.stringify(proof, null, 2) + '\n');
}
