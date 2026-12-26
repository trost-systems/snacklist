// An interactive web counterpart to the captures in selection.html. The two
// columns share one illustrative shopping trip. Choices stay in memory.
export function tripControls(resources, prefs) {
  const values = { first: true, second: false, shop: 'main', notify: true };
  const fills = ['ink', 'colour'];
  const themes = Object.keys(resources.covers);
  let fill = 'ink';
  const tr = (en, de) => prefs.lang === 'en' ? en : de;
  const labels = (key) => key === 'ink' ? 'A · Ink' : 'B · Colour';
  const hidden = (image) => `<span aria-hidden="true">${resources.art[image]}</span>`;
  function choices() {
    return `<div class="tastes">
      <div role="group" aria-label="Personal theme">${
      themes.map((name) =>
        `<button data-theme-pick="${name}" style="--swatch:${resources.covers[name]}" aria-pressed="${
          prefs.theme === name
        }">${name}</button>`
      ).join('')
    }</div>
      <div role="group" aria-label="Example settings">
        <button data-setting="mode" aria-pressed="${prefs.mode === 'dark'}">Dark</button>
        <button data-setting="lang" aria-pressed="${prefs.lang === 'de'}" aria-label="German">DE</button>
      </div>
    </div>`;
  }
  function bind(holder, redraw) {
    for (const button of holder.querySelectorAll('.tastes button')) {
      button.onclick = () => {
        const { themePick, setting } = button.dataset;
        if (themePick) prefs.theme = themePick;
        else if (setting === 'mode') prefs.mode = prefs.mode === 'light' ? 'dark' : 'light';
        else if (setting === 'lang') prefs.lang = prefs.lang === 'en' ? 'de' : 'en';
        const index = [...holder.querySelectorAll('button')].indexOf(button);
        redraw();
        holder.querySelectorAll('button')[index].focus({ preventScroll: true });
      };
    }
  }

  function trip(style, extent) {
    const theme = prefs.theme.toLowerCase();
    const name = tr('Weekend trip', 'Kurztrip');
    function row(subject, label, art = '') {
      const radio = ['main', 'corner'].includes(subject);
      const kind = radio ? 'radio' : subject === 'notify' ? 'switch' : 'check';
      return `<label class="choice market-type-row">
        ${art ? hidden(art) : ''}
        <span>${label}</span>
        <input type="${radio ? 'radio' : 'checkbox'}" name="${style}-${
        radio ? 'shop' : subject
      }" data-key="${subject}" class="${kind}"${kind === 'switch' ? ' role="switch"' : ''}>
      </label>`;
    }
    const items = row('first', tr('2× Oat milk', '2× Hafermilch'), 'milk') +
      row('second', tr('4× Bananas', '4× Bananen'), 'banana');
    return `<div class="trip" data-fill="${style}" data-market="${extent}" data-theme="${theme}" data-mode="${prefs.mode}" lang="${prefs.lang}">
      <div class="awning"><strong class="market-type-cover">${name}</strong>${hidden(theme)}</div>
      <div class="trip-inner">
        <fieldset><legend class="market-type-section">${
      tr('I’ll bring', 'Ich bringe mit')
    }</legend>${items}</fieldset>
        <hr>
        <fieldset><legend class="market-type-section">${tr('I’ll shop at', 'Mein Laden')}</legend>
          ${row('main', tr('Supermarket', 'Supermarkt'))}${
      row('corner', tr('Corner shop', 'Laden um die Ecke'))
    }
        </fieldset>
        <hr>
        ${row('notify', tr('Notify me about new items', 'Bei neuen Artikeln benachrichtigen'))}
      </div>
    </div>`;
  }

  function connect(holder, state) {
    const fields = holder.querySelectorAll('input');
    const sync = () => {
      for (const field of fields) {
        const key = field.dataset.key;
        field.checked = field.type === 'radio' ? state.shop === key : state[key];
      }
    };
    for (const field of fields) {
      field.onchange = () => {
        if (field.type === 'radio') state.shop = field.dataset.key;
        else state[field.dataset.key] = field.checked;
        sync();
      };
    }
    sync();
  }
  function compare(holder, extent) {
    holder.innerHTML = choices() + `
    <div class="twins" data-show="${fill}">
      ${
      fills.map((key) =>
        `<figure data-style="${key}"><figcaption>${labels(key)}</figcaption>${trip(key, extent)}</figure>`
      ).join('')
    }
    </div>
    <p class="hint">Try a row, a shop or the switch. Both examples change together.${
      extent === 'sign' ? ' The sign-only theme keeps selected controls yellow.' : ''
    }</p>
    <details>
      <summary>Inspect the Flutter controls</summary>
      <p>These Widgetbook captures use B · Colour on the Pickle theme.</p>
      <div class="twins">
        <figure><figcaption>Keyboard focus</figcaption><img src="${
      resources.native[0]
    }" alt="A blue outline surrounds the entire oat milk row, separate from the tick."></figure>
        <figure><figcaption>German at 200%</figcaption><img src="${
      resources.native[1]
    }" alt="The German labels wrap onto several lines. Each control stays at the end of its row."></figure>
      </div>
    </details>`;
    bind(holder, () => compare(holder, extent));
    connect(holder, values);
  }
  function combined(mix, redraw) {
    mix.innerHTML = choices();
    bind(mix, redraw);
  }
  function preview(holder, option) {
    fill = fills[option];
    holder.querySelector('.twins').dataset.show = fill;
  }
  return { compare, combined, preview };
}
