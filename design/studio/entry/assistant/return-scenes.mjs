// The swatches choose the starting point. On the second path Flutter
// changes the device preference, so the final colour can differ.
export const chapters = {
  more: 'More', apps: 'Apps', confirm: 'Disconnect', picker: 'Settings',
};
export const viewers = [{ theme: 'pickle', mode: 'light', heading: 'Starting theme' }];
export const start = 'more';
const remove = ['Disconnect Trip planner', 'confirm', 'revoke'];
const settings = ['Personalise this device', 'picker', 'settings'];
const more = ['Back to More', 'more', 'goBack'];
const restart = ['Restart with both apps', 'more'];

export const scenes = {
  more: {
    title: 'What did I share?',
    note: 'You used an assistant for a trip. A friend has just invited you to a shopping list. Can the assistant see that list too?',
    alt: 'More menu with Integrations & Access and Settings.',
    next: ['Check connected apps', 'apps', 'access'], other: settings,
  },
  apps: {
    title: 'Two different answers.',
    note: 'Kitchen assistant can make private lists and use the two named here. Trip planner gets every list you join, including the new one.',
    alt: 'Kitchen assistant has Groceries and Friday pizza. Trip planner has all current and future lists.',
    next: ['Review Trip planner', 'future', 'review'], other: remove, more: [more],
  },
  future: {
    chapter: 'apps',
    title: 'Shared lists count too.',
    note: 'Future access includes new shared lists. You can also see every list the assistant can use today. The rest of the sheet tells you what the app can do and where you signed in.',
    alt: 'Trip planner can use Groceries, Friday pizza, Cabin trip and any lists joined later.',
    next: ['Close permissions', 'checked', 'close'],
  },
  checked: {
    chapter: 'apps', frame: 'apps',
    title: 'Change your mind?',
    note: 'Disconnect, then connect again to choose fewer lists. The small broken link opens a confirmation for just that app.',
    alt: 'Trip planner with a separate disconnect control.',
    next: remove, other: more,
    more: [['Review Trip planner', 'future', 'review']],
  },
  confirm: {
    title: 'Keep the groceries.',
    note: 'Only Trip planner loses access. Your lists and their contents stay in Snacklist. You can still cancel.',
    alt: 'Confirmation to disconnect Trip planner, with Disconnect and Cancel choices.',
    next: ['Disconnect', 'removed', 'confirm'], other: ['Cancel', 'checked', 'cancel'],
  },
  removed: {
    chapter: 'confirm',
    title: 'One connection left.',
    note: 'Kitchen assistant keeps exactly the lists it had. To use Trip planner again, start a new connection from that assistant.',
    alt: 'Only Kitchen assistant remains, with its original permissions.',
    next: ['Back to More', 'personalise', 'after'], other: restart,
  },
  personalise: {
    frame: 'more', chapter: 'more',
    title: 'Your side of the list.',
    note: 'Now change how lists look for you. Switch colours or choose a light or dark appearance on this device.',
    alt: 'The menu has a Settings row for colour, appearance and language.',
    next: settings, other: restart,
  },
  picker: {
    title: 'Pick a different colour.',
    note: 'The four characters show your choices. The dot and outline mark the selected one. Tap the next theme in the guide to change it on this device.',
    alt: 'Settings shows System, Light and Dark above Pickle, Berry, Lemon and Tomato.',
    next: [{
      pickle: 'Switch to Berry', berry: 'Switch to Pickle',
      lemon: 'Switch to Berry', tomato: 'Switch to Berry',
    }, 'colour', 'colour'], other: ['Back to More', 'personalise', 'back'],
  },
  colour: {
    chapter: 'picker',
    title: 'One tap, no Save.',
    note: 'The header, page and navigation change together. Try the opposite brightness next.',
    alt: 'Settings with a different list theme applied immediately. The screen still follows the system brightness.',
    next: [{ light: 'Use Dark', dark: 'Use Light' }, 'contrast', 'contrast'],
  },
  contrast: {
    chapter: 'picker',
    title: 'How does it read?',
    note: 'Look at the selected theme, labels and bottom tabs. The whole page should still feel like the same app.',
    alt: 'Settings with the new list colour and the opposite light or dark appearance.',
    next: ['Back to More', 'result', 'finish'],
  },
  result: {
    chapter: 'picker',
    title: 'Just on this device.',
    note: 'Your shopping partner keeps their own colours. The same groceries and the same sharing rules still apply.',
    alt: 'The More menu uses the chosen colour and brightness.',
    next: restart, other: ['Try another starting theme', 'picker'],
  },
};
