// An explicit manifest keeps trial files, other directions and local evidence
// out of a handoff, even when several studies share the same output folder.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  chmodSync, constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync,
  readFileSync, rmSync, utimesSync, writeFileSync,
} from 'node:fs';
import process from 'node:process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { out } from './lettering/assets.mjs';

// A revision may already be in use by another project. Rebuilding the
// identical ZIP is safe. A name collision must leave the first copy intact.
export function publishRevision(source, destination) {
  try {
    copyFileSync(source, destination, constants.COPYFILE_EXCL);
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error;
    if (!lstatSync(destination).isFile() ||
      !readFileSync(source).equals(readFileSync(destination))) {
      throw Error('Refusing to overwrite an existing revision at ' + destination);
    }
  }
}

export function deliver(file, entries, { reproducible = false, immutable = false } = {}) {
  assert(/^[a-zA-Z0-9][a-zA-Z0-9_-]+\.zip$/.test(file));
  const stage = mkdtempSync(join(tmpdir(), 'snacklist-study-'));
  const keys = new Set();
  try {
    for (const [name, data] of entries) {
      assert(name.split('/').every(bit => /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(bit)));
      assert(!keys.has(name) && name !== file, name);
      keys.add(name);
      const path = join(stage, name);
      mkdirSync(dirname(path), { recursive: true });
      if (data instanceof URL) copyFileSync(data, path);
      else writeFileSync(path, data);
      // ZIP stores local time and file mode even with -X. Only normalize
      // staged copies. Never touch the originals or an earlier handoff.
      if (reproducible) {
        chmodSync(path, 0o644);
        const epoch = Date.UTC(2000, 0, 1) / 1000;
        utimesSync(path, epoch, epoch);
      }
    }
    const names = Array.from(keys).sort();
    const options = { cwd:stage, encoding:'utf8', env: reproducible ? { ...process.env, TZ:'UTC' } : process.env };
    execFileSync('zip', ['-q', '-X', file, ...names], options);
    execFileSync('unzip', ['-tq', file], options);
    const list = execFileSync('unzip', ['-Z1', file], options);
    assert.deepEqual(list.trimEnd().split('\n'), names);
    mkdirSync(out, { recursive:true });
    const publish = immutable ? publishRevision : copyFileSync;
    publish(join(stage, file), new URL(file, out));
    console.log(`Verified ${names.length} files in ${file}.`);
  } finally {
    rmSync(stage, { recursive:true, force:true });
  }
}
