const process = require('node:process');
// Use the very same demo actions and timings as the interactive review.
// Only the temporary copy has a controllable clock for film.mjs.
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const out = path.resolve(__dirname, '../out');
const film = path.resolve(__dirname, '../../../.claude/skills/snacklist-ui-craft/film.mjs');
const source = fs.readFileSync(path.join(out, 'quick-add-focus.html'), 'utf8');
if (!source.includes('data-product-art')) throw Error('Rebuild Quick Add with product artwork before filming');
const movie = path.join(out, 'quick-add-focus-film.html');
const clock = `
let events;
let frameTime = 0;
const starts = new Map();
function stepTo(t) {
  for (const [a,start] of starts) {
    if(t-start>=a.effect.getComputedTiming().endTime) {
      a.finish();
      starts.delete(a);
    } else a.currentTime=t-start;
  }
  frameTime = t;
}
window.scene = {
  seek(t) {
    if (!events || t<frameTime) {
      playing = {};
      startAt('empty');
      events=demoPlan();
      starts.clear();
    }
    while(events.length && events[0].time<=t) {
      const evt=events.shift();
      stepTo(evt.time);
      evt.action();
      for(const a of document.getAnimations()){
        if(!starts.has(a) && a.playState!=='finished'){
          a.pause();
          starts.set(a,frameTime);
        }
      }
    }
    stepTo(t);
    const missing = screen().querySelector('.print:not([data-product-art]):not([data-entry-draft])');
    if (missing) throw Error('Frame ' + t + ' needs a drawing for ' + missing.parentElement.textContent);
  }
};
`;
const run = (name, args) =>
  execFileSync(process.execPath, [
    film,
    movie,
    '--width',
    '358',
    '--height',
    '850',
    '--select',
    '.device',
    '--out',
    path.join(out, name),
    ...args,
  ], { stdio: 'inherit' });
try {
  fs.writeFileSync(movie, source.replace('</script>', '\n' + clock + '</script>'));
  if (process.argv.includes('--video')) run('quick-add-focus', ['--video', '12', '--fps', '30']);
  else {
    run('focus-review', [
      '--scale',
      '1',
      '--from',
      '0',
      '--every',
      '750',
      '--count',
      '16',
      '--cols',
      '4',
    ]);
    run('focus-add', ['--scale', '1', '--from', '3840', '--every', '50', '--count', '8', '--cols', '4']);
    run('focus-match', [
      '--scale',
      '1',
      '--from',
      '7910',
      '--every',
      '50',
      '--count',
      '8',
      '--cols',
      '4',
    ]);
    run('focus-close', [
      '--scale',
      '1',
      '--from',
      '10260',
      '--every',
      '50',
      '--count',
      '8',
      '--cols',
      '4',
    ]);
  }
} finally {
  fs.rmSync(movie, { force: true });
}
