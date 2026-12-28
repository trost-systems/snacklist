// Public, immutable files from the same package checked by the store jobs.
// Keep the full-size media out of the inbox until the owner opens a listing.
const fields = { name: 'Name', subtitle: 'Subtitle', description: 'Description', keywords: 'Keywords',
  'promotional_text': 'Promotional text', title: 'Title', 'short_description': 'Short description',
  'full_description': 'Full description' };
const groups = { 'iPhone-6.9': 'iPhone 6.9″', 'iPad-13': 'iPad 13″', Preview: 'App preview',
  Phone: 'Phone', 'Tablet-7': '7″ tablet', 'Tablet-10': '10″ tablet', 'Feature-graphic': 'Feature graphic', Icon: 'Play icon' };
const stores = { 'Apple/en-US': 'App Store · English', 'Apple/de-DE': 'App Store · Deutsch',
  'Play/en-US': 'Google Play · English', 'Play/de-DE': 'Google Play · Deutsch' };

function node(tag, value) {
  const item = document.createElement(tag);
  item.textContent = value;
  return item;
}

function contents(index, base, listing) {
  const body = node('div', '');
  body.lang = listing.split('/')[1];
  const copy = index.text[listing];
  const files = index.files.filter(file => file.startsWith(listing + '/'));
  const name = copy.name || copy.title;
  const more = node('details', '');
  more.append(node('summary', 'All listing text'));
  for (const [field, value] of Object.entries(copy)) {
    if (value !== name) more.append(node('strong', fields[field]), node('p', value));
  }
  body.append(node('h3', name), node('p', copy.subtitle || copy.short_description), more);
  for (const [group, label] of Object.entries(groups)) {
    const media = files.filter(path => path.split('/')[2] === group);
    if (!media.length) continue;
    const strip = node('div', '');
    strip.className = 'listing-media';
    strip.dataset.group = group;
    for (const path of media) {
      if (group === 'Preview') {
        const video = document.createElement('video');
        video.poster = base + path + '.png';
        video.controls = true;
        video.playsInline = true;
        video.preload = 'none';
        video.src = base + path;
        video.setAttribute('aria-label', stores[listing] + ' · ' + label);
        const open = node('a', 'Open video ↗');
        open.href = base + path;
        open.target = '_blank';
        open.rel = 'noopener noreferrer';
        strip.append(video, open);
      } else {
        const link = node('a', '');
        link.href = base + path;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        const image = document.createElement('img');
        image.loading = 'lazy';
        image.alt = index.alt[path];
        image.src = link.href;
        link.append(image);
        strip.append(link);
      }
    }
    body.append(node('strong', label), strip);
  }
  return body;
}

export function preview(article, digest) {
  const box = node('details', '');
  box.className = 'listing-preview';
  const summary = node('summary', 'Store listing changes');
  const message = node('p', 'Loading listing text and media…');
  message.className = 'muted';
  box.append(summary, message);
  article.append(box);
  const base = '/assets/store/' + digest + '/';
  const load = async () => {
    if (!/^[a-f0-9]{64}$/.test(digest)) throw new Error();
    const response = await fetch(base + 'index.json', { cache: 'no-store' });
    if (!response.ok) throw new Error();
    const index = await response.json();
    if (index.sha256 !== digest || !Object.keys(stores).every(key => index.text[key] &&
        index.files.some(file => file.startsWith(key + '/'))) ||
        !index.files.every(file => /^(Apple|Play)\/(en-US|de-DE)\/[\w.-]+\/[\w-]+\.ON-HOLD\.(png|mp4)$/.test(file) &&
          (file.endsWith('.mp4') || index.alt[file]))) throw new Error();
    message.textContent = 'German and English copy, screenshots, app previews, Play graphics and icon. Open an image for full size.';
    const choice = document.createElement('select');
    choice.setAttribute('aria-label', 'Store and language');
    for (const [value, label] of Object.entries(stores)) choice.add(new Option(label, value));
    const panel = node('div', '');
    const show = () => panel.replaceChildren(...(box.open ? [contents(index, base, choice.value)] : []));
    choice.onchange = box.ontoggle = show;
    box.append(choice, panel, node('small', 'Listing files · ' + digest.slice(0, 12)));
    show();
    return true;
  };
  return load().catch(() => {
    message.textContent = 'Listing preview unavailable. Refresh before approving.';
    box.open = true;
    return false;
  });
}
