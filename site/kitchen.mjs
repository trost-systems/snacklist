// Localized, static-first version of the approved shared-list exercise.
const copy = {
  example: ['One list. Two shoppers.', 'Eine Liste. Zwei Leute.'],
  stillGuide: [
    'Mia uses the last of the oil and adds it to the list. At the store, Sam sees that they need a new bottle.',
    'Mia verbraucht das letzte Öl und trägt es ein. Sam sieht im Laden, dass eine neue Flasche fehlt.',
  ],
  instructions: [
    'Mia’s cooking. Sam’s at the shop. Tap **Olive oil** and watch Sam’s list.',
    'Mia kocht. Sam ist im Laden. Tipp auf **Olivenöl** und schau auf Sams Liste.',
  ],
  together: [
    'Sam can see what Mia added. Check it off when it’s in the basket.',
    'Sam sieht, was Mia eingetragen hat. Hak es ab, wenn es im Korb liegt.',
  ],
  checked: [
    'It’s off the list for both of them. Checked the wrong item? Tap Undo.',
    'Bei beiden ist es von der Liste. Versehentlich abgehakt? Tipp auf Rückgängig.',
  ],
  first: ['Mia at home', 'Mia zu Hause'],
  second: ['Sam at the shop', 'Sam im Laden'],
  empty: ['All done!', 'Alles erledigt!'],
  selected: ['Added by Mia', 'Von Mia hinzugefügt'],
  saved: ['On the list', 'Auf der Liste'],
  restore: ['Back on the list', 'Wieder auf der Liste'],
  off: ['Checked off', 'Abgehakt'],
  revise: ['Edit', 'Bearbeiten'],
  tick: ['Mark as bought', 'Abhaken'],
  picked: ['Sam picked it up.', 'Sam hat’s im Korb.'],
  restart: ['Restart demo', 'Beispiel neu starten'],
  type: [
    'Tap a suggestion to add it to Sam’s list.',
    'Tipp auf einen Vorschlag, um ihn auf Sams Liste zu setzen.',
  ],
  zero: ['Type something you’ll need next time.', 'Gib ein, was du nächstes Mal brauchst.'],
  invalid: ['Give it a name.', 'Gib dem Artikel einen Namen.'],
  qtyInvalid: ['Enter a quantity from 1 to 99.', 'Gib eine Menge von 1 bis 99 ein.'],
  duplicate: ['That item is already here.', 'Der Artikel steht schon auf der Liste.'],
  more: ['One more', 'Eins mehr'],
  less: ['One less', 'Eins weniger'],
  undo: ['Undo', 'Rückgängig'],
  fieldName: ['Name', 'Bezeichnung'],
  itemQuantity: ['Quantity', 'Menge'],
  fieldProperties: ['Details', 'Eigenschaften'],
  cancel: ['Cancel', 'Abbrechen'],
  done: ['Done', 'Fertig'],
  editSheet: ['Edit', 'Bearbeiten'],
  suggestionsExisting: ['Already on your list', 'Schon auf der Liste'],
  suggestionTyped: ['As typed', 'Wie getippt'],
  addFieldHint: ['What do you need?', 'Was brauchst du?'],
  clearInput: ['Clear', 'Eingabe leeren'],
  suggestionHistory: ['Bought before', 'Schon mal gekauft'],
  suggestionCatalog: ['From the catalog', 'Aus dem Katalog'],
};
const groceries = {
  oil: [
    ['Olive oil', 'Olivenöl'],
    ['Extra virgin', 'Nativ extra'],
  ],
  olives: [
    ['Olives', 'Oliven'],
    ['Pitted', 'Entsteint'],
  ],
  oliveBread: [['Olive bread', 'Olivenbrot']],
  bread: [
    ['Bread', 'Brot'],
    ['Sourdough', 'Sauerteig'],
  ],
  milk: [
    ['Oat milk', 'Hafermilch'],
    ['Barista', 'Barista'],
  ],
  salt: [['Salt', 'Salz']],
  paste: [['Toothpaste', 'Zahnpasta']],
  tomatoes: [['Tomatoes', 'Tomaten']],
  eggs: [['Eggs', 'Eier']],
  banana: [['Bananas', 'Bananen']],
  yogurt: [['Yogurt', 'Joghurt']],
  pasta: [['Spaghetti', 'Spaghetti']],
  basil: [['Basil', 'Basilikum']],
  flour: [['Flour', 'Mehl']],
  cheese: [['Mozzarella', 'Mozzarella']],
  dough: [['Pizza dough', 'Pizzateig']],
};
const images = Object.fromEntries(Object.keys(groceries).map((id) => [id, `/kitchen/${id}.svg`]));
const art = {
  berry: '/market/berry.svg',
  pickle: '/market/pickle.svg',
  bag: '/kitchen/bag.svg',
};
// Material Symbols, outlined (Apache 2.0), converted to paths for the website.
const icons = {
  check:
    '<svg class="market-icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="M192 167 103 256 73 226 192 107 448 363 418 393 192 167Z"/></svg>',
  close:
    '<svg class="market-icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="M405 375 375 405 256 286 137 405 107 375 226 256 107 137 137 107 256 226 375 107 405 137 286 256 405 375Z"/></svg>',
  replay:
    '<svg class="market-icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="M256 405V491L149 384L256 277V363C327 363 384 305 384 235C384 164 327 107 256 107C185 107 128 164 128 235H85C85 140 162 64 256 64C350 64 427 140 427 235C427 329 350 405 256 405Z"/></svg>',
  undo: '<svg class="market-icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="M267 341C210 341 159 320 119 286L43 363V171H235L157 248C187 273 225 288 267 288C342 288 406 239 429 171L479 187C450 277 366 341 267 341Z"/></svg>',
  arrowForward:
    '<svg class="market-icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="M256 427 226 397 345 277H85V235H345L226 115L256 85L427 256L256 427Z"/></svg>',
  edit: '<svg class="market-icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="M300 320 320 300 126 107H107V126L300 320ZM377 448C371 448 366 446 362 442L323 403L403 323L442 362C450 370 450 384 442 392L392 442C388 446 382 448 377 448ZM300 380 64 144V64H144L380 300L300 380Z"/></svg>',
  expandMore:
    '<svg class="market-icon" aria-hidden="true" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="M354 329 256 231 158 329 128 299 256 171 384 299 354 329Z"/></svg>',
};
export const kitchenCopy = Object.fromEntries(
  Object.entries(copy).map(([key, pair]) => [key, { en: pair[0], de: pair[1] }]),
);
const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

