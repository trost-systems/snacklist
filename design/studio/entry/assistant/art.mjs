import { readFileSync } from 'node:fs';

export function connection(tomato) {
  return readFileSync(new URL('connection.svg', import.meta.url), 'utf8')
    .replace('<!--TOMATO-->', () => tomato.replace(/<svg [^>]+>/, '<g>').replace('</svg>', '</g>'));
}
