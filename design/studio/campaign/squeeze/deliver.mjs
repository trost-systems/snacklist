// Make a portable, offline review. Edited films, raw taps and references
// have different purposes and stay in separate folders.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { out } from '../../lettering/assets.mjs';
import { deliver } from '../../delivery.mjs';
import { copy, cuts, time } from './script.mjs';

const file = name => new URL('./squeeze/'+name,out);
const local = name => new URL(name,import.meta.url);
const description = ['# Alternatives for each format'];
const entries = [
  ['CAPTIONS.md',local('CAPTIONS.md')],
  ['OPEN.html',new URL('market-squeeze.html',out)],
  ['art/tube-and-brush.svg',local('parts.svg')],
  ['art/tooth.svg',local('tooth.svg')],
];
function movie(folder,name,width,height,count) {
  const url = file(name+'.mp4');
  const { streams } = JSON.parse(execFileSync('ffprobe',[
    '-v','error','-show_streams','-of','json',fileURLToPath(url),
  ]));
  assert.equal(streams.length,1);
  const [v] = streams;
  assert.equal(v.width,width);
  assert.equal(v.height,height);
  assert.equal(v.nb_frames,String(count));
  assert.equal(v.avg_frame_rate,time.fps+'/1');
  entries.push([folder+'/'+name+'.mp4',url]);
}
for (const [lang,words] of Object.entries(copy)) {
  const labels = lang==='en' ? ['English','Film','Still'] : ['Deutsch','Film','Titelbild'];
  description.push('## '+labels[0],'**'+labels[1]+'**  \n'+words.description,'**'+labels[2]+'**  \n'+words.still);
  movie('reference','tap-'+lang,1080,1080,120);
  for (const [format,cut] of Object.entries(cuts)) {
    const name = format+'-'+lang;
    const h = cut.height*cut.pixels/cut.width;
    movie('films',name,cut.pixels,h,time.end);
    const poster = file(name+'-poster.png');
    const data = readFileSync(poster);
    assert.equal(data.readUInt32BE(16),cut.pixels);
    assert.equal(data.readUInt32BE(20),h);
    entries.push(['posters/'+name+'.png',poster]);
  }
}
entries.push(['DESCRIPTIONS.md',description.join('\n\n')+'\n']);
entries.push(['README.txt',`
One more squeeze  ·  Einmal geht noch
Snacklist film study  ·  For review only

Open OPEN.html in a browser. Switch language and placement without losing your place.
The page works offline. Use the poster control for a still. The film waits for Play.
The three framings are Feed (1080 × 1350), Vertical (1080 × 1920) and X (1600 × 900).

films/        Silent, 11 seconds, 30 fps. EN and DE in each framing.
posters/      PNG covers with the same names as the films.
reference/    Unannotated four-second clips of a real Flutter widget test.
              The 21 frames of the tap play in order between stills.
              The campaign cuts six frames as the suggestions fold away.
art/          Original SVG sources for the tube, brush and tooth.
CAPTIONS.md   Suggested post copy and a paid placement. No campaign is live.
DESCRIPTIONS.md  Descriptions of the films and stills.

Test data only. The Lemon list is a design preview. Check the current
release, destination, device crops and overlays before publishing.
`.trim()+'\n']);
deliver('Snacklist-Squeeze-Study.zip',entries);
