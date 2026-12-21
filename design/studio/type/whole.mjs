import { buildPalettes, stylesheet } from '../colour/palette.mjs';

// The studio keeps both treatments. The portable kit and handoff share only
// the approved Whole list themes, including their light and dark states.
export function wholeListFiles(tokens, css) {
  const { entries } = buildPalettes();
  const palette = stylesheet(entries);
  if (!css.endsWith(palette)) throw Error('Rebuild Market CSS before selecting Whole list.');
  const selected = {
    ...tokens,
    $description: 'Snacklist Market. Whole list in four personal themes, light and dark.',
    color: { whole: tokens.color.whole },
  };
  return {
    'market.tokens.json': JSON.stringify(selected, null, 2) + '\n',
    'market.css': css.slice(0, -palette.length) +
      stylesheet(entries.filter((set) => set.approach === 'whole')),
  };
}
