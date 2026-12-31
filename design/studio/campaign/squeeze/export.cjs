// Exports are local review material. The actual unscaled Quick Add frames
// come from the Flutter test. Reuse the master for a crisp, stationary end.
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { execFileSync } = require('node:child_process');
const { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { resolve, join } = require('node:path');
const process = require('node:process');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../../e2e/node_modules/playwright');
const root = resolve(__dirname,'../../out');
const dist = join(root,'squeeze');
const frames = join(root,'review-frames');
const input = pathToFileURL(join(root,'market-squeeze.html')).href;
const { cuts,time } = JSON.parse(readFileSync(join(dist,'story.json'),'utf8'));
const ffmpeg = (...args) => execFileSync('ffmpeg',[
  '-hide_banner','-nostdin','-loglevel','error','-y',...args,
]);
const only = process.argv.includes('--one');
const real = process.argv.includes('--all-frames');
const filename = (tmp,n) => join(tmp,'frame-'+String(n).padStart(3,'0')+'.png');
const sequence = tmp => join(tmp,'frame-%03d.png');
const bytes = (tmp,n) => readFileSync(filename(tmp,n));
const activeEnd = time.dewdrop+4;

// Compression chunks can vary. Always require identical decoded pixels.
function sameImage(a,b) {
  if (a.equals(b)) return true;
  const pixels = png => execFileSync('magick',['png:-','-depth','8','rgba:-'],{
    input:png,maxBuffer:16*1024*1024,
  });
  return pixels(a).equals(pixels(b));
}

function master(tmp,width,height,paper) {
  const size = Math.min(width,height);
  const back = `color=c=${paper}:s=${width}x${height}:r=30:d=2.4,format=rgb24`;
  const filter = `[0:v]scale=${size}:${size}:flags=lanczos,format=rgba[art];`+
    '[1:v][art]overlay=x=(W-w)/2:y=(H-h)/2:format=rgb,trim=start_frame=4,setpts=PTS-STARTPTS,format=rgb24';
  assert.equal(time.end-time.dewdrop,72);
  ffmpeg('-i',join(__dirname, '../../../brand/market/dewdrop/dewdrop.mov'),'-f','lavfi','-i',back,
    '-filter_complex',filter,'-frames:v',String(time.end-activeEnd),
    '-start_number',String(activeEnd),sequence(tmp));
  const settled = bytes(tmp,time.end-21);
  for (let n=time.end-20;n<time.end;n++) {
    assert(sameImage(bytes(tmp,n),settled),'Dewdrop moved on the hold at '+n);
  }
  assert.equal(settled.readUInt32BE(16),width);
  assert.equal(settled.readUInt32BE(20),height);
}

function inspect(file,width,height,count) {
  const { streams } = JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-of','json',file]));
  assert.equal(streams.length,1,'silent cut');
  const [v] = streams;
  assert.equal(v.width,width);
  assert.equal(v.height,height);
  assert.equal(v.codec_type,'video');
  assert.equal(v.codec_name,'h264');
  assert.equal(v.pix_fmt,'yuv420p');
  assert.equal(v.color_space,'bt709');
  assert.equal(v.avg_frame_rate,time.fps+'/1');
  assert.equal(Number(v.duration),count/time.fps);
  assert.equal(Number(v.nb_frames),count);
  const mp4 = readFileSync(file);
  assert(mp4.indexOf('moov')>0 && mp4.indexOf('moov')<mp4.indexOf('mdat'),'fast start');
}
function encode(tmp,file,width,height,count=time.end,filter='') {
  ffmpeg('-framerate',String(time.fps),'-i',sequence(tmp),'-an','-map_metadata','-1',
    '-vf',filter+'scale=iw:ih:out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709',
    '-c:v','libx264','-preset','medium','-crf','15','-movflags','+faststart',file);
  inspect(file,width,height,count);
}

// Short handles use the idle app before and after the gesture. All 21
// intervening Flutter frames play at capture speed, including the clear
// space while the sheet folds. Keep these in a separate folder in the handoff.
async function proof(page,tmp,language) {
  const sources = await page.evaluate(lang=>{
    const { type,tap,saved } = story.inputs[lang];
    return [type.at(-1),...tap,saved].map(i=>story.images[i]);
  },language);
  assert.equal(sources.length,23);
  const dir = join(tmp,'tap-'+language);
  mkdirSync(dir);
  const prefix = 'data:image/png;base64,';
  for (const [i,url] of sources.entries()) {
    assert(url.startsWith(prefix));
    writeFileSync(filename(dir,i),Buffer.from(url.slice(prefix.length),'base64'));
  }
  const file = join(dist,'tap-'+language+'.mp4');
  encode(dir,file,1080,1080,120,'tpad=start_mode=clone:start=35:stop_mode=clone:stop=62,');
  ffmpeg('-i',file,'-vf',"select='between(n,36,56)',scale=192:192:flags=lanczos,tile=7x3:padding=3:color=0xcfcfce",
    '-frames:v','1',join(frames,'squeeze-'+language+'-tap.png'));
  console.log('tap-'+language+' · 21 consecutive native frames with a still on each side');
}

function review(file,id,width,height) {
  const wide = width>height;
  const short = wide ? 256 : 160;
  function sheet(part,select,columnCount,rowCount,target=short) {
    const h = Math.round(target*height/width);
    const filters = `select='${select}',scale=${target}:${h}:flags=lanczos,tile=${columnCount}x${rowCount}:padding=3:color=0xcfcfce`;
    ffmpeg('-i',file,'-vf',filters,'-frames:v','1',join(frames,'squeeze-'+id+'-'+part+'.png'));
  }
  const main = [0,10,26,31,37,43,59,68,82,103,112,139,161,165,170,182,193,206,
    217,235,257,262,272,283,298,329];
  sheet('story',main.map(n=>'eq(n,'+n+')').join('+'),wide ? 4 : 6,wide ? 7 : 5);
  if (id==='feed-en' || real) {
    for (const [part,start] of [['tube',0],['joke',56],['touch',138],['clean',189],['close',258]]) {
      sheet(part,'between(n,'+start+','+(start+71)+')',wide ? 6 : 9,wide ? 12 : 8,wide ? 192 : 144);
    }
  }
}

async function make(page,tmp,id,width,height) {
  const stem = join(dist,id);
  const snap = async (n,poster=false) => {
    await page.evaluate(([at,still])=>globalThis.squeeze.draw(at,still),[n,poster]);
    const image = await page.screenshot({fullPage:false,omitBackground:false});
    assert.equal(image.readUInt32BE(16),width);
    assert.equal(image.readUInt32BE(20),height);
    return image;
  };
  writeFileSync(stem+'-poster.png',await snap(32,true));
  for (let n=0;n<activeEnd;n++) {
    // At rest every frame is the same. Sample the far end of each hold.
    const still = n>time.hold ? time.hold : -1;
    if (still !== -1 && !real && n<activeEnd-1) {
      copyFileSync(filename(tmp,still),filename(tmp,n));
      continue;
    }
    const png = await snap(n);
    if (still !== -1) assert(sameImage(png,bytes(tmp,still)),'Movement on the final hold of '+id+' at '+n);
    writeFileSync(filename(tmp,n),png);
  }
  const file = stem+'.mp4';
  encode(tmp,file,width,height);
  review(file,id,width,height);
  console.log(`${id} · ${width} × ${height} · ${time.end} frames · 30 fps · video only`);
}

async function render() {
  const {paper} = await import('../../lettering/signatures.mjs');
  const browser = await chromium.launch({args:['--disable-gpu-rasterization']});
  const tmp = mkdtempSync(join(tmpdir(),'snacklist-squeeze-'));
  const errors = [];
  try {
    mkdirSync(frames,{recursive:true});
    for (const [size,format] of Object.entries(cuts)) {
      const {width,height,pixels} = format;
      const pixelHeight = height*pixels/width;
      const page = await browser.newPage({
        viewport:{width,height}, deviceScaleFactor:pixels/width, offline:true,
      });
      page.on('pageerror',err=>errors.push(err.message));
      page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,120));});
      await page.goto(input);
      await page.evaluate(async () => {
        document.documentElement.classList.add('capture');
        await globalThis.ready;
      });
      master(tmp,pixels,pixelHeight,paper);
      for (const lang of ['en','de']) {
        await page.evaluate(([cut,language])=>{
          globalThis.squeeze.mount(cut,language);
        },[size,lang]);
        await make(page,tmp,size+'-'+lang,pixels,pixelHeight);
        if (size==='feed') await proof(page,tmp,lang);
        assert.deepEqual(errors,[]);
        if (only) return;
      }
      await page.close();
    }
  } finally {
    await browser.close();
    rmSync(tmp,{recursive:true,force:true});
  }
}
render().catch(error=>{console.error(error);process.exitCode=1;});
