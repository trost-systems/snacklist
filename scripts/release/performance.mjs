import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

// The December 2026 production build transfers 2.01 MB JS or 2.25 MB
// Wasm at gzip level 9. Both browser paths have independent budgets.
export const budgets = {
  'main.dart.js': 2207000,
  'main.dart.wasm': 2447000,
  'main.dart.mjs': 16000,
  'flutter_bootstrap.js': 10000,
};
export function checkTransfer(sizes) {
  for (const [file, limit] of Object.entries(budgets)) {
    const n = sizes[file];
    if (!Number.isSafeInteger(n) || n <= 0 || n > limit) {
      throw new Error(file + ' compressed size ' + n + ' exceeds its budget or is missing (limit ' + limit + ')');
    }
  }
}
export function webBudget(out) {
  const sizes = {};
  for (const file of Object.keys(budgets)) {
    const data = readFileSync(join(out, file));
    if (!data.length) throw new Error('Empty browser entry point');
    sizes[file] = gzipSync(data, { level: 9 }).length;
    console.log(file + ' gzip bytes ' + sizes[file] + ' / ' + budgets[file]);
  }
  checkTransfer(sizes);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) webBudget(process.argv[2]);
