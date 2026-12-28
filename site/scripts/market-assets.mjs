import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import process from 'node:process';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const kit = 'design/brand/market';
const destination = 'site/public';

// Names here are the public contract. Each mark is copied byte for byte.
export const assets = {
  'lettering/sprig/horizontal-full.svg': 'market/sprig.svg',
  'lettering/sprig/horizontal-reverse.svg': 'market/sprig-reverse.svg',
  'lettering/sprig/horizontal-small-full.svg': 'market/sprig-small.svg',
  'lettering/sprig/horizontal-small-reverse.svg': 'market/sprig-small-reverse.svg',
  'lettering/symbol/apple-full.svg': 'market/apple-full.svg',
  'lettering/symbol/tab.svg': 'favicon.svg',
  'lettering/symbol/tab-48.png': 'favicon.png',
  'lettering/symbol/avatar-180.png': 'apple-touch-icon.png',
  'artwork/characters/berry.svg': 'market/berry.svg',
  'artwork/characters/pickle.svg': 'market/pickle.svg',
  'artwork/characters/lemon.svg': 'market/lemon.svg',
};

// The browser help page is a separate deployment. Keep its assets local to
// that project so the same-origin CSP also works without the marketing site.
export const mcpAssets = {
  [`${kit}/lettering/symbol/apple-full.svg`]: 'logo.svg',
  [`${kit}/lettering/sprig/horizontal-small-full.svg`]: 'market/sprig-small.svg',
  [`${kit}/lettering/sprig/horizontal-small-reverse.svg`]: 'market/sprig-small-reverse.svg',
  [`${kit}/components/oat-milk.svg`]: 'market/oat-milk.svg',
  'site/public/kitchen/banana.svg': 'market/banana.svg',
  'site/public/kitchen/paste.svg': 'market/paste.svg',
};

// Reviewed previews are checked in as release inputs; the digest also pins their filename.
export const previews = {
  'preview-de-cf1734e9a3c7.png': 'cf1734e9a3c774a1cabe225e9028d3739203f5fb723c98a5baa9358e0fe1b628',
  'preview-en-83bd80e82a43.png': '83bd80e82a43123e0906e847784e356a8616341850b4a48bb7f0968e3c62c3cb',
};

export function siteCss(source) {
  // The site already declares these local font faces in styles.css.
  let css = source.replace(/^@font-face\s*\{[^}]*\}\s*/gm, '');
  const dark = [];
  css = css.replace(
    /(\[data-market="whole"\]\[data-theme="([^"]+)"\]\[data-mode="(light|dark)"\])\s*\{([^}]*)\}/g,
    (block, selector, theme, mode, body) => {
      const automatic = `[data-market="whole"][data-theme="${theme}"]:not([data-mode])`;
      if (mode === 'dark') dark.push(`  ${automatic} {${body}}`);
      return mode === 'light' ? `${selector},\n${automatic} {${body}}` : block;
    },
  );
  if (dark.length !== 4) throw new Error('Expected four Market dark palettes');
  return `/* Generated from design/brand/market/foundations/market.css. */\n${css}\n@media (prefers-color-scheme: dark) {\n${dark.join('\n')}\n}\n`;
}

export async function syncMarketAssets({ root = repoRoot, check = false } = {}) {
  const outputs = [];
  for (const [source, target] of Object.entries(assets)) {
    outputs.push([`${destination}/${target}`, await readFile(resolve(root, kit, source))]);
  }
  for (const [source, target] of Object.entries(mcpAssets)) {
    outputs.push([`mcp-proxy/public/static/${target}`, await readFile(resolve(root, source))]);
  }
  const palette = Buffer.from(siteCss(await readFile(resolve(root, kit, 'foundations/market.css'), 'utf8')));
  outputs.push(['site/public/market.css', palette], ['mcp-proxy/public/static/market.css', palette]);
  // A low-priority layer lets the surrounding site keep its established nav,
  // media and form styles. Market still owns the controls used by the demo.
  const controls = await readFile(resolve(root, kit, 'components/controls.css'), 'utf8');
  outputs.push([
    `${destination}/market-controls.css`,
    Buffer.from(
      `/* Generated from design/brand/market/components/controls.css. */\n@layer market-controls {\n${controls}\n}\n`,
    ),
  ]);
  // Composite the existing portrait under the chef's hat. Lift the eyes slightly
  // so the enlarged outline clears the corner of the smile in the kitchen scene.
  const scene = await readFile(resolve(root, 'site/art/dinner.svg'), 'utf8');
  const face = (await readFile(resolve(root, kit, 'artwork/characters/pickle-face.svg'), 'utf8'))
    .replace(/<svg [^>]+>/, '<g>')
    .replace('</svg>', '</g>')
    .replace('cx="76" cy="56"', 'cx="79" cy="54"')
    .replace('cx="97" cy="56"', 'cx="97" cy="54"');
  if (!scene.includes('<!--PICKLE-->') || !face.includes('cx="79" cy="54"') || !face.includes('cx="97" cy="54"')) {
    throw new Error('Review the updated Pickle portrait in the dinner scene.');
  }
  outputs.push([
    `${destination}/market/dinner.svg`,
    Buffer.from(scene.replace('<!--PICKLE-->', () => face.trim())),
  ]);
  const stale = [];
  for (const [target, data] of outputs) {
    const path = resolve(root, target);
    if (check) {
      const existing = await readFile(path).catch((error) => {
        if (error.code === 'ENOENT') return null;
        throw error;
      });
      if (!existing || !existing.equals(data)) stale.push(target);
    } else {
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, data);
    }
  }
  for (const [name, digest] of Object.entries(previews)) {
    const path = `${destination}/market/${name}`;
    const data = await readFile(resolve(root, path)).catch((error) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    });
    if (!data || createHash('sha256').update(data).digest('hex') !== digest) stale.push(path);
  }
  if (stale.length) throw new Error(`Missing or stale Market assets: ${stale.join(', ')}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  if (process.argv.slice(2).some((arg) => arg !== '--check'))
    throw new Error('Usage: market-assets.mjs [--check]');
  await syncMarketAssets({ check: process.argv.includes('--check') });
}
