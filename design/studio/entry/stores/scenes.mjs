// Every step maps to a real state in market_stores_test.dart. A restart
// jumps to the initial recording. It is never offered as a product undo.
export const chapters = {
  list: 'List', order: 'Stores', details: 'Details', confirm: 'Delete?',
};
export const viewers = [{ theme: 'pickle', mode: 'light' }];
export const start = 'list';
const open = ['Open Stores', 'order', 'order'];
const restart = ['Restart the example', 'list'];
const review = ['Open Corner shop', 'details', 'details'];
const first = ['First stop', 'changed', 'first'];
const rename = ['Rename Corner shop', 'rename', 'rename'];
const back = ['Back to stores', 'changed', 'detailsBack'];
const cancel = ['Cancel', 'details', 'cancel'];

export const scenes = {
  list: {
    title: 'Toothpaste before bread.',
    note: 'You’ll pass the chemist first. Move it to the top without ticking anything off.',
    alt: 'Groceries. Corner shop and Bakery come before Chemist. Four open items.',
    next: open,
  },
  order: {
    title: 'Change the route.',
    note: 'Tap the number beside Chemist. In the app you can also drag it. Both shoppers see the same order.',
    alt: 'Three numbered buttons sit beside the store names. Chemist is number three.',
    next: ['Tap number 3', 'move', 'move'], other: ['Back to the list', 'list', 'startBack'],
  },
  move: {
    chapter: 'order',
    title: 'Where does it go?',
    note: 'Choose first, between the other two stops, or leave it after the bakery. The tick marks its current place.',
    alt: 'Move Chemist. First stop, after Corner shop, or after Bakery. After Bakery is selected.',
    next: first, other: ['After Corner shop', 'middle', 'second'],
    more: [['Leave it third', 'order', 'third'], ['Close', 'order', 'stay']],
  },
  middle: {
    chapter: 'order',
    title: 'Chemist is second.',
    note: 'The other two shops kept their order. See that on the list, or tap 2 to move the chemist again.',
    alt: 'Corner shop, Chemist, Bakery.',
    next: ['See the list', 'alternate', 'trySecond'], other: ['Move again', 'again', 'moveAgain'],
  },
  alternate: {
    chapter: 'order',
    title: 'Oil, toothpaste, bread.',
    note: 'Toothpaste now sits between the two shops. All four items are still open.',
    alt: 'Toothpaste follows the olive oil and tomatoes. Bread is last.',
    next: ['Back to stores', 'middle', 'secondOrder'], other: restart,
  },
  again: {
    chapter: 'order',
    title: 'One place up.',
    note: 'The tick follows the chemist. Choose the top row to put it first.',
    alt: 'After Corner shop is now selected.',
    next: ['First stop', 'changed', 'up'], other: ['After Bakery', 'order', 'last'],
    more: [['Keep it second', 'middle', 'here'], ['Close', 'middle', 'middleClose']],
  },
  changed: {
    chapter: 'order',
    title: 'Chemist is first.',
    note: 'Back takes you straight to the shopping list. The store names open details.',
    alt: 'Chemist, Corner shop, Bakery.',
    next: ['See the new order', 'result', 'back'], other: review,
  },
  result: {
    chapter: 'order',
    title: 'There’s the toothpaste.',
    note: 'The whole stop moved. The oil and tomatoes are still together at Corner shop. Now imagine that shop changed its name.',
    alt: 'Toothpaste is first. Every box is still empty.',
    next: ['Open Stores again', 'edit', 'edit'], other: restart,
  },
  edit: {
    chapter: 'details', frame: 'changed',
    title: 'This time, tap the name.',
    note: 'Open Corner shop to rename it, match it to a chain or see what deleting it would do.',
    alt: 'The Corner shop name is beside its number 2.',
    next: review, other: ['Back to groceries', 'result', 'back'],
  },
  details: {
    title: 'Same shop, new name.',
    note: 'Try renaming Corner shop. You can also see the separate confirmation for deleting a store.',
    alt: 'Store details. Rename Corner shop, match it to a chain, or delete the store.',
    next: rename, other: ['Review deletion', 'confirm', 'remove'], more: [back],
  },
  rename: {
    chapter: 'details',
    title: 'Try a sample name.',
    note: 'The form starts with the existing name. Tap the field to fill in “Village shop” in this recording.',
    alt: 'Rename store. The field contains Corner shop.',
    next: ['Fill in Village shop', 'typed', 'enter'], other: ['Cancel', 'details', 'cancelName'],
    more: [['Keep this name', 'details', 'unchanged']],
  },
  typed: {
    chapter: 'details',
    title: 'Ready to save.',
    note: 'The name changes for everyone on this list. Your two items stay with the store.',
    alt: 'Village shop is in the field. The form offers Cancel and Save.',
    next: ['Save', 'renamed', 'save'], other: ['Cancel', 'details', 'cancelEdit'],
  },
  renamed: {
    chapter: 'details',
    title: 'Now it’s Village shop.',
    note: 'Go back to check its position and item count.',
    alt: 'The store now reads Village shop.',
    next: ['Back to stores', 'named', 'namedBack'],
  },
  named: {
    chapter: 'details',
    title: 'Still the second stop.',
    note: 'Village shop still has two items. Go back to see them.',
    alt: 'The renamed shop is second, with two items.',
    next: ['See the list', 'shop', 'newBack'],
  },
  shop: {
    chapter: 'details',
    title: 'The groceries stayed put.',
    note: 'The list has the new name. The next example starts with the original shop and shows what happens if you stop going there.',
    alt: 'Oil and tomatoes are both under Village shop.',
    next: ['Try the deletion example', 'confirm'], other: restart,
  },
  confirm: {
    title: 'What happens to the oil?',
    note: 'The oil and tomatoes move to “No store”. The saved aisle order goes away. You can try it here with sample groceries.',
    alt: 'Delete Corner shop? Two open items stay on the list under No store. Cancel remains available.',
    next: ['Delete Corner shop', 'removed', 'confirm'], other: cancel,
  },
  removed: {
    chapter: 'confirm',
    title: 'Two stops left.',
    note: 'The bakery moved up one place. Check where the two groceries went.',
    alt: 'Chemist and Bakery remain. Corner shop has been removed.',
    next: ['Find the oil and tomatoes', 'kept', 'done'],
  },
  kept: {
    chapter: 'confirm',
    title: 'All four are still here.',
    note: 'The oil and tomatoes are under “No store”. In the app, tap either item to give it a new store.',
    alt: 'Toothpaste and bread are followed by olive oil and tomatoes under No store.',
    next: restart, other: ['Try renaming instead', 'details'],
  },
};
