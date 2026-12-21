(async () => {
  const get = id => document.getElementById(id);
  const fields = { headline: 'headline', action: 'action', post: 'linkedin', short: 'x', ad: 'ad', description: 'description' };
  const views = Array.from(document.querySelectorAll('figure'));
  const translated = Array.from(document.querySelectorAll('[data-de]'), el => [el, el.textContent]);
  const labels = Array.from(document.querySelectorAll('[data-aria]'), el => [el, el.getAttribute('aria-label')]);
  const words = structuredClone(kit.texts);
  const language = get('languages');
  const story = get('stories');
  let lang = 'en';
  let id = 'oil';
  const local = (english, german) => lang === 'de' ? german : english;
  const editLabel = () => get('editor').hidden ? local('Edit copy', 'Text ändern') : local('Done', 'Fertig');
  const text = () => words[id][lang];
  const filename = format => ['snacklist', id, format, lang].join('-') + '.png';
  const message = () => text().headline.replaceAll('\n', ' ') + ' ' + text().action;
  const alt = () => message() + ' ' + text().description;
  const captions = () => views.map(({ id: format }) => [
    '## ' + filename(format), text()[format] ?? text().ad,
    '### ' + (lang === 'de' ? 'Alternativtext' : 'Alt text'), alt(),
  ].join('\n\n')).join('\n\n');

  async function decode(source) {
    const image = new Image();
    image.src = source;
    await image.decode();
    return image;
  }

  // The working grid is 360 wide in every format. Render at delivery size,
  // so resizing the gallery or changing the review guides cannot affect PNGs.
  function paint(figure) {
    const canvas = figure.querySelector('canvas');
    const g = canvas.getContext('2d');
    const factor = canvas.width / 360;
    const h = canvas.height / factor;
    const { colors, art, rows } = kit.stories[id];
    const lines = text().headline.split('\n').map(line => line.trim());
    const oil = id === 'oil';
    const boxes = [];
    g.setTransform(factor, 0, 0, factor, 0, 0);
    g.imageSmoothingQuality = 'high';
    function fill(color, x, y, width, height) {
      g.fillStyle = color;
      g.fillRect(x, y, width, height);
    }
    function scene(x, y, scale) {
      g.drawImage(art, x - 80 * scale, y - 180 * scale, 600 * scale, 600 * scale);
    }
    function logo(x, y, width) {
      g.drawImage(get('sprig'), x, y, width, width * .225);
    }
    function row(x, y, scale) {
      // Retain every glyph, the open control and the matched illustration.
      // Only the top rule and blank right margin are outside this crop.
      g.drawImage(rows[lang], 0, 2 * kit.density, 232 * kit.density, 54 * kit.density,
        x, y, 232 * scale, 54 * scale);
    }
    function edge(start, color, side = false) {
      fill(color, 0, side ? 0 : start, side ? start : 360, h);
      const n = side ? 12 : 20;
      const r = (side ? h : 360) / (2 * n);
      for (let i = 0; i < n; i++) {
        const p = r * (2 * i + 1);
        g.beginPath();
        g.arc(side ? start : p, side ? p : start, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    // Fit by visible ink. Never squeeze the letters or shrink until unreadable.
    function set(value, x, y, width, height, max, min) {
      for (let size = max; size >= min; size -= .5) {
        g.font = '800 ' + size + 'px "Bricolage Grotesque"';
        g.letterSpacing = -.01 * size + 'px';
        const measures = value.map(line => g.measureText(line));
        const widest = Math.max(...measures.map(m => m.actualBoundingBoxLeft + m.actualBoundingBoxRight));
        const pitch = Math.max(size * .94, ...measures.slice(1).map((next, i) =>
          measures[i].actualBoundingBoxDescent + next.actualBoundingBoxAscent + 4));
        const top = measures[0].actualBoundingBoxAscent;
        const total = top + pitch * (value.length - 1) + measures.at(-1).actualBoundingBoxDescent;
        if (widest > width || total > height) continue;
        const first = y + (height - total) / 2 + top;
        g.fillStyle = colors['on-cover'];
        for (const [i, line] of value.entries()) {
          const m = measures[i];
          const baseline = first + i * pitch;
          boxes.push([x, baseline - m.actualBoundingBoxAscent,
            x + m.actualBoundingBoxLeft + m.actualBoundingBoxRight, baseline + m.actualBoundingBoxDescent]);
          g.fillText(line, x + m.actualBoundingBoxLeft, baseline);
        }
        return true;
      }
      return false;
    }

    fill(colors.cover, 0, 0, 360, h);
    const action = [text().action.trim()];
    let ok;
    if (figure.id === 'x') {
      if (oil) scene(203.5, 17, .438);
      else scene(164, -1, .54);
      edge(209, colors.highlight, true);
      logo(14, 11, 124);
      // Break a long line near its midpoint when the landscape panel needs two.
      const phrase = lines.join(' ');
      const parts = phrase.split(' ');
      const split = parts.map((_, i) => [parts.slice(0, i).join(' '), parts.slice(i).join(' ')])
        .slice(1).sort((a, b) => Math.max(...a.map(s => s.length)) - Math.max(...b.map(s => s.length)))[0];
      ok = (set([phrase], 16, 48, 177, 52, 41, 28) ||
        (split && set(split, 16, 48, 177, 52, 30, 22))) &&
        set(action, 16, 106, 177, 24, 21, 15);
      row(2, 143, .885);
    } else if (figure.id === 'square') {
      scene(14, -20, .856);
      logo(17, 8, 125);
      ok = set(lines, 18, 43, oil ? 170 : 152, 74, 47, 25) &&
        set(action, 18, 124, oil ? 163 : 155, 21, 20, 15);
      edge(295, colors.highlight);
      row(0, 294, 1.23);
    } else {
      const tall = figure.id === 'vertical';
      // Leave the bottom fifth of the tall file to placement controls.
      const offset = tall ? 63 : 0;
      scene(tall ? -8 : 2, offset - 3, .97);
      logo(18, tall ? 100 : 14, 132);
      ok = set(lines, 20, tall ? 143 : 55, oil ? 178 : 161, tall ? 103 : 120, 67, 29);
      const foot = 357 + offset;
      edge(foot, colors.highlight);
      ok = ok && set(action, 20, foot + 4, tall ? 285 : 312, 23, 24, 16);
      row(0, foot + 30, 1.21);
    }
    // A tall accent on a later line can reach into an earlier one.
    if (!ok || boxes.some((box, i) => i > 0 && box[1] < boxes[i - 1][3] + 1)) return false;
    return true;
  }

  function render() {
    const title = text().headline.split('\n');
    const valid = title.length <= 3 && title.every(line => line.trim()) && text().action.trim();
    const fits = valid && views.map(paint).every(Boolean);
    get('status').textContent = fits ? '' : local(
      'Shorten the headline or action to fit all four sizes. Avoid blank lines.',
      'Kürze die Überschrift oder die Aufforderung, damit sie in alle vier Formate passt. Lass keine Zeile leer.');
    get('gallery').hidden = !fits;
    get('alt').textContent = alt();
    get('alt').lang = lang;
    get('captions').disabled = !fits;
    for (const figure of views) {
      const anchor = figure.querySelector('a');
      anchor.removeAttribute('href');
      if (!fits) continue;
      const canvas = figure.querySelector('canvas');
      canvas.lang = lang;
      canvas.setAttribute('aria-label', alt());
      anchor.download = filename(figure.id);
      anchor.href = canvas.toDataURL('image/png');
    }
  }

  function refresh() {
    document.documentElement.lang = lang;
    document.title = 'Snacklist · ' + local('Social stills', 'Beiträge & Anzeigen');
    for (const [el, english] of translated) el.textContent = local(english, el.dataset.de);
    for (const [el, english] of labels) el.setAttribute('aria-label', local(english, el.dataset.aria));
    get('edit').textContent = editLabel();
    for (const [field, key] of Object.entries(fields)) {
      get(field).value = text()[key];
      get(field).lang = lang;
    }
    for (const button of story.children) button.setAttribute('aria-pressed', button.dataset.id === id);
    for (const button of language.children) button.setAttribute('aria-pressed', button.dataset.lang === lang);
    render();
  }

  function download(name, body, type) {
    const link = document.createElement('a');
    link.download = name;
    link.href = URL.createObjectURL(new Blob([body], { type }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1500);
  }

  get('sprig').src = kit.mark;
  await Promise.all([document.fonts.load('800 64px "Bricolage Grotesque"'),
    document.fonts.load('600 16px Inter'), get('sprig').decode()]);
  for (const item of Object.values(kit.stories)) {
    item.art = await decode(item.art);
    for (const key of Object.keys(item.rows)) item.rows[key] = await decode(item.rows[key]);
  }
  for (const button of story.children) button.onclick = () => {
    id = button.dataset.id;
    refresh();
  };
  for (const button of language.children) button.onclick = () => {
    lang = button.dataset.lang;
    refresh();
  };
  for (const [field, key] of Object.entries(fields)) {
    get(field).oninput = event => {
      text()[key] = event.target.value;
      if (field === 'headline' || field === 'action' || field === 'description') render();
    };
  }
  get('edit').onclick = () => {
    get('editor').hidden = !get('editor').hidden;
    get('edit').setAttribute('aria-expanded', !get('editor').hidden);
    get('edit').textContent = editLabel();
    if (!get('editor').hidden) get('headline').focus();
  };
  get('guide').onclick = () => {
    get('inset').hidden = !get('inset').hidden;
    get('guide').setAttribute('aria-pressed', !get('inset').hidden);
    if (!get('inset').hidden) get('vertical').scrollIntoView({ block: 'nearest' });
  };
  get('reset').onclick = () => {
    words[id][lang] = structuredClone(kit.texts[id][lang]);
    refresh();
  };
  get('save').onclick = () => download('copy.json', JSON.stringify(words, null, 2) + '\n', 'application/json');
  get('captions').onclick = () => download('snacklist-' + id + '-' + lang + '.md', captions() + '\n', 'text/markdown');
  refresh();
  document.body.dataset.ready = '';
})().catch(error => {
  document.getElementById('status').textContent = 'The artwork could not load. Reopen this file in a current browser.';
  throw error;
});
