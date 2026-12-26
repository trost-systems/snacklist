// Static samples. Every control belongs to the study. There are no clickable
// replicas inside a grocery list, no persistence and no simulated network.
function reviewColours(kit) {
  const ui = { flavour: 'Pickle', modePick: 'light', lang: 'en', variant: 'whole', example: 'added' };
  const host = (selector) => document.querySelector(selector);
  const icon = (name) =>
    `<svg aria-hidden="true" class="icon" viewBox="0 0 512 512"><path transform="translate(0 512) scale(1 -1)" fill="currentColor" d="${
      kit.icons[name]
    }"/></svg>`;
  const word = globalThis.marketExample?.word ?? kit.lettering;
  const logo = `<div class="lock"><svg viewBox="0 0 120 120">${kit.apple}</svg>
    <svg viewBox="${word.viewBox}" fill="currentColor">${word.paths.join('')}</svg></div>`;
  const tr = (en, de) => ui.lang === 'en' ? en : de;
  const title = (key) => (key === 'whole' ? 'B' : 'A') + ' · ' + kit.approaches[key];
  const attrs = (key) =>
    `data-market="${key}" data-theme="${ui.flavour.toLowerCase()}" data-mode="${ui.modePick}"`;
  const keys = Object.keys(kit.approaches);
  const picture = (name, small) => {
    const theme = kit.themes[name];
    return `<span class="character" style="--bag:${theme.action};--kicks:${theme.kicks}">${
      globalThis.character(name, small)
    }</span>`;
  };
  host('.themes').innerHTML = kit.flavours.map((key) =>
    `<button data-flavour="${key}" style="--chip:${kit.themes[key].cover}">${
      picture(key, true)
    }<span>${key}</span></button>`
  ).join('');
  host('.versions').innerHTML = keys.map((key) => `<button data-variant="${key}">${title(key)}</button>`)
    .join('');

  function sample(key) {
    const { example, lang } = ui;
    const grocery = tr('Groceries', 'Einkauf');
    const market = tr('Supermarket', 'Supermarkt');
    const milk = tr('Oat milk', 'Hafermilch');
    const salt = tr('Sea salt', 'Meersalz');
    const oil = tr('Olive oil', 'Olivenöl');
    const copy = kit.labels[lang];
    const hasOil = example !== 'bought' && example !== 'error';
    const status = {
      added: globalThis.marketExample?.added ?? tr('Added by Anna', 'Von Anna hinzugefügt'),
      pending: copy.syncOffline + tr(' · Saved here', ' · Hier gespeichert'),
      error: tr('Couldn’t save olive oil', 'Olivenöl nicht gespeichert'),
      bought: tr('Olive oil ticked off', 'Olivenöl abgehakt'),
      focus: tr('Extra virgin', 'Nativ extra'),
    }[example];
    function row(image, name, amount, note = '') {
      return `<div class="row ${image === 'oil' ? example : ''}">
        <i></i>${globalThis.printItem(image)}
        <div class="info"><span class="label">${name}</span><span class="amount">${amount}</span>
          ${note ? '<small>' + note + '</small>' : ''}</div></div>`;
    }
    const ctl = example === 'bought' ? copy.undo : copy.retry;
    const feedback = `<div class="notice ${example}"><span>${status}</span><u>${ctl}</u></div>`;
    const summary = [
      'Snacklist',
      grocery,
      market,
      milk + ' Barista 1 L',
      salt + ' 250 g',
      hasOil ? oil + ' 500 ml' : '',
      status,
      hasOil ? '' : ctl,
      example === 'focus' ? tr('Focus on list name', 'Fokus auf Listenname') : '',
    ].filter(Boolean).join('. ');
    return `<figure ${attrs(key)}>
      <figcaption>${title(key)}</figcaption>
      <div class="list" lang="${lang}" role="img" aria-label="${summary}">
        <div class="sign">
          <div>${logo}<strong class="${example === 'focus' ? 'ring' : ''}">${grocery}${
      icon('more')
    }</strong></div>
          ${picture(ui.flavour, false)}
        </div>
        <div class="items">
          <div class="store">${market}<i></i><b>${hasOil ? 3 : 2}</b>${icon('more')}</div>
          ${row('milk', milk, '1 L', 'Barista')}
          ${row('salt', salt, '250 g')}
          <div class="feedback">${hasOil ? row('oil', oil, '500 ml', status) : feedback}</div>
        </div>
        <div class="field">${copy.addFieldHint}</div>
      </div>
    </figure>`;
  }
  function metrics() {
    const checks = kit.checks.filter((c) => c.theme === ui.flavour && c.mode === ui.modePick);
    const labels = {
      detail: 'Item detail',
      success: 'Added',
      pending: 'Offline',
      error: 'Error',
      boundary: 'Field edge',
      focus: 'List focus',
      'focus-on-cover': 'Sign focus',
    };
    const cells = Object.entries(labels).map(([role, label]) => {
      const pairs = checks.filter((c) => c.front === role);
      const values = pairs.map(({ approach, front, back, value }) =>
        `<td ${
          attrs(approach)
        }><span class="pair" style="color:var(--market-${front});background:var(--market-${back})">${
          value.toFixed(2)
        }</span></td>`
      ).join('');
      return `<tr><th scope="row">${label}</th>${values}<td>${pairs[0].min}</td></tr>`;
    }).join('');
    host('#metrics').innerHTML = `<table>
      <caption>${ui.flavour} · ${ui.modePick} · Contrast ratios to 1</caption>
      <thead><tr><th scope="col">Role</th><th scope="col">A</th><th scope="col">B</th><th scope="col">Min.</th></tr></thead>
      <tbody>${cells}</tbody></table>
      <p>Small text needs 4.5 to 1 in this study. For focus rings and field edges we test 3 to 1. The sign keeps its dark ink even in dark mode. These samples cover solid colours only.</p>`;
  }
  function update() {
    for (const button of document.querySelectorAll('button')) {
      const field = Object.keys(button.dataset)[0];
      button.setAttribute('aria-pressed', String(ui[field] === button.dataset[field]));
    }
    const samples = host('.samples');
    samples.dataset.show = ui.variant;
    samples.innerHTML = keys.map(sample).join('');
    metrics();
    const version = matchMedia('(max-width:599px)').matches ? title(ui.variant) : 'A and B';
    host('[role=status]').textContent = [version, ui.flavour, ui.modePick, ui.lang, ui.example].join(', ');
  }
  host('main').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    Object.assign(ui, button.dataset);
    update();
  });
  update();
}
reviewColours(trial);
