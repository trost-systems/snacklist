const previews = {
  de: {
    path: '/market/preview-de-cf1734e9a3c7.png',
    alt: 'Snacklist. Öl alle? Auf die Liste. Der letzte Tropfen Olivenöl über einer heißen Pfanne mit Tomaten und Knoblauch.',
  },
  en: {
    path: '/market/preview-en-83bd80e82a43.png',
    alt: 'Snacklist. Last drop? Add it now. The last drop of olive oil hangs over a hot pan of tomatoes and garlic.',
  },
};

const escapeAttribute = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[char],
  );

/** Complete localized image metadata for the launch landing only. */
export function socialPreview({ siteUrl, locale }) {
  if (!Object.hasOwn(previews, locale)) throw new Error(`Unsupported preview locale: ${locale}`);
  const preview = previews[locale];
  const base = new URL(siteUrl);
  if (base.protocol !== 'https:' || base.username || base.password)
    throw new Error('Preview siteUrl must be HTTPS without credentials');
  const url = escapeAttribute(new URL(preview.path, base).href);
  const alt = escapeAttribute(preview.alt);
  return [
    `<meta property="og:image" content="${url}">`,
    '<meta property="og:image:type" content="image/png">',
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    `<meta property="og:image:alt" content="${alt}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:image" content="${url}">`,
    `<meta name="twitter:image:alt" content="${alt}">`,
  ].join('\n');
}
