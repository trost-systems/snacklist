// A cached PNG alone is not proof of the products checked at capture time.
// Verify the matching Flutter sidecar before encoding any recorded shot.
import process from 'node:process';
import { isMain } from './main.mjs';
import { checkedSheet, digest } from './fingerprint.mjs';
import { readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

function checkProducts(name, products) {
  if (!products || typeof products !== 'object' || Array.isArray(products)) {
    throw Error('No matching product check for ' + name);
  }
  for (const [id, expected] of Object.entries(products)) {
    if (!expected || expected !== checkedSheet(id)) {
      throw Error(`Record ${name} again with current product art for ${id}`);
    }
  }
}

// A Linux demo is a recorded app session, not a series of hand-painted
// frames. Check the names at capture, then keep the sheet hashes on the take.
export function checkTake(take) {
  const name = take?.video + ' / ' + take?.lang;
  if (!take?.art || !Object.keys(take.art).length) {
    throw Error(`Record ${name} again with the product checks enabled`);
  }
  checkProducts(name, take.art);
}

if (isMain(import.meta.url)) {
  const files = process.argv.slice(2);
  if (!files.length) throw Error('Pass at least one take.json.');
  for (const file of files) checkTake(JSON.parse(readFileSync(file, 'utf8')));
}

export function checkedFrame(input, required = []) {
  const path = input instanceof URL ? fileURLToPath(input) : input;
  const name = basename(path);
  const bytes = readFileSync(path);
  const note = join(dirname(path), '.products', name + '.json');
  let proof;
  try {
    proof = JSON.parse(readFileSync(note, 'utf8'));
  } catch {
    throw Error('Capture ' + name + ' again with the product checks enabled');
  }
  if (proof?.frame !== digest(bytes)) throw Error('No matching product check for ' + name);
  // A transition frame may contain no products. A complete take must have some.
  checkProducts(name, proof.products);
  for (const id of required) {
    if (!Object.hasOwn(proof.products, id)) throw Error(`${name} needs a new capture with ${id}`);
  }
  return bytes;
}
