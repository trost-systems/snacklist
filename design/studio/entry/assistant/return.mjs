import { journey } from '../journey.mjs';
import * as guide from './return-scenes.mjs';

journey({
  id: 'return', title: 'What did I share?', guide,
  instruction: 'Tap the guided choices. These are sample accounts in captured Flutter screens. Your settings stay unchanged.',
  columns: '1fr 1fr 1.65fr 1.25fr',
  clips: [{
    label: 'Watch both paths', cover: 'apps',
    caption: 'Real Flutter frames with pauses to read. A sample shopper disconnects Trip planner and changes their colours.',
    alt: 'Review connections, disconnect Trip planner and change this device’s colours',
    parts: [
      ['more', 49], 'open', ['apps', 97],
      'review', ['future', 163], 'close', ['apps', 46],
      'ask', ['confirm', 97], 'confirm', ['removed', 100], 'receipt',
      'back', ['more', 31], 'settings', ['picker', 73],
      'pick', ['colour', 52], 'light', ['contrast', 55],
      'done', ['result', 69],
    ],
  }],
  groups: [
    ['No apps, retry and paused access', [
      ['empty','No active connections'], ['retry','Couldn’t load the apps'], ['locked','Premium paused'],
    ]],
    ['Deutsch · Berry', [
      ['berry-apps','Verbundene Apps'], ['berry-details','App-Zugriff'], ['berry-settings','Einstellungen'],
    ]],
    ['Large text and keyboard focus', [
      ['larger-apps','160% text'], ['larger-confirm','160% confirmation'], ['keyboard','Keyboard selection'],
    ]],
    ['Keys and manual setup', [
      ['advanced','Advanced opened'], ['api','Existing API key'], ['pat','Existing MCP key'],
    ]],
  ],
});
