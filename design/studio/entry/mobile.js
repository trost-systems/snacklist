// Both examples use the item treatment. Start the second one one tap ahead.
document.title = 'Snacklist · Tap to add';
$('#compareUser').hidden = true;
descriptions.usual = [
  'Add two cartons of unsweetened oat milk.',
  'Füge zwei Packungen ungesüßte Hafermilch hinzu.',
];
descriptions.long = ['Add the bread and give it a note.', 'Füge das Brot hinzu und ergänze eine Notiz.'];
const shortPhone = document.createElement('button');
shortPhone.id = 'shortPhone';
shortPhone.setAttribute('aria-pressed', 'false');
$('.prefs').prepend(shortPhone);
shortPhone.onclick = () => {
  const short = $('main').classList.toggle('short');
  shortPhone.setAttribute('aria-pressed', String(short));
  for (const u of users) if (hostFor(u).offsetWidth) markRowsIfVisible(u);
};

const previousTools = comparison.tools;
// Phones normally hide their scrollbar when the finger lifts. Keep a small
// position cue in the gutter while even one result is out of sight.
function showPosition(el) {
  const box = el.parentElement;
  if (!box || !el.clientHeight) return;
  const ratio = el.clientHeight / el.scrollHeight;
  box.style.setProperty('--thumb-size', ratio < 1 ? el.clientHeight * ratio + 'px' : '0px');
  box.style.setProperty('--thumb-y', el.offsetTop + el.scrollTop * ratio + 'px');
}
new ResizeObserver(() => {
  document.querySelectorAll('.options').forEach(showPosition);
}).observe($('#phones'));
Object.assign(comparison, {
  track(el) {
    showPosition(el);
    el.onscroll = () => showPosition(el);
  },
  prepare(u, v) {
    v.expanded = u === 'Ben' && example === 'usual';
    const milk = v.list.history[0];
    const variants = [['Unsweetened', 'Ungesüßt'], ['Vanilla', 'Vanille']];
    v.list.history.splice(
      1,
      0,
      ...variants.map((sampleDetails) => ({
        ...milk,
        sampleDetails,
        get details() {
          return tr(...sampleDetails);
        },
      })),
    );
  },
  label(u) {
    if (example !== 'usual') {
      return u === 'Anna' ? tr('First try', 'Erster Versuch') : tr('Second try', 'Zweiter Versuch');
    }
    return u === 'Anna' ? tr('At first', 'Zu Beginn') : tr('After tapping More', 'Nach „Mehr“');
  },
  // These are the three catalogue results returned by the bundled Flutter
  // index for the oat example in each locale. Other inputs use the demo index.
  words(q) {
    if (q !== tr('oat', 'hafer')) return catalogue;
    const local = de
      ? [
        { name: 'Oat drink', de: 'Haferdrink', key: 'milk' },
        { name: 'Oat cookies', de: 'Haferkekse', key: 'bag' },
      ]
      : [
        { name: 'Oats', de: 'Haferflocken', key: 'bag' },
        { name: 'Oatmeal', de: 'Haferbrei', key: 'bag' },
      ];
    return [...local, catalogue.find((item) => item.name === 'Oat milk')];
  },
  option(_u, _v, o) {
    if (!o.details) return null;
    const variant = [o.brand, o.details].filter(Boolean).join(' · ');
    return itemArt(o) + '<span><span class="pickTitle">' + amount(o.qty) + esc(name(o)) +
      '</span><small><b>' + esc(variant) + '</b> · ' + esc(o.source) + '</small></span>';
  },
  handle(v, options, grip, id) {
    if (options.length <= 2) return grip;
    const expanded = !!v.expanded;
    const label = expanded ? tr('Less', 'Weniger') : tr('More', 'Mehr');
    return '<div class="pickBar"><span>' + options.length + tr(' results', ' Treffer') + '</span>' +
      grip +
      btn(
        'morePicks',
        label + icon('expand_more'),
        'morePicks',
        '',
        'aria-expanded="' + expanded + '" aria-controls="' + id + '"',
      ) + '</div>';
  },
  tools() {
    previousTools.call(this);
    $('#shortPhone').textContent = tr('Short phone', 'Klein');
    setTitle('#shortPhone', tr('Limit height above keyboard', 'Höhe über der Tastatur begrenzen'));
    $('[data-example=usual]').textContent = tr('Oat milk', 'Hafermilch');
    $('[data-example=empty]').textContent = tr('Blank', 'Leer');
    setTitle('#restart', tr('Reset example', 'Beispiel zurücksetzen'));
  },
});
