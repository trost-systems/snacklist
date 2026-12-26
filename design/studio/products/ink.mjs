// Sketch in a square of 48 units. At list size the pen becomes 1⅔ px.
// Leave at least two units of paper on all sides, including after a turn.
export const ink = '#29151c';
export const paper = '#fffbee';
export const cream = '#fff0ba';
export const straw = '#ffdb72';
export const gold = '#ffb536';
export const orange = '#ff8845';
export const red = '#ff553c';
export const coral = '#ff7375';
export const pink = '#ff99b8';
export const blush = '#ffd2ca';
export const berry = '#bf3964';
export const plum = '#81437a';
export const violet = '#b695f5';
export const lavender = '#dfccff';
export const blue = '#7dabef';
export const navy = '#536dbb';
export const steel = '#9babbc';
export const sky = '#ade5f7';
export const snow = '#e3f6ff';
export const teal = '#339b98';
export const mint = '#85e5c4';
export const leaf = '#a4d458';
export const lime = '#c9ec7d';
export const green = '#56964b';
export const olive = '#82954e';
export const wood = '#de9955';
export const tan = '#f6c488';
export const brown = '#965532';
export const cocoa = '#663b36';
export const rust = '#cd5633';
export const grey = '#d1d6db';
export const slate = '#5c5663';

// Only geometry and paint. The drawings ship without words, fonts or external resources.
function paint(fill, width) {
  return (fill ? ' fill="' + fill + '"' : '') +
    (width === 0 ? ' stroke="none"' : width ? ' stroke-width="' + width + '"' : '');
}
export function path(d, fill, width) {
  return '<path d="' + d + '"' + paint(fill, width) + '/>';
}
export function line(d, colour = ink, width = 2.2) {
  return '<path d="' + d + '" stroke="' + colour + '" stroke-width="' + width + '" fill="none"/>';
}
export function box(x, y, w, h, r, fill, width) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${paint(fill, width)}/>`;
}
export function oval(x, y, rx, ry, fill, width) {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${paint(fill, width)}/>`;
}
export function dot(x, y, r = 1.45, fill = ink, width = 0) {
  return oval(x, y, r, r, fill, width);
}
export function dots(points, radius, colour, width) {
  return points.map(([x, y]) => dot(x, y, radius, colour, width)).join('');
}
export function group(transform, body) {
  return '<g transform="' + transform + '">' + body + '</g>';
}
export function turn(angle, body, x = 24, y = 24) {
  return angle ? group(`rotate(${angle} ${x} ${y})`, body) : body;
}
// Place a complete sketch at a new centre for a bunch, label, bundle or pair.
export function at(x, y, scale, body, tilt = 0) {
  return group(`translate(${x} ${y}) rotate(${tilt}) scale(${scale}) translate(-24 -24)`, body);
}
export function mirror(body) {
  return group('translate(48) scale(-1 1)', body);
}
export function draw(body, angle = 0) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" ' +
    'fill="none" stroke="' + ink +
    '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
    turn(angle, body) + '</svg>';
}
