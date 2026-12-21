const $ = (selector, root = document) => root.querySelector(selector);
const { themes, roles, icons, motion, depth } = pack;
const icon = key => '<svg aria-hidden="true" class="icon" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="'+icons[key]+'"/></svg>';
const sides = [$('#a'), $('#b')];
let theme = 'Pickle';
let de = false;
let dark = false;
let side = 'a';
let saved;
let count;
let bringing;
let editing;
let failed;
let committed;
const tr = (en, german) => de ? german : en;

function reset() {
  count = 4;
  bringing = failed = committed = false;
  saved = {count, bringing};
  editing = true;
  $('#simulate').checked = false;
  $('#status').textContent = '';
  update();
}

for (const name of ['Pickle', 'Berry', 'Lemon', 'Tomato']) {
  const button = document.createElement('button');
  button.dataset.name = name;
  button.title = name;
  button.setAttribute('aria-label', name);
  button.style.setProperty('--cover', themes[name].cover);
  button.innerHTML = '<span class="portrait">'+character(name, true)+'</span><span>'+name+'</span>';
  button.onclick = () => { theme = name; update(); };
  $('#themes').append(button);
}
function label(node, text) {
  node.setAttribute('aria-label', text);
  node.title = text;
}
for (const panel of sides) {
  panel.append($('#editor').content.cloneNode(true));
  $('h2', panel).id = 'label-'+panel.id;
  $('.fruit-icon', panel).innerHTML = printItem('banana');
  $('.minus span', panel).innerHTML = '<i aria-hidden="true" class="icon"></i>';
  $('.plus span', panel).innerHTML = icon('add');
  $('.claim i', panel).innerHTML = icon('check');
  if (panel.id === 'b') {
    for (const action of panel.querySelectorAll('.step, .cancel')) action.classList.add('raised');
  }
  $('.claim input', panel).onchange = event => {
    bringing = event.target.checked;
    refresh();
  };
  $('#tab-'+panel.id).onclick = () => { side = panel.id; update(); };
  panel.onclick = event => {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    let focus;
    switch (button.dataset.act) {
      case 'minus': count--; break;
      case 'plus': count++; break;
      case 'edit':
        editing = true;
        focus = count === 1 ? '.plus' : '.minus';
        break;
      case 'done':
        if ($('#simulate').checked && !failed) {
          failed = true;
          $('#simulate').checked = false;
          focus = '.done';
          break;
        }
        saved = {count, bringing};
        committed = true;
        editing = failed = false;
        focus = '.edit';
        break;
      case 'cancel':
        ({count, bringing} = saved);
        committed = editing = failed = false;
        focus = '.edit';
        break;
    }
    refresh();
    if (button.disabled) focus = count === 1 ? '.plus' : '.minus';
    if (focus) $(focus, panel).focus({preventScroll:true});
    $('#status').textContent = !editing ? $('h4',panel).textContent+' · '+$('.summary',panel).textContent :
      (failed ? $('.error',panel).textContent+' ' : '') + $('h4',panel).textContent+' × '+count;
  };
}

function update() {
  const lang = tr('en', 'de');
  document.documentElement.lang = lang;
  const t = pack[lang];
  const mode = dark ? 'dark' : 'light';
  const p = themes[theme];
  const main = $('main').style;
  const {muted, ...colors} = p[mode];
  const map = {...colors, mutedText:muted, cover:p.cover, action:p.action, bag:p.action,
    kicks:p.kicks, onBright:roles.onBright, ...roles[mode], ...roles.type, ...roles.shape, ...depth};
  for (const [key,value] of Object.entries(map)) {
    main.setProperty('--'+key, typeof value === 'number' ? value+'px' : value);
  }
  for (const key of ['press','release']) main.setProperty('--'+key, motion[key]+'ms');
  for (const button of $('#themes').children) button.setAttribute('aria-pressed', button.dataset.name === theme);
  $('#pair').dataset.side = side;
  $('#language').textContent = lang.toUpperCase();
  label($('#language'), tr('Switch to German','Auf Englisch wechseln'));
  $('#mode').innerHTML = icon(dark ? 'light_mode' : 'dark_mode');
  label($('#mode'), dark ? tr('Light mode','Heller Modus') : tr('Dark mode','Dunkler Modus'));
  $('#reset').innerHTML = icon('replay');
  label($('#reset'),tr('Reset edits','Zurücksetzen'));
  $('nav').setAttribute('aria-label',tr('Preview settings','Vorschau'));
  $('#themes').setAttribute('aria-label',tr('Theme','Farbwelt'));
  $('#choose').setAttribute('aria-label',tr('Button depth','Tastentiefe'));
  $('#hint').textContent = tr('Try six bananas. Both versions share your edits.', 'Teste sechs Bananen. Beide Ansichten bleiben synchron.');
  $('#failure span').textContent = tr('Simulate save error', 'Speicherfehler testen');
  for (const panel of sides) {
    const tab = $('#tab-'+panel.id);
    const badge = '<b>'+panel.id.toUpperCase()+'</b> ';
    const onlyDone = panel.id === 'a';
    const description = onlyDone ? tr('Only Done is raised','Nur Fertig ist erhöht') :
      tr('All buttons are raised','Alle Buttons sind erhöht');
    $('h2',panel).innerHTML = badge+description;
    tab.innerHTML = badge+(onlyDone ? tr('Raise Done','Nur Fertig') : tr('Raise all','Alle erhöhen'));
    label(tab, panel.id.toUpperCase()+' · '+description);
    tab.setAttribute('aria-pressed',side === panel.id);
    $('h3',panel).textContent = tr('Weekly shop','Einkauf');
    $('.art',panel).innerHTML = character(theme);
    $('p',panel).textContent = tr('Two ripe, the rest green','Zwei reif, die anderen grün');
    $('.quantity span',panel).textContent = t.itemQuantity;
    label($('.minus',panel),t.quantityMinus);
    label($('.plus',panel),t.quantityPlus);
    $('.claim span',panel).textContent = t.claimMine;
    $('.error',panel).textContent = tr('Couldn’t save changes.', 'Speichern fehlgeschlagen.');
    $('.cancel span',panel).textContent = t.cancel;
    $('.edit span',panel).textContent = t.editSheet;
  }
  refresh();
}

// The two views share the draft. Keep the actual controls mounted for keyboard focus.
function refresh() {
  const t = pack[tr('en','de')];
  $('#simulate').disabled = failed;
  for (const panel of sides) {
    $('h4',panel).textContent = (editing ? '' : count+'× ')+tr('Bananas','Bananen');
    $('.editing',panel).hidden = !editing;
    $('.closed',panel).hidden = editing;
    $('.error',panel).hidden = !failed;
    $('.done span',panel).textContent = failed ? t.retry : t.done;
    $('strong',panel).textContent = count;
    $('.minus',panel).disabled = count <= 1;
    $('.plus',panel).disabled = count >= 99;
    $('.claim input',panel).checked = bringing;
    const message = committed ? tr('Saved','Gespeichert') : tr('Unchanged','Unverändert');
    $('.summary',panel).textContent = message+(bringing ? tr(" · You're bringing it",' · Du bringst sie mit') : '');
  }
}
$('#language').onclick = () => { de = !de; update(); };
$('#mode').onclick = () => { dark = !dark; update(); };
$('#reset').onclick = reset;
reset();
