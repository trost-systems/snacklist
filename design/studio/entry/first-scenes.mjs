export const chapters = {
  welcome: 'Start', first: 'Pick', staples: 'Type', join: 'Join', empty: 'Shop',
};
export const viewers = [{ theme: 'pickle', mode: 'light' }];
export const start = 'welcome';

const account = (to) => ({
  frame: 'account', chapter: 'first',
  title: 'Keep it on your other devices.',
  note: 'Sign-up is where this draft becomes a saved list. This review skips entering credentials. ' +
    (to === 'draft' ? 'See where your olive oil lands.' : to === 'first' ? 'Start with no items.' : 'Go back to check your draft or try a separate shopping example.'),
  alt: 'Sign up with Google, Apple or email. A back arrow returns to the draft.',
  next: to === 'draft' ? ['After sign-up · Olive oil', 'list']
    : to === 'first' ? ['After sign-up · Empty list', 'empty']
    : ['Back to my list', to, 'accountBack'],
  other: ['first', 'draft'].includes(to) ? ['Back to my list', to, 'accountBack'] : ['Separate example · Shop', 'empty'],
});

const single = (key, name) => ({
  chapter: key === 'typed' ? 'staples' : 'first',
  title: name + ' on the list.',
  note: 'The draft stays on this device. The small cross removes just this item. Continue when you’re ready to keep the list.',
  alt: 'One item, ' + name + ', with a remove button. Continue with 1 item below.',
  next: ['Continue with 1 item', key + 'Account', 'continue' + key],
  other: ['Remove ' + name, 'first', 'remove' + key],
});
const join = (draft) => ({
  frame: 'join', chapter: 'join',
  title: 'Sam sent a code.',
  note: draft ? 'Imagine you’ve already added olive oil. See who invited you and which list they’ll share before you change course.'
    : 'You came straight here without adding any groceries. The code opens a preview before anyone joins.',
  alt: 'Eight slots for a code and a back arrow.',
  next: ['Fill in Sam’s code', draft ? 'code' : 'directCode', 'writeCode'],
  other: ['Back to my list', draft ? 'draft' : 'first', 'goBack'],
});
const code = (draft) => ({
  frame: 'code', chapter: 'join',
  title: 'Just the cabin trip.',
  note: 'Sam’s other lists stay private. ' + (draft ? 'What happens to the oil you just added?' : 'With no draft to lose, you can go straight to sign-in.'),
  alt: 'Sam invites you to Cabin trip. Three members and two open items.',
  next: ['Join list', draft ? 'confirm' : 'invite', 'useCode'],
  other: ['Back to my list', draft ? 'draft' : 'first', 'leave'],
});

