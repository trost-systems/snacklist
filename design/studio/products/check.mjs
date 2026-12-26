// Check a shot list locally. Only an explicit --out writes anything.
// node design/studio/products/check.mjs --scene squeeze --out /tmp/scene-art
// node design/studio/products/check.mjs '2 x milk' Bananas 'Olive oil'
import process from 'node:process';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isMain } from './main.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { catalogue, requireArtwork } from './catalogue.mjs';
import { checkedSheet } from './fingerprint.mjs';
import { labels } from './shelf.mjs';
import { sceneProducts } from './scenes.mjs';

export function preflight(words) {
  const ids = requireArtwork(words, 'Shot list');
  return catalogue.filter((p) => ids.has(p.id)).map((p) => {
    const [en, de] = labels(p);
    return { id: p.id, svg: p.svg, en, de, pixels: checkedSheet(p.id) };
  });
}

// fg resolves fixture defaults and expands repeated trips. Treat a changed
// plan shape as a failed preflight rather than silently skipping those rows.
export function fixtureNames(doc) {
  function rows(array) {
    if (!Array.isArray(array)) throw Error('Expected a complete fg scenario plan.');
    return array;
  }
  if (doc?.ok !== true) throw Error('Cannot read this fg scenario.');
  const result = [];
  for (const list of rows(doc.plan?.households)) {
    for (const source of [list, ...rows(list?.trips)]) {
      for (const item of rows(source?.items)) {
        if (typeof item?.name !== 'string' || !item.name.trim()) {
          throw Error('Expected a fixture product name.');
        }
        result.push(item.name);
      }
    }
  }
  return result;
}

export function readScenario(name) {
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(name)) throw Error('Expected a fixture name.');
  const fg = process.env.FG || fileURLToPath(new URL('../../../scripts/fg', import.meta.url));
  const result = execFileSync(fg, ['scenario', 'show', name], { encoding: 'utf8' });
  return fixtureNames(JSON.parse(result));
}

function main() {
  const { values, positionals } = parseArgs({
    options: {
      scene: { type: 'string', multiple: true },
      scenario: { type: 'string', multiple: true },
      file: { type: 'string' },
      out: { type: 'string' },
      receipt: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
    allowPositionals: true,
  });
  if (values.help) {
    console.log(
      "node design/studio/products/check.mjs [--scene <name>] [--scenario <fixture>] [--file <lines.txt>] [--out <new-directory>] 'Olive oil' Salt",
    );
    console.log('Pass --receipt to emit machine-readable image references for a video take.');
    console.log(
      'Use a name per argument or line. Include all incidental items and suggestions. Keep notes separate.',
    );
    return;
  }
  const names = new Set(positionals);
  for (const scene of values.scene ?? []) {
    for (const name of sceneProducts(scene).keys()) names.add(name);
  }
  for (const scenario of values.scenario ?? []) {
    for (const name of readScenario(scenario)) names.add(name);
  }
  if (values.file) {
    for (const line of readFileSync(values.file, 'utf8').split(/\r?\n/)) {
      if (line.trim()) names.add(line.trim());
    }
  }
  const products = preflight(names);
  if (values.out !== undefined) {
    const base = values.out;
    if (!base || existsSync(base)) throw Error('Choose a new directory for the shot artwork.');
    mkdirSync(base);
    for (const { id, svg } of products) {
      writeFileSync(join(base, id + '.svg'), svg + '\n', { flag: 'wx' });
    }
    const manifest = products.map(({ id, en, de, pixels }) => ({
      file: id + '.svg',
      en,
      de,
      sheet: pixels,
    }));
    writeFileSync(join(base, 'items.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
  }
  if (values.receipt) {
    console.log(JSON.stringify(Object.fromEntries(products.map((p) => [p.id, p.pixels]))));
    return;
  }
  for (const { id, en, de } of products) console.log([id + '.svg', en ?? de, de].join('\t'));
  console.log(names.size, 'names checked.', products.length, 'illustrations.');
}

if (isMain(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
