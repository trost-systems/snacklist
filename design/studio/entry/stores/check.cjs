const process = require('node:process');
const check = require('../journey-check.cjs');

const path = [
  ['@list', 'list'], ['order', 'order'], ['move', 'move'], ['stay', 'order'],
  ['move', 'move'], ['third', 'order'], ['move', 'move'], ['second', 'middle'],
  ['trySecond', 'alternate'], ['secondOrder', 'middle'], ['moveAgain', 'again'],
  ['last', 'order'], ['startBack', 'list'], ['order', 'order'], ['move', 'move'],
  ['first', 'changed'], ['back', 'result'], ['edit', 'edit'], ['details', 'details'],
  ['rename', 'rename'], ['cancelName', 'details'], ['rename', 'rename'],
  ['enter', 'typed'], ['cancelEdit', 'details'], ['rename', 'rename'], ['enter', 'typed'],
  ['save', 'renamed'], ['namedBack', 'named'], ['newBack', 'shop'], ['#next', 'confirm'],
  ['cancel', 'details'], ['detailsBack', 'changed'], ['details', 'details'],
  ['remove', 'confirm'], ['confirm', 'removed'], ['done', 'kept'], ['#next', 'list'],
];

check({
  id: 'stores', guide: import('./scenes.mjs'), path, galleries: 5,
  movies: [
    ['market-stores.mp4', 450], ['market-stores-drag.mp4', 158],
    ['market-stores-delete.mp4', 570],
  ],
  keyboard: [
    ['#next', 'Enter', 'order'], ['#next', 'Space', 'move'],
    ['[data-action=stay]', 'Enter', 'order'], ['#second', 'Space', 'list'],
  ],
}).catch(err => {
  console.error(err);
  process.exitCode = 1;
});
