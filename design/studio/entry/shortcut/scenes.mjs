export const chapters = {
  stores: 'Stores', name: 'Name', app: 'App', linked: 'List',
};
export const viewers = [{ theme: 'pickle', mode: 'light' }];
export const start = 'stores';
const restart = ['Start again', 'stores'];

export const scenes = {
  stores: {
    title: 'One more stop.',
    note: 'You shop at Lidl too. Add it as your third stop.',
    alt: 'Stores. Corner shop and Bakery. Add store sits below them.',
    next: ['Add store', 'name', 'add'],
  },
  name: {
    title: 'Name the store.',
    note: 'Tap the field to fill in Lidl. Keep an eye out for a shortcut to its app.',
    alt: 'Add store. The name field is empty.',
    next: ['Type Lidl', 'typed', 'enter'],
    other: ['Cancel', 'stores', 'cancel'],
  },
  typed: {
    chapter: 'name',
    title: 'A match for Lidl.',
    note: 'Pick the suggestion or tap Next. Both let you decide about the app.',
    alt: 'Lidl appears in the field and the suggestion names its app, Lidl Plus.',
    next: ['Pick Lidl', 'app', 'pick'],
    other: ['Next', 'app', 'next'],
    more: [['Cancel', 'stores', 'close']],
  },
  app: {
    title: 'At the checkout.',
    note: 'Would you like a shortcut to Lidl Plus? Either choice keeps the store.',
    alt: 'Store app. Add a Lidl Plus shortcut, skip for now, or go back to the name.',
    next: ['Add shortcut', 'added', 'link'],
    other: ['Skip for now', 'plain', 'skip'],
    more: [['Back to the name', 'typed', 'edit']],
  },
  added: {
    chapter: 'app',
    title: 'Lidl is on the list.',
    note: 'In this example, salt is on your list for Lidl. Look for its new shortcut.',
    alt: 'Corner shop, Bakery and Lidl. One grocery at Lidl.',
    next: ['See the list', 'linked', 'back'],
  },
  linked: {
    title: 'Ready for checkout.',
    note: 'The arrow beside Lidl opens the store app. Compare the same list after skipping.',
    alt: 'Oil, tomatoes, bread and salt. The Lidl header has a shortcut to Lidl Plus.',
    next: ['Compare skipping', 'plain'], other: restart,
  },
  plain: {
    chapter: 'linked',
    title: 'Same stop, same salt.',
    note: 'Lidl stays on the list without a shortcut. Tap Stores later to set one up.',
    alt: 'Oil, tomatoes, bread and salt. The Lidl header has no shortcut.',
    next: ['Try the shortcut', 'app'], other: restart,
  },
};
