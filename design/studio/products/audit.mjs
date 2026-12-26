// Run from the repository root or the studio. This uses the checked-in
// vocabulary. It doesn't inspect shopping lists, analytics or user photos.
import process from 'node:process';
import { isMain } from './main.mjs';
import { aliases, catalogue, lists, lookup, probes, samples } from './catalogue.mjs';

export function coverage(rows) {
  const unknown = rows.filter(([word]) => !lookup(word));
  const distinct = new Set(rows.map(([word]) => lookup(word)?.id).filter(Boolean));
  const found = rows.length - unknown.length;
  return { found, total: rows.length, unknown, distinct: distinct.size };
}

export function printCoverage(name, rows, list = false) {
  const { found, total, unknown, distinct } = coverage(rows);
  console.log(
    `${name.padEnd(30)} ${found}/${total} (${(100 * found / total).toFixed(2)}%) • ${distinct} drawings`,
  );
  if (list && unknown.length) console.log(unknown.map(([word]) => word).join('|'));
}
if (isMain(import.meta.url)) {
  console.log(catalogue.length, 'product drawings •', aliases.length, 'spellings');
  const args = process.argv.slice(2);
  if (!args.length || args.includes('--samples')) {
    for (const [name, rows] of Object.entries(samples)) {
      printCoverage(name, rows, args.includes('--samples'));
    }
    // Report all the original rows, including the negative controls.
    // The test also checks the exact misses, so a false positive fails.
    printCoverage('Additional shopping examples', lists, args.includes('--samples'));
    printCoverage('Compound names and near misses', probes, args.includes('--samples'));
  }
  const main = [...samples['Catalog DE'], ...samples['Catalog EN']];
  for (const group of new Set(main.map(([, g]) => g))) {
    if (args.length && !args.includes(group)) continue;
    printCoverage(group, main.filter(([, g]) => group === g), args.length > 0);
  }
}
