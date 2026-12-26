// Design tokens read at render time so no colour, space or radius is copied by hand; mail clients get
// the resolved values inline. Colour (Whole list, Pickle), space, depth and corners come from the
// Market foundations; type and the radii Market does not define from design/tokens.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

type Node = { $value?: unknown; [key: string]: unknown };
const load = (path: string): Node => JSON.parse(readFileSync(fileURLToPath(new URL(`../../design/${path}`, import.meta.url)), 'utf8'));
const base = load('tokens/snacklist.tokens.json');
const market = load('brand/market/foundations/market.tokens.json');

function token(source: Node, path: string): unknown {
  const node = path.split('.').reduce<Node>((n, k) => {
    const next = n[k] as Node | undefined;
    if (!next) throw new Error(`design token ${path} is missing`);
    return next;
  }, source);
  const value = node.$value;
  return typeof value === 'string' && /^\{.+\}$/.test(value) ? token(source, value.slice(1, -1)) : value;
}

export type Mode = 'light' | 'dark';

const hex = (path: string): string => (token(market, path) as { hex: string }).hex.toLowerCase();

function palette(mode: Mode) {
  const pickle = (role: string) => hex(`color.whole.pickle.${mode}.${role}`);
  return {
    brand: hex('brand.apple'),
    honey: pickle('action'),
    'on-honey': pickle('on-action'),
    'honey-soft': pickle('highlight'),
    accent: pickle('text'),
    surface: pickle('field'),
    'surface-raised': pickle('paper'),
    'surface-sunken': pickle('field'),
    text: pickle('text'),
    'text-muted': pickle('detail'),
    border: pickle('boundary'),
    divider: pickle('divider'),
    ink: hex('brand.ink'),
  };
}
export type ColorName = keyof ReturnType<typeof palette>;
export const color = { light: palette('light'), dark: palette('dark') };

const px = (source: Node, path: string): number => {
  const d = token(source, path) as { value: number; unit: string };
  return d.unit === 'rem' ? d.value * 16 : d.value;
};
export const space = { 1: px(market, 'space.1'), 2: px(market, 'space.2'), 3: px(market, 'space.3'), 4: px(market, 'space.4'), 5: px(market, 'space.5'), 6: px(market, 'space.6'), 7: px(market, 'space.7') };
export const radius = { md: px(base, 'shape.soft.md'), xl: px(base, 'shape.soft.xl'), full: px(base, 'radius.full') };
// Market's leaf corners as a CSS shorthand: round top left and bottom right, tight on the other two.
const leaf = (round: string, tight: string) => `${px(market, `shape.${round}`)}px ${px(market, `shape.${tight}`)}px`;
export const corners = { card: leaf('round', 'tight'), control: leaf('smallRound', 'smallTight') };
export const border = { width: px(market, 'border.width'), thin: px(market, 'border.width-thin') };
export const depth = { edge: px(market, 'depth.edge') };
export const target = px(market, 'size.target');

type TypeToken = { fontSize: { value: number; unit: string }; fontWeight: number; lineHeight: number };
function type(name: string) {
  const t = token(base, `type.${name}`) as TypeToken;
  return { size: t.fontSize.unit === 'rem' ? t.fontSize.value * 16 : t.fontSize.value, weight: t.fontWeight, line: t.lineHeight };
}
export const typography = { headline: type('headline'), title: type('title'), body: type('body'), label: type('label') };
export const weight = { bold: token(base, 'font.weight.bold') as number, heavy: token(base, 'font.weight.heavy') as number };

// Mail clients cannot load the self-hosted fonts without a remote request (docs/EMAIL.md,
// "Fonts"), so the token's first family leads a stack of fonts mail clients have installed.
const family = (path: string): string => {
  const [first] = token(base, path) as string[];
  if (first === undefined) throw new Error(`design token ${path} has no family`);
  return first;
};
const stack = (names: string[]) => names.map((n) => (/\s/.test(n) ? `"${n}"` : n)).join(', ');
export const font = {
  display: stack([family('font.family.display'), 'Trebuchet MS', 'Helvetica Neue', 'Arial', 'sans-serif']),
  body: stack([family('font.family.sans'), '-apple-system', 'Segoe UI', 'Roboto', 'Helvetica', 'Arial', 'sans-serif']),
};
