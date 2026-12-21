// Static examples. Only the review controls respond to input.
function campaignReview(data) {
  const stage = document.querySelector('.proof');
  const controls = Array.from(document.querySelectorAll('button'));
  const state = { surface: 'feed', lang: 'en', choice: 'a' };
  const labels = {
    feed: 'LinkedIn · 4:5',
    x: 'X · 16:9',
    site: 'Mobile landing page',
    paid: 'Paid social · 9:16',
  };
  const text = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

  function example(figure) {
    const { surface, lang } = state;
    const site = surface === 'site';
    const route = figure.dataset.route;
    const { shared } = data.copy[lang];
    const draft = data.copy[lang][route];
    const palette = data.samples[route];
    const title = surface === 'x' ? draft.feed : draft[surface];
    const accent = site ? palette.action : palette.cover;
    figure.style.setProperty('--cover', palette.cover);
    figure.style.setProperty('--action', accent);
    figure.style.setProperty('--sheet', palette.light.paper);
    figure.style.setProperty('--muted', palette.light.muted);
    figure.lang = lang;
    figure.querySelector('figcaption').lang = 'en';
    const frame = figure.querySelector('.frame');
    const brand = `<div class="brand">${globalThis.marketExample?.brand ?? data.brand}</div>`;
    const heading = `<div class="headline">${
      title.map((line) => `<span>${text(line)}</span>`).join('')
    }</div>`;
    const drawing = `<div class="art">${data.art[route]}</div>`;
    const receipt = `<div class="receipt scallop">
      <div class="result"><i></i>${data.item}<b>${text(shared.product)}</b><span>${
      text(shared.added)
    }</span></div>
      ${surface === 'paid' ? '<div class="url"><span>snacklist.app</span></div>' : ''}
    </div>`;
    const header = site ? `<div class="nav scallop">${brand}<span>${text(shared.visit)}</span></div>` : '';
    const pitch = site
      ? `<div class="pitch"><div>${text(draft.intro)}</div><span class="cta">${text(shared.cta)}</span></div>`
      : '';
    const end = [
      shared.list + '.',
      shared.product + '.',
      shared.added + '.',
      ...(site ? [draft.intro, shared.cta + '.'] : []),
      ...(surface === 'paid' ? ['snacklist.app'] : []),
    ];
    const alt = ['Snacklist.', ...(site ? [shared.visit + '.'] : []), ...title, draft.alt, ...end].join(' ');
    frame.innerHTML = `<div class="creative" role="img">
      ${header}
      <div class="picture">${drawing}${site ? '' : brand}${heading}</div>
      ${receipt}${pitch}
    </div>`;
    const creative = frame.firstElementChild;
    creative.setAttribute('aria-label', alt);
    for (const graphic of creative.querySelectorAll('svg')) graphic.setAttribute('aria-hidden', 'true');
    const copy = figure.querySelector('p');
    copy.textContent = site ? '' : draft[({ feed: 'linkedin', x: 'x', paid: 'ad' })[surface]];
    copy.hidden = site;
  }
  function show(onlyChoice = false) {
    stage.dataset.which = state.choice;
    for (const button of controls) {
      const field = Object.keys(button.dataset)[0];
      button.setAttribute('aria-pressed', String(state[field] === button.dataset[field]));
    }
    if (!onlyChoice) {
      stage.dataset.placement = state.surface;
      for (const card of stage.querySelectorAll('figure')) example(card);
    }
    document.querySelector('#note').textContent = labels[state.surface] + ' · Concept drafts';
  }
  for (const button of controls) {
    button.addEventListener('click', () => {
      const field = Object.keys(button.dataset)[0];
      state[field] = button.dataset[field];
      show(field === 'choice');
    });
  }
  show();
}
campaignReview(kit);