export const scenes = {
  welcome: {
    title: 'The pan’s still hot.',
    note: 'One last drop. You need olive oil, and you’ll forget by dinner. Start there.',
    alt: 'A bottle squeezes its last drop into a sizzling pan. Get started or sign in.',
    next: ['Get started', 'privacy', 'begin'],
    other: ['I have an account', 'login', 'login'],
  },
  login: {
    chapter: 'welcome', title: 'Back for another shop.',
    note: 'Returning shoppers can sign in directly. This offline review takes no credentials.',
    alt: 'The Sprig signature above Google, Apple and email sign-in options.',
    next: ['Return to the start', 'welcome'],
  },
  privacy: {
    chapter: 'welcome', title: 'Your choice.',
    note: 'The app asks about usage data. Both choices let you continue. This review records neither.',
    alt: 'The usage data notice and privacy link above two equally sized choices.',
    next: ['Don’t allow', 'first', 'decline'],
    other: ['Allow', 'first', 'accept'],
  },
  first: {
    title: 'What’s running low?',
    note: 'Tap any of the four items, type your own or leave the list empty. A list name and stores can wait.',
    alt: 'Olive oil, milk, salt and toothpaste. Below these are a field, Start with an empty list and Join with a code.',
    next: ['Add olive oil', 'draft', 'oil'],
    other: ['Type instead', 'staples', 'type'],
    more: [
      ['Add milk', 'milk', 'milk'], ['Add salt', 'salt', 'salt'], ['Add toothpaste', 'paste', 'paste'],
      ['Start empty', 'emptyAccount', 'startEmpty'], ['Join with a code', 'direct', 'joinEmpty'],
    ],
  },
  draft: {
    chapter: 'first', title: 'Olive oil is on the list.',
    note: 'It’s only on this device. You can already continue, choose a store or take a detour through Join with a code.',
    alt: 'One item, Olive oil. Shopping list opens Name and stores. The bottom button continues with one item.',
    next: ['Continue with 1 item', 'account', 'save'],
    other: ['Name and stores', 'options', 'options'],
    more: [['Remove olive oil', 'first', 'remove'], ['Join with a code', 'join', 'join']],
  },
  milk: single('milk', 'Milk'), salt: single('salt', 'Salt'), paste: single('paste', 'Toothpaste'),
  typed: single('typed', '2 bananas'),
  account: account('draft'), emptyAccount: account('first'), namedAccount: account('named'),
  milkAccount: account('milk'), pasteAccount: account('paste'), saltAccount: account('salt'),
  typedAccount: account('typed'),
  options: {
    chapter: 'first', title: 'Where do you shop?',
    note: 'Here’s an example with German stores. You can keep “Shopping list” or change the name. Try REWE.',
    alt: 'Name and stores, including REWE. Cancel and Done are pinned below.',
    next: ['Pick REWE', 'picked', 'store'],
    other: ['Cancel', 'draft', 'dismiss'], more: [['Done', 'draft', 'plain']],
  },
  picked: {
    chapter: 'first', title: 'One store selected.',
    note: 'A check replaces the plus. Done applies the change to this draft.',
    alt: 'REWE is checked. Cancel leaves the choice unchanged.',
    next: ['Done', 'named', 'apply'], other: ['Cancel', 'draft', 'cancel'],
    more: [['Unselect REWE', 'options', 'unpick']],
  },
  named: {
    chapter: 'first', title: 'REWE is ready.',
    note: 'The store now sits under the list name. Your olive oil is still there.',
    alt: 'Shopping list, REWE. One item in the local draft.',
    next: ['Continue with 1 item', 'namedAccount', 'saveNamed'],
    other: ['Review the store', 'edit', 'edit'],
  },
  edit: {
    frame: 'picked', chapter: 'first', title: 'Keep your store?',
    note: 'You can revisit the selection before continuing. Tap REWE to remove it.',
    alt: 'REWE stays selected when you reopen settings.',
    next: ['Remove REWE', 'cleared', 'unpick'], other: ['Cancel', 'named', 'cancel'],
    more: [['Done', 'named', 'apply']],
  },
  cleared: {
    frame: 'options', chapter: 'first', title: 'No store selected.',
    note: 'Done clears the store. Cancel keeps REWE.',
    alt: 'The store choices are all unselected.',
    next: ['Done', 'draft', 'plain'], other: ['Cancel', 'named', 'dismiss'],
    more: [['Pick REWE', 'edit', 'store']],
  },
  staples: {
    title: 'Type it as you’d say it.',
    note: 'The same full-height picker works before sign-up. Try “2 bananas” in the field. The review supplies the text.',
    alt: 'Suggestions fill the page, with a chevron to close them and a field at the bottom.',
    next: ['Type “2 bananas”', 'suggest', 'write'], other: ['Close suggestions', 'first', 'close'],
    more: [['Choose olive oil', 'draft', 'suggestOil']],
  },
  suggest: {
    chapter: 'staples', title: 'Keep the quantity.',
    note: 'The first row keeps exactly what you typed. One tap takes you back to the draft.',
    alt: '2× bananas, As typed. Banana bread is a separate suggestion.',
    next: ['Add 2 bananas', 'typed', 'choose'], other: ['Close suggestions', 'first', 'cancelType'],
  },
  join: join(true), code: code(true), direct: join(false), directCode: code(false),
  confirm: {
    chapter: 'join', title: 'The oil stays private.',
    note: 'Cancel keeps your draft. Continuing discards it. Neither choice adds the oil to Sam’s list.',
    alt: 'Leave your draft behind? The two choices are Discard and continue, and Cancel.',
    next: ['Cancel', 'code', 'keep'], other: ['Discard and continue', 'invite', 'discard'],
  },
  invite: {
    chapter: 'join', title: 'The invite is saved.',
    note: 'Joining still needs an account. No one has joined a real list in this review.',
    alt: 'An invitation asks whether you want to create an account or sign in.',
    next: ['Separate example · Shop', 'empty'], other: ['Back to the start', 'welcome'],
  },
  empty: {
    title: 'A fresh, signed-in list.',
    note: 'Imagine you skipped the first item. The same familiar four are here. Try olive oil again.',
    alt: 'An empty shopping list offers four illustrated items and the usual field.',
    next: ['Add olive oil', 'saved', 'add'],
  },
  saved: {
    chapter: 'empty', title: 'Already on the list.',
    note: 'No keyboard or extra confirmation. The compact sheet offers quantity, store and a note if you need them.',
    alt: 'Olive oil appears above a short details panel with a down chevron.',
    next: ['Close details', 'list', 'collapse'],
  },
  list: {
    chapter: 'empty', title: 'There’s the oil.',
    note: 'At the shop, tap the checkbox to cross off the oil. The name is for editing.',
    alt: 'One active item above First steps, with a checkbox on its left.',
    next: ['Tick off olive oil', 'done', 'tick'],
  },
  done: {
    chapter: 'empty', title: 'Nothing left to buy.',
    note: 'The finished list doesn’t ask you to buy the same four things again. Recently used is still there. Try Undo.',
    alt: 'Nothing left to buy above Recently used. A snackbar offers Undo.',
    next: ['Undo', 'restored', 'undo'],
  },
  restored: {
    chapter: 'empty', title: 'Back on the list.',
    note: 'One tap brings the item back. You can check it again or return to the beginning.',
    alt: 'Olive oil is back on the list, with its checkbox clear.',
    next: ['Back to the start', 'welcome'], other: ['Tick it again', 'done', 'retick'],
  },
};
