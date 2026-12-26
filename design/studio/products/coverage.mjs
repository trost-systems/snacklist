// Optional, offline measurement against a separate basket of common products.
// The input has no headers. Use store type, common name, optional frequency.
// Print anonymous counts and source row numbers. Don't echo the shopping list.
import process from 'node:process';
import { readFileSync } from 'node:fs';
import { fold, lookup } from './catalogue.mjs';
import { isMain } from './main.mjs';

export function baskets(tsv, { rejected = [] } = {}) {
  // A reviewer can flag wrong pictures by line number. Keep the name in
  // the denominator and count repeated occurrences in that store as misses.
  const wrong = new Set(rejected);
  const groups = new Map();
  const total = new Map();
  const add = (bucket, name, count, line, accepted) => {
    const key = fold(name);
    const old = bucket.get(key);
    bucket.set(key, {
      matched: accepted && (old?.matched ?? Boolean(lookup(name, { allowDetails: false }))),
      line: old?.line ?? line,
      count: (old?.count ?? 0) + count,
    });
  };
  let volume = 0;
  for (const [i, row] of tsv.split(/\r?\n/).entries()) {
    if (!row.trim() || row.trimStart().startsWith('#')) continue;
    const [group, word, number = '1', rest] = row.split('\t').map((s) => s.trim());
    const count = Number(number);
    if (
      !group || !word || rest !== undefined || !/^[1-9]\d*$/.test(number) ||
      !Number.isSafeInteger(volume + count)
    ) {
      throw Error(
        'Expected store type, item and optional positive count separated by tabs on row ' + (i + 1),
      );
    }
    volume += count;
    const key = group.toLowerCase();
    if (!groups.has(key)) groups.set(key, new Map());
    const accepted = !wrong.delete(i + 1);
    add(groups.get(key), word, count, i + 1, accepted);
    add(total, word, count, i + 1, accepted);
  }
  if (wrong.size) throw Error('Rejected rows must refer to products in this sample.');
  if (!total.size) throw Error('Provide at least one product.');
  const summary = (bucket) => {
    const missed = [];
    let uses = 0, unmatched = 0;
    for (const entry of bucket.values()) {
      uses += entry.count;
      if (!entry.matched) {
        missed.push(entry);
        unmatched += entry.count;
      }
    }
    missed.sort((a, b) => b.count - a.count || a.line - b.line);
    return {
      names: bucket.size,
      hits: bucket.size - missed.length,
      uses,
      covered: uses - unmatched,
      // Compare integer counts, even at the rounding boundary.
      target: missed.length <= Math.floor(bucket.size / 1000),
      frequent: unmatched <= Math.floor(uses / 1000),
      gaps: missed.map((entry) => entry.line),
    };
  };
  return { all: summary(total), stores: [...groups.values()].map(summary) };
}

// The stated target is about common products. A frequent purchase
// cannot mask missing products in a smaller shop. Report usage separately.
export function meetsTarget({ all, stores }) {
  return all.target && stores.every((group) => group.target);
}

export function printBaskets(report) {
  const show = (name, b) => {
    const ratio = (hits, n, met) =>
      hits + '/' + n + ' (' + (hits * 100 / n).toFixed(3) + '%, ' +
      (met ? 'at least' : 'below') + ' 99.9%)';
    console.log(
      name + ' • distinct names ' + ratio(b.hits, b.names, b.target) +
        ' • uses ' + ratio(b.covered, b.uses, b.frequent),
    );
    if (b.gaps.length) {
      console.log(
        '  First rows of missing or rejected names, highest frequency first • ' + b.gaps.join(', '),
      );
    }
  };
  show('Overall', report.all);
  report.stores.forEach((store, i) => show('Store type ' + (i + 1), store));
}

if (isMain(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const help = args.length === 1 && args[0] === '--help';
    const enforce = args.includes('--require-target');
    const invalid = args.find((arg) => arg.startsWith('--reject='));
    const files = args.filter((arg) => arg !== '--require-target' && arg !== invalid);
    if (help || files.length !== 1 || files[0].startsWith('-')) {
      console.log(
        'node design/studio/products/coverage.mjs [--require-target] [--reject=2,9] <basket.tsv>',
      );
      console.log(
        'One product per line. Store type, product name and optional count, separated by tabs.',
      );
      console.log(
        'Reject wrong pictures by row number. Check 99.9% of distinct names in each store and overall.',
      );
      if (!help) process.exitCode = 1;
    } else {
      const bad = invalid?.slice('--reject='.length).split(',') ?? [];
      if (bad.some((token) => !/^[1-9]\d*$/.test(token))) {
        throw Error('Pass rejected rows as --reject=2,9');
      }
      const report = baskets(readFileSync(files[0], 'utf8'), { rejected: bad.map(Number) });
      printBaskets(report);
      if (enforce && !meetsTarget(report)) process.exitCode = 2;
    }
  } catch (error) {
    console.error(error.code ? 'Cannot read the sample file.' : error.message);
    process.exitCode = 1;
  }
}
