import { journey } from '../journey.mjs';
import * as guide from './scenes.mjs';

journey({
  id: 'shortcut', title: 'The checkout shortcut', guide,
  instruction: 'Tap the guide or the recorded Flutter controls. Compare the lists with and without a shortcut.',
  columns: '1fr 1fr 1fr 1fr',
  bandsFor: step => ['name', 'typed', 'app'].includes(step) ? [266, 719] : [719],
  clips: [{
    label: 'Add a store with an app shortcut', cover: 'app',
    caption: 'Lidl becomes the third stop. With salt on the list for Lidl, you can open the store app right from the list.',
    alt: 'Stores. Add Lidl, choose Lidl Plus and find the arrow to open the store app on the list.',
    parts: [
      ['stores', 44], 'add', ['name', 18], { motion: 'type', count: 30 }, ['typed', 46],
      'choose', ['app', 88], 'connect', ['added', 44], 'back', ['linked', 84],
    ],
  }],
  groups: [
    ['Adding several stores or using a nickname', [
      ['group','Choose one shortcut for two stores'],
      ['optional','Keep a nickname'],
      ['optional-picked','Confirm the app'],
    ]],
    ['Deutsch · Berry', [
      ['suggest','Vorschlag für REWE'],
      ['exact','Lidl Plus zuordnen'],
      ['exact-two','ALDI Nord oder ALDI SÜD?'],
    ]],
  ],
});
