// Market colours. The released theme stays independent of the opt-in preview.
import { ink, marks, read, themes } from '../identity/marks.mjs';

export const roles = JSON.parse(read('../controls/roles.json'));
export const product = JSON.parse(read('../../tokens/snacklist.tokens.json'));
export const flavours = ['Pickle', 'Berry', 'Lemon', 'Tomato'];
export const approaches = { sign: 'Sign only', whole: 'Whole list' };
export const modes = ['light', 'dark'];

function rgb(hex) {
  if (!/^#[a-f\d]{6}$/i.test(hex)) throw Error('Expected opaque sRGB, received ' + hex);
  return hex.slice(1).match(/../g).map((part) => Number.parseInt(part, 16));
}

function mix(base, other, amount) {
  const end = rgb(other);
  return '#' +
    rgb(base).map((v, i) => Math.round(v + amount * (end[i] - v)).toString(16).padStart(2, '0')).join('');
}

function luminance(hex) {
  const [r, g, b] = rgb(hex).map((n) => n / 255).map((v) =>
    v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
  );
  return .2126 * r + .7152 * g + .0722 * b;
}

export function contrast(a, b) {
  const first = luminance(a);
  const second = luminance(b);
  return (.05 + Math.max(first, second)) / (.05 + Math.min(first, second));
}

const cream = themes.Tomato.light.paper;
const yellow = marks.apple.motion.yellow;
const fixed = {
  light: { ...themes.Tomato.light, tint: mix(cream, yellow, .36) },
  dark: { ...themes.Tomato.dark, ink: cream, paper: ink, tint: mix(ink, yellow, .12) },
};

// Use one vocabulary in all sixteen combinations. A keeps neutral paper and a
// yellow accent below the sign. B carries the shopper's theme into the list.
export function resolve(approach, theme, mode) {
  if (!Object.hasOwn(approaches, approach) || !flavours.includes(theme) || !modes.includes(mode)) {
    throw Error(`Unknown Market colour combination ${approach} / ${theme} / ${mode}`);
  }
  const variant = themes[theme];
  const sign = approach === 'sign';
  const base = sign ? fixed[mode] : variant[mode];
  const accent = sign ? yellow : variant.cover;
  const bright = roles.onBright;
  const state = product.color[mode];
  // The existing success green needs more contrast on the pink and blue tints.
  // Change the shared role once so every theme uses the same positive signal.
  const positive = mix(state.success.$value.hex, mode === 'light' ? ink : cream, .14);
  return {
    cover: variant.cover,
    'on-cover': bright,
    paper: base.paper,
    text: base.ink,
    detail: base.muted,
    divider: base.rule,
    highlight: base.tint,
    field: mix(base.paper, base.ink, .03),
    boundary: base.muted,
    selection: accent,
    'on-selection': bright,
    action: sign ? yellow : variant.action,
    'on-action': bright,
    notice: base.ink,
    'on-notice': base.paper,
    success: positive,
    pending: state.warning.$value.hex,
    error: roles[mode].danger,
    focus: roles[mode].focus,
    'focus-on-cover': bright,
  };
}

// A pair is tested wherever those colours can touch. Keep support text on its
// specified surface. The label inside a bright area always uses on-bright ink.
// Component roles derived from the published foundation colours. On dark
// paper the light reading ink disappears against both bright button faces.
// Keep the primary edge distinct from the face (including hover) and paper.
export function controlPalette(theme, mode) {
  const c = resolve('whole', theme, mode);
  return {
    ...c,
    'action-edge': mode === 'dark' ? mix(c.paper, c.action, .42) : c.text,
    'selection-edge': mode === 'dark' ? c['on-selection'] : c.text,
  };
}

const pairs = [
  ['on-cover', 'cover', 4.5],
  ['on-selection', 'selection', 4.5],
  ['on-action', 'action', 4.5],
  ['on-notice', 'notice', 4.5],
  ['focus-on-cover', 'cover', 3],
];
for (const area of ['paper', 'highlight', 'field']) {
  for (const role of ['text', 'detail', 'success', 'pending', 'error']) {
    pairs.push([role, area, 4.5]);
  }
  for (const role of ['boundary', 'focus']) pairs.push([role, area, 3]);
}

// Compare against a plausible reuse of a token on another background. This
// is a risk check, not a claim that the app currently pairs all these colours.
function substitutions(palette, mode) {
  const soft = mix(palette.paper, palette.text, .24);
  return [
    ['24% edge against field', soft, 'field', 'boundary', 3],
    ['Paper focus against sign', palette.focus, 'cover', 'focus-on-cover', 3],
    [
      'Default success against highlight',
      product.color[mode].success.$value.hex,
      'highlight',
      'success',
      4.5,
    ],
    ['Row text against selection', palette.text, 'selection', 'on-selection', 4.5],
  ];
}

export function buildPalettes() {
  const entries = [];
  const checks = [];
  const risks = [];
  for (const approach of Object.keys(approaches)) {
    for (const theme of flavours) {
      for (const mode of modes) {
        const palette = resolve(approach, theme, mode);
        entries.push({ approach, theme, mode, palette });
        for (const [front, back, min] of pairs) {
          const value = contrast(palette[front], palette[back]);
          const row = { approach, theme, mode, front, back, min, value };
          if (value < min) throw Error('Check this role pairing ' + JSON.stringify(row));
          checks.push(row);
        }
        // Only B follows the original theme, including the typed row's tint.
        if (approach === 'sign') continue;
        for (const [scenario, before, back, role, min] of substitutions(palette, mode)) {
          const previous = contrast(before, palette[back]);
          const value = contrast(palette[role], palette[back]);
          risks.push({ theme, mode, scenario, before, previous, back, role, min, value });
        }
      }
    }
  }
  return { entries, checks, risks };
}

const uses = {
  cover: 'The bright shop sign stays bright in dark mode.',
  'on-cover': 'Name, list title and chevron on the sign.',
  paper: 'Main reading surface behind list rows.',
  text: 'Item names and high contrast outlines on paper, fields or highlights.',
  detail: 'Hints, quantities and supporting text on paper, fields or highlights.',
  divider: 'Decorative separators only. Use boundary to define an interactive edge.',
  highlight: 'Local row emphasis. Include a text label for the state.',
  field: 'Input surface. Pair with boundary, text and detail.',
  boundary: 'Required control outline on paper, fields or highlights.',
  selection: 'Count badges and selected controls. Preserve the outline and a visible state indicator.',
  'on-selection': 'Number, check or selection glyph on a bright fill.',
  action: 'Primary button face. Retain the contour and edge.',
  'on-action': 'Text and glyphs on the primary button face.',
  notice: 'Contrasting notice after a tick. Reserve space for Undo.',
  'on-notice': 'Notice text and underlined recovery action.',
  success: 'Confirmed change. An added item stays unchecked.',
  pending: 'Offline or waiting for sync. Say where the change is saved.',
  error: 'Describe a failed save and name the recovery action.',
  focus: '3 px indicator on paper, fields or highlights. Allow a 2 px gap from the control.',
  'focus-on-cover': 'Keyboard focus directly on the bright sign in either mode.',
};

export function portable(entries) {
  const color = {};
  for (const { approach, theme, mode, palette } of entries) {
    const group = color[approach] ??= {};
    const swatches = group[theme.toLowerCase()] ??= {};
    const colors = swatches[mode] = { $type: 'color' };
    for (const [role, hex] of Object.entries(palette)) {
      const components = rgb(hex).map((n) => Number((n / 255).toFixed(6)));
      colors[role] = { $value: { colorSpace: 'srgb', components, hex }, $description: uses[role] };
    }
  }
  return {
    $description: 'Snacklist Market colour study. Draft for review.',
    $extensions: { 'com.snacklist': { contrastPairs: pairs } },
    color,
  };
}

export function stylesheet(entries) {
  return entries.map(({ approach, theme, mode, palette }) => {
    const selector = `[data-market="${approach}"][data-theme="${theme.toLowerCase()}"][data-mode="${mode}"]`;
    const values = Object.entries(palette).map(([role, hex]) => `  --market-${role}: ${hex};`);
    return selector + ' {\n' + values.join('\n') + '\n}\n';
  }).join('\n');
}
