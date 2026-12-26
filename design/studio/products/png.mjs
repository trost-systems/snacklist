// Runs in the offline reviewer and in the local Playwright export.
// Rasterise the vector at its destination size. Never enlarge an app tile.
export async function productPng(svg, size = 384) {
  const sized = svg.replace(/<svg\b[^>]*>/, (s) =>
    s.replace(/\s(width|height)="[^"]*"/g, '')
      .replace('<svg', '<svg width="' + size + '" height="' + size + '"'));
  const image = new Image(size, size);
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sized);
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, size, size);
  const bytes = context.getImageData(0, 0, size, size).data;
  let fill = 0;
  for (let i = 3; i < bytes.length; i += 4) {
    if (!bytes[i]) continue;
    const pos = (i - 3) / 4;
    if (pos < size || pos >= size * (size - 1) || pos % size === 0 || pos % size === size - 1) {
      throw Error('Drawing touches PNG edge');
    }
    fill++;
  }
  if (fill < size * size * .1) throw Error('Check sparse or empty PNG');
  return canvas.toDataURL('image/png').split(',')[1];
}