export function kitchen(locale) {
  const lang = locale === 'de' ? 'de' : 'en';
  const text = (key) => escape(kitchenCopy[key][lang]);
  const index = lang === 'de' ? 1 : 0;
  const localCopy = Object.fromEntries(Object.entries(copy).map(([key, pair]) => [key, pair[index]]));
  const localGroceries = Object.fromEntries(
    Object.entries(groceries).map(([key, pairs]) => [key, pairs.map((pair) => pair[index])]),
  );
  const config = escape(
    JSON.stringify({ copy: localCopy, groceries: localGroceries, images, art, icons, initial: lang }),
  );
  return `<section id="example" class="kitchen-demo" tabindex="-1" aria-labelledby="k-heading" data-kitchen="${config}">
  <div class="kitchen-wrap">
    <h2 id="k-heading" data-kitchen-copy="example">${text('example')}</h2>
    <p id="k-guide" data-kitchen-copy="stillGuide">${text('stillGuide')}</p>
    <div class="kitchen-result" data-market="whole" data-theme="pickle">
      <div class="market-sign"><strong data-kitchen-copy="second">${text('second')}</strong><img aria-hidden="true" alt="" src="/market/pickle.svg"></div>
      <div class="grocery"><span class="market-check" aria-hidden="true"><span></span></span><div class="name"><img width="32" height="32" aria-hidden="true" alt="" src="/kitchen/oil.svg"><span><b data-kitchen-copy="oil">${escape(groceries.oil[0][lang === 'de' ? 1 : 0])}</b><small data-kitchen-copy="selected">${text('selected')}</small></span></div></div>
    </div>
    <div class="pair" hidden>
      <section id="k-home" aria-labelledby="k-at-home" data-market="whole" data-theme="berry">
        <header class="market-sign"><strong id="k-at-home" data-kitchen-copy="first">${text('first')}</strong><img aria-hidden="true" alt="" src="/market/berry.svg"></header>
        <div class="kitchen-panel"><div id="k-options"></div><div class="field" role="group"><input id="k-need" maxlength="64" autocomplete="off" type="text" enterkeyhint="done" placeholder="${text('addFieldHint')}" aria-label="${text('addFieldHint')}"><button type="button" id="k-clear" class="market-btn" data-kind="icon" aria-label="${text('clearInput')}"></button></div></div>
      </section>
      <div class="path" aria-hidden="true"></div>
      <section id="k-shop" aria-labelledby="k-at-shop" data-market="whole" data-theme="pickle">
        <header class="market-sign"><strong id="k-at-shop" data-kitchen-copy="second">${text('second')}</strong><img aria-hidden="true" alt="" src="/market/pickle.svg"></header>
        <div id="k-groceries"></div><div id="k-notice" hidden></div>
      </section>
    </div>
    <div class="control" hidden><button type="button" id="k-reset" class="market-btn" data-kind="quiet" data-kitchen-copy="restart">${text('restart')}</button></div>
    <div id="k-status" role="status" aria-atomic="true"></div>
    <dialog aria-labelledby="k-edit-title" data-market="whole" data-theme="berry">
      <header class="market-sign"><button type="button" class="market-btn" id="k-exit" data-kind="icon" aria-label="${text('cancel')}"></button><strong id="k-edit-title" data-kitchen-copy="editSheet">${text('editSheet')}</strong></header>
      <form method="dialog" novalidate><label><span data-kitchen-copy="fieldName">${text('fieldName')}</span><input id="k-name" class="market-input" type="text" maxlength="64" autocomplete="off"></label>
        <label><span data-kitchen-copy="itemQuantity">${text('itemQuantity')}</span><input id="k-count" class="market-input" inputmode="numeric" maxlength="2" autocomplete="off"></label>
        <label><span data-kitchen-copy="fieldProperties">${text('fieldProperties')}</span><input id="k-note" class="market-input" type="text" maxlength="80" autocomplete="off"></label>
        <p role="alert" id="k-error"></p><div><button id="k-cancel" type="button" class="market-btn" data-kind="quiet" data-kitchen-copy="cancel">${text('cancel')}</button><button type="submit" class="market-btn" data-kind="primary" data-kitchen-copy="done">${text('done')}</button></div>
      </form>
    </dialog>
  </div></section>`;
}
kitchenCopy.oil = { en: groceries.oil[0][0], de: groceries.oil[0][1] };
