// The studio embeds this function directly into its offline HTML. Keep it
// self contained. The pattern strings also feed the generated Flutter table.
export function productNames(index = new Map()) {
  const quantity = String.raw`^\d+(?:[.,]\d+)?(?:[x×]\s*|\s*(?:[x×]|k?g|ml|l|lb|oz)?\s+)`;
  const packSize = String.raw`\s+\d+(?:[.,]\d+)?\s*(?:g|kg|ml|l|lb|oz)$`;
  const separator = String.raw`[\s‐‑–—-]+`;
  const alternatives = String.raw`\s*(?:[+/;&]|\b(?:or|oder|and|und)\b)\s*`;
  const prefix = new RegExp(quantity, 'u');
  const suffix = new RegExp(packSize, 'u');
  const spaces = new RegExp(separator, 'gu');
  const alternative = new RegExp(alternatives, 'u');

  function fold(name) {
    return name.trim().toLowerCase()
      .replaceAll('a\u0308', 'ae').replaceAll('o\u0308', 'oe').replaceAll('u\u0308', 'ue')
      .replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss')
      .replace(spaces, ' ');
  }

  function withoutAmount(key) {
    return key.replace(prefix, '').replace(suffix, '');
  }

  function simple(key) {
    const bare = key.replace(prefix, '');
    return index.get(key) ?? index.get(bare) ?? index.get(bare.replace(suffix, ''));
  }

  function lookup(name, { allowDetails = true } = {}) {
    const key = fold(name);
    const exact = simple(key);
    if (exact || !allowDetails || !key.includes(', ')) return exact;
    // A comma can introduce a note or start a second item. Never use
    // one product to stand for two known items. Keep decimal commas.
    const [title, ...notes] = key.split(', ');
    if (notes.some((note) => simple(note) || note.split(alternative).some(simple))) return;
    return simple(title);
  }
  return { quantity, packSize, separator, alternatives, fold, lookup, withoutAmount };
}
