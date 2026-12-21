import { readFileSync, writeFileSync } from 'node:fs';

// Embed the player, motion and scores so the reviewer can listen offline.
export function writePlayer(destination, poster, pack, template = 'connection.html') {
  const lib = (name) => readFileSync('node_modules/lottie-web/' + name, 'utf8');
  const player = '/* ' + lib('LICENSE.md') + ' */\n' + lib('build/player/lottie_light.min.js');
  const html = readFileSync(template, 'utf8')
    .replace('POSTER_DATA', () => readFileSync(poster, 'base64'))
    .replace('/* LOTTIE_PLAYER */', () => player)
    .replace('STUDY_DATA', () => JSON.stringify(pack));
  writeFileSync(destination, html);
}
