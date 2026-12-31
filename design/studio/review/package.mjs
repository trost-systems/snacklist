// Deliberate list of handoff files. Studio logs, local test data, archived
// variations and personal review notes must never become part of this ZIP.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { publishRevision } from '../delivery.mjs';
import { editions, formats } from '../lettering/signatures.mjs';
import { out } from '../lettering/assets.mjs';
import { libraryArt } from './product-art.mjs';
import { flavours, product } from '../colour/palette.mjs';
import { wholeListFiles } from '../type/whole.mjs';

const args = process.argv.slice(2);
const versioned = args.length === 1 && args[0] === '--versioned';
assert(args.length === 0 || versioned, 'Expected --versioned or no arguments');
const stage = mkdtempSync(join(tmpdir(), 'snacklist-market-'));
const paths = [];
function take(file, destination = file, base = out) {
  assert(
    /^[a-zA-Z0-9._/-]+$/.test(destination) && !destination.startsWith('/') && !destination.includes('..'),
  );
  assert(!paths.includes(destination));
  const path = join(stage, destination);
  mkdirSync(dirname(path), { recursive: true });
  copyFileSync(new URL(file, base), path);
  paths.push(destination);
}
function collect() {
  for (const name of ['START-HERE.md', 'VOICE.md']) take(name, name, import.meta.url);
  for (const file of ['market-library.html', 'market-review.html']) take(file);
  take('../lettering/README.md', 'lettering/README.md', import.meta.url);
  take('lettering.html', 'lettering/lettering.html');
  take('colour.html', 'proofs/colour.html');
  take('last-drop.html', 'kitchen/last-drop.html');
  take('../campaign/film/README.md', 'kitchen/README.md', import.meta.url);
  for (const size of ['feed', 'vertical']) {
    for (const language of ['en', 'de']) {
      const base = 'kitchen/' + size + '-' + language;
      take(base + '.mp4');
      take(base + '-poster.png');
      const campaign = size === 'feed' ? 'feed' : 'paid';
      const cover = 'campaign-sprig/' + campaign + '-a-' + language + '.png';
      assert(readFileSync(new URL(base + '-poster.png', out)).equals(readFileSync(new URL(cover, out))));
    }
  }
  const brand = new URL('../../brand/market/', import.meta.url);
  for (const suffix of ['-4x5.mp4', '-9x16.mp4', '.mov', '.wav', '.mid']) {
    const asset = 'dewdrop/dewdrop' + suffix;
    take(asset, asset, brand);
  }
  for (const face of ['market', 'sprig']) {
    for (const format of formats) {
      for (const edition of editions) {
        if (format.startsWith('word') && edition === 'full') continue;
        const path = 'lettering/' + face + '/' + format + '-' + edition;
        take(path + '.svg');
        if (edition !== 'ink') {
          const size = format === 'stacked' ? 940 : format.endsWith('-small') ? 360 : 1280;
          take(path + '-' + size + '.png');
        }
      }
    }

    const study = face === 'sprig' ? 'campaign-sprig/' : 'campaign-review/';
    const into = 'campaign/' + face + '/';
    for (
      const file of [
        'copy.json',
        'captions.md',
        'font-notices.txt',
        'READ-ME.txt',
        'review.html',
        'dinner.svg',
        'last-drop.svg',
      ]
    ) {
      take(study + file, into + file);
    }
    const captions = readFileSync(new URL(study + 'captions.md', out), 'utf8');
    for (const locale of ['de', 'en']) {
      for (const surface of ['site', 'feed', 'x', 'paid']) {
        for (const story of ['a', 'b']) {
          const file = [surface, story, locale].join('-') + '.png';
          assert(captions.includes('## ' + file + '\n'), file);
          take(study + file, into + file);
        }
      }
    }
  }
  const symbols = {
    'apple-full': [48, 96, 256],
    'apple-small': [16, 20, 24],
    'apple-ink': [],
    'apple-reverse': [],
    maskable: [192, 512],
    tab: [16, 32, 48],
    avatar: [180, 512, 640, 1024],
  };
  for (const [kind, sizes] of Object.entries(symbols)) {
    const path = 'lettering/symbol/' + kind;
    take(path + '.svg');
    for (const size of sizes) take(path + '-' + size + '.png');
  }
  for (const file of Object.keys(libraryArt())) take('artwork/' + file);
  for (const name of ['last-drop', 'dinner']) {
    take('campaign-review/' + name + '.svg', 'artwork/scenes/' + name + '.svg');
  }
  for (const file of ['README.md', 'market.tokens.json', 'market.css', 'fonts/LICENCES.txt']) {
    take('foundations/' + file);
  }
  for (const key of ['display', 'sans']) {
    take('foundations/' + product.font.family[key].$extensions['com.snacklist'].files);
  }
  for (const table of ['contrast', 'substitutions']) {
    take('colour/' + table + '.csv', 'foundations/' + table + '.csv');
  }
  take('selection.html', 'proofs/selection.html');
  for (const name of flavours.map((key) => key.toLowerCase())) {
    for (const language of ['en', 'de']) {
      for (const mode of ['light', 'dark']) {
        for (const size of name === 'pickle' ? ['1.0', '2.0', '3.1'] : ['1.0']) {
          const file = [name, mode, language, size].join('-') + '.png';
          take('type-frames/' + file, 'proofs/type/' + file);
        }
      }
    }
  }
  for (const kind of ['focus', 'hover', 'press', 'disabled']) {
    take('selection-frames/' + kind + '.png', 'proofs/controls/' + kind + '.png');
  }
  for (const fill of ['ink', 'colour']) {
    for (const mode of ['light', 'dark']) {
      const file = 'pickle-' + mode + '-' + fill + '-en-1.png';
      take('selection-frames/' + file, 'proofs/controls/' + file);
    }
  }
  assert.equal(paths.filter((file) => file.startsWith('lettering/') && file.endsWith('.svg')).length, 33);
  assert.equal(paths.filter((file) => file.startsWith('campaign/') && file.endsWith('.png')).length, 32);
}
function selectedFiles() {
  // Both packages share the staged exports. Whitelist the agreed family,
  // colour branch, selection state and story before copying the small kit.
  const selected = paths.filter((path) =>
    /^(lettering\/(sprig|symbol)\/|artwork\/|dewdrop\/|foundations\/fonts\/|kitchen\/.*\.(mp4|png)$|proofs\/controls\/pickle-.*-colour-|campaign\/sprig\/[a-z]+-a-\w+\.png$)/.test(path)
  );
  const read = (file) => readFileSync(join(stage, file), 'utf8');
  const write = (file, content) => {
    writeFileSync(join(stage, file), content);
    selected.push(file);
  };
  write('START-HERE.md', readFileSync(new URL('SPRIG.md', import.meta.url)));
  write('index.html', readFileSync(new URL('sprig.html', out)));
  selected.push('VOICE.md', 'foundations/README.md');
  const tokens = JSON.parse(read('foundations/market.tokens.json'));
  const whole = wholeListFiles(tokens, read('foundations/market.css'));
  for (const [name, content] of Object.entries(whole)) write('foundations/' + name, content);
  const contrast = read('foundations/contrast.csv').trimEnd().split('\n')
    .filter((line, i) => i === 0 || line.startsWith('whole,'));
  assert.equal(contrast.length, 209);
  write('foundations/contrast.csv', contrast.join('\n') + '\n');
  const captions = read('campaign/sprig/captions.md').trimEnd().split(/(?=^## [a-z]+-[ab]-\w+\.png$)/m)
    .filter((block, i) => i === 0 || /^## [a-z]+-a-/.test(block));
  assert.equal(captions.length, 9);
  for (const block of captions.slice(1)) {
    assert(selected.includes('campaign/sprig/' + block.split('\n')[0].slice(3)));
  }
  write('campaign/sprig/captions.md', captions.join('').trimEnd() + '\n');
  const copy = JSON.parse(read('campaign/sprig/copy.json'));
  for (const language of Object.values(copy)) delete language.b;
  write('campaign/sprig/copy.json', JSON.stringify(copy, null, 2) + '\n');
  assert.equal(new Set(selected).size, selected.length);
  return selected;
}

function archive(file, files) {
  const options = { cwd: stage };
  if (versioned) {
    // Normalize only the staged copies. ZIP stores local time and permissions even with -X.
    options.env = { ...process.env, TZ: 'UTC' };
    const epoch = Date.UTC(2000, 0, 1) / 1000;
    for (const name of files) {
      chmodSync(join(stage, name), 0o644);
      utimesSync(join(stage, name), epoch, epoch);
    }
  }
  execFileSync('zip', ['-q', '-X', file, ...files.sort()], options);
  execFileSync('unzip', ['-tq', file], options);
  const zipped = execFileSync('unzip', ['-Z1', file], { ...options, encoding: 'utf8' }).trim().split('\n');
  assert.deepEqual(zipped, files);
  const source = join(stage, file);
  const revision = versioned ? '-' + createHash('sha256').update(readFileSync(source)).digest('hex').slice(0, 16) : '';
  const name = file.replace('.zip', revision + '.zip');
  const publish = versioned ? publishRevision : copyFileSync;
  publish(source, fileURLToPath(new URL(name, out)));
  console.log(`Verified ${zipped.length} files in ${name}.`);
}

try {
  collect();
  if (!versioned) archive('Snacklist-Market.zip', paths);
  archive('Snacklist-Sprig.zip', selectedFiles());
} finally {
  rmSync(stage, { recursive: true, force: true });
}
