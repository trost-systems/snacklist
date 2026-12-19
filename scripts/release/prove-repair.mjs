// Called from the Flutter gate in an isolated hosted PR checkout only.
// Prove the new test actually detects a defect on the base version.
// The normal full Flutter gate then runs it again with the proposed fix.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { pathToFileURL } from 'node:url';
import process from 'node:process';
import { pathsFor } from '../../ops/release-guard/lib/repair.mjs';

export function proof(result) {
  assert(result.status === 1 && !result.error && !result.signal, 'Expected a normal test failure');
  const tests = new Set();
  const failures = new Set();
  let finished = false;
  for (const line of result.stdout.split('\n')) {
    if (!line.startsWith('{')) continue;
    const event = JSON.parse(line);
    if (event.type === 'testStart' && !event.test.name.startsWith('loading ')) tests.add(event.test.id);
    if (event.type === 'error' && tests.has(event.testID) &&
        !/timeout|compilation failed|failed to load|syntax error/i.test(event.error)) failures.add(event.testID);
    if (event.type === 'testDone' && failures.has(event.testID) &&
        ['failure', 'error'].includes(event.result) && !event.skipped && !event.hidden) finished = true;
  }
  assert(finished, 'The regression test did not demonstrate a failure on the base revision');
}
function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8' });
}
export function prove(base) {
  assert(/^[a-f0-9]{40}$/.test(base) && git('rev-parse', 'HEAD^1').trim() === base, 'Missing PR base');
  const files = git('diff', '--name-only', '--no-renames', '-z', base, 'HEAD').split('\0').filter(Boolean);
  const target = files.find(p => p.startsWith('app/lib/'))?.slice(8);
  const build = Number(/_repair_([1-9]\d*)_test\.dart$/.exec(files.find(p => p.startsWith('app/test/')) || '')?.[1]);
  const { source, test } = pathsFor(target, build);
  assert.deepEqual(files.sort(), [source, test]);
  assert.equal(git('diff', '--name-only', '--diff-filter=A', base, 'HEAD').trim(), test);
  const previous = git('show', base + ':' + source);
  const updated = readFileSync(source);
  try {
    writeFileSync(source, previous);
    const result = spawnSync('flutter', ['test', '--machine', '--no-pub', test.slice(4)], {
      cwd: 'app', encoding: 'utf8', timeout: 150000, maxBuffer: 8 * 1024 * 1024,
    });
    proof(result);
  } finally { writeFileSync(source, updated); }
  console.log('The regression test fails on the previous source. Running the complete suite on the fix.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) prove(process.env.INCIDENT_BASE);
