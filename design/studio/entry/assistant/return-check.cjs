const assert = require('node:assert/strict');
const process = require('node:process');
const check = require('../journey-check.cjs');
const path = [
  ['@more', 'more'], ['access', 'apps'], ['review', 'future'], ['close', 'checked'],
  ['revoke', 'confirm'], ['cancel', 'checked'], ['revoke', 'confirm'],
  ['confirm', 'removed'], ['after', 'personalise'], ['settings', 'picker'],
  ['colour', 'colour'], ['contrast', 'contrast'], ['finish', 'result'],
  ['#next', 'more'], ['settings', 'picker'], ['back', 'personalise'],
  ['@apps', 'apps'], ['goBack', 'more'],
];

check({
  id: 'return', path, guide: import('./return-scenes.mjs'),
  movies: [['market-return.mp4', 1063]],
  keyboard: [
    ['#next', 'Enter', 'apps'], ['#next', 'Space', 'future'],
    ['[data-action=close]', 'Enter', 'checked'], ['[data-action=goBack]', 'Space', 'more'],
  ],
  async checkButton({ page, step, theme, mode }) {
    if (step === 'picker' || step === 'colour') {
      const expected = step === 'picker'
        ? 'Switch to ' + (theme === 'berry' ? 'Pickle' : 'Berry')
        : 'Use ' + (mode === 'light' ? 'Dark' : 'Light');
      assert.ok((await page.locator('#next').innerText()).includes(expected), expected);
    }
  },
}).catch(err => {
  console.error(err);
  process.exitCode = 1;
});
