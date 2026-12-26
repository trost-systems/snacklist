const process = require('node:process');
// Run after art.js in the compiler. Flatten color references for standalone SVGs.
const assets = {};
const standalone = (svg) =>
  svg
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
    .replace('aria-hidden="true" ', '')
    .replaceAll('class="shine"', 'stroke="#fff8df" stroke-width="4.7"');
for (const [name, palette] of Object.entries(themes)) {
  for (const portrait of [true, false]) {
    const svg = standalone(character(name, portrait))
      .replaceAll('var(--bag)', palette.action)
      .replaceAll('var(--kicks)', palette.kicks);
    assets['characters/' + name.toLowerCase() + (portrait ? '-face' : '') + '.svg'] = svg;
  }
}
for (const key of Object.keys(goods)) assets['groceries/' + key + '.svg'] = standalone(printItem(key));
process.stdout.write(JSON.stringify(assets));
