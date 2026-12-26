const process = require('node:process');
const check = require('../journey-check.cjs');

check({
  id: 'shortcut', guide: import('./scenes.mjs'), galleries: 2,
  movies: [['market-shortcut.mp4', 438]],
  path: [
    ['@stores', 'stores'], ['add', 'name'], ['cancel', 'stores'], ['add', 'name'],
    ['enter', 'typed'], ['close', 'stores'], ['add', 'name'], ['enter', 'typed'],
    ['pick', 'app'], ['edit', 'typed'], ['next', 'app'], ['skip', 'plain'],
    ['#next', 'app'], ['link', 'added'], ['back', 'linked'], ['#next', 'plain'],
    ['#second', 'stores'],
  ],
  keyboard: [
    ['#next', 'Enter', 'name'], ['#next', 'Space', 'typed'],
    ['#next', 'Enter', 'app'], ['#second', 'Space', 'plain'],
    ['#second', 'Enter', 'stores'],
  ],
}).catch(err => {
  console.error(err);
  process.exitCode = 1;
});
