import { journey } from '../journey.mjs';
import * as guide from './scenes.mjs';

// Reuse identical header, keyboard and tab strips in the small review.
// Every strip is cropped directly from the same Flutter frame.
function bandsFor(step) {
  if (['order','middle','changed','named'].includes(step)) return [154,358,719];
  if (['list','alternate','result','kept','shop'].includes(step)) return [72,520,719];
  if (['rename','typed'].includes(step)) return [528,615,719];
  if (['move','again'].includes(step)) return [153,355,520,719];
  if (['details','renamed'].includes(step)) return [72,146,719];
  return [719];
}

journey({
  id: 'stores', title: 'Toothpaste before bread', guide, bandsFor,
  instruction: 'Tap the guided choices on the phone or below. This walkthrough uses recorded Flutter screens and sample groceries.',
  columns: '1fr 1.15fr 1.15fr 1.2fr',
  clips: [{
    label: 'Tap to move a store', cover: 'order',
    caption: 'The chemist opens first today. Move the stop and check the four groceries.',
    alt: 'Chemist moves above Corner shop and Bakery. All four items are still unchecked.',
    parts: [
      ['list', 68], 'open', ['order', 80], 'move', ['move', 78],
      'first', ['changed', 54], 'back', ['result', 86],
    ],
  }, {
    label: 'Compare the drag gesture', cover: 'order', suffix: '-drag',
    caption: 'The same route in one gesture. The shopper drags number 3 to the top.',
    alt: 'The Chemist row travels above Bakery and Corner shop and gets number 1.',
    parts: [['order', 48], { motion: 'drag', count: 46 }, ['changed', 64]],
  }, {
    label: 'Delete a store, keep the groceries', cover: 'details', suffix: '-delete',
    caption: 'Corner shop has closed. What happens to the oil and tomatoes?',
    alt: 'Delete Corner shop, then find the oil and tomatoes under No store.',
    parts: [
      ['result', 64], 'edit', ['changed', 56], 'details', ['details', 66],
      'remove', ['confirm', 132], 'confirm', ['removed', 55], 'done', ['kept', 92],
    ],
  }],
  groups: [
    ['Starting with one store', [
      ['empty','No stores yet'], ['add','First store'], ['solo','Choose a store from an item'],
    ]],
    ['When something changes', [
      ['stale','A co-shopper moved a store'], ['offline','No connection'], ['duplicate','Name already in use'],
    ]],
    ['A store added by your assistant', [
      ['chain-shopping','Shop without a setup question'], ['chain-match','Confirm the name in Stores'],
      ['chain-result','Open the app from the list'],
    ]],
    ['Store apps', [
      ['chains','Choose a chain'], ['app','Choose between two apps'], ['choice','Changed selection'],
    ]],
    ['Deutsch · Berry', [
      ['berry-dark-de-order','Reihenfolge'], ['berry-dark-de-move','Drogerie verschieben'],
      ['berry-dark-de-kept','Die Artikel bleiben'],
    ]],
  ],
});
