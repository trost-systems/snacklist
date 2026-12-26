// Distinct export for candidate art. Never include these in the selected kit.
const assert = require('node:assert/strict');
const { Buffer } = require('node:buffer');
const { execFileSync } = require('node:child_process');
const { mkdtempSync, writeFileSync, mkdirSync, rmSync, copyFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const process = require('node:process');
const { chromium } = require('../../../../e2e/node_modules/playwright');

async function raster({svg,size}) {
  const image = new Image(size,size);
  const source = svg.replace('<svg ', '<svg width="' + size + '" height="' + size + '" ');
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(source);
  await image.decode();
  const surface = document.createElement('canvas');
  surface.width = size;
  surface.height = size;
  const context = surface.getContext('2d');
  context.drawImage(image,0,0,size,size);
  const { data } = context.getImageData(0,0,size,size);
  let fill = 0;
  let edge = 0;
  let minX = size;
  let minY = size;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const alpha = data[(y * size + x) * 4 + 3];
      if (!x || !y || x === size - 1 || y === size - 1) edge = Math.max(edge, alpha);
      if (alpha < 128) continue;
      fill++;
      minX = Math.min(minX,x);
      minY = Math.min(minY,y);
      maxX = Math.max(maxX,x);
      maxY = Math.max(maxY,y);
    }
  }
  return {
    depth: fill / (size * size), edge,
    dx: Math.abs(minX + maxX + 1 - size) / (size * 2),
    dy: Math.abs(minY + maxY + 1 - size) / (size * 2),
    encoded: surface.toDataURL('image/png').split(',')[1],
  };
}

async function exportPantry() {
  const { catalogue } = await import('./catalogue.mjs');
  const candidates = catalogue().filter(x => x.candidate);
  const stage = mkdtempSync(join(tmpdir(),'snacklist-pantry-'));
  const options = { cwd:stage, encoding:'utf8' };
  const path = resolve(__dirname,'../../out');
  const output = 'Snacklist-Pantry-Study.zip';
  const files = ['READ-ME.txt','market-pantry.html'];
  const notes = [
    'Snacklist / Candidate drawings for review', '',
    'Open market-pantry.html offline and view at 100%.',
    'Use a 32 px square beside the item name. The complete illustration',
    'fits inside that square. Preserve the ink, colour and clear space.',
    'Use SVG on the web or PNG at the corresponding display density.',
    'Keep reference photos in the same slot instead of adding a second icon.',
    'The red eating apple is a grocery. Use the golden apple to sign the brand.',
    'These drawings are separate from the selected Sprig kit.', '',
  ];
  try {
    copyFileSync(join(path,'market-pantry.html'), join(stage,'market-pantry.html'));
    const clipped = [];
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({offline:true});
      const write = (target, value) => {
        mkdirSync(join(stage, target.split('/')[0]),{recursive:true});
        writeFileSync(join(stage,target),value);
        files.push(target);
      };
      for (const { id, label, svg } of candidates) {
        notes.push([id,...label].join(' · '));
        write('svg/' + id + '.svg',svg);
        for (const size of [32,64,96]) {
          const {depth, edge, dx, dy, encoded} = await page.evaluate(raster,{svg,size});
          console.log(id, size, Math.round(depth * 100), edge, dx.toFixed(2), dy.toFixed(2));
          assert.ok(depth > .16 && depth < .76, 'Check artwork weight for ' + id);
          if (edge) clipped.push([id,size,edge]);
          assert.ok(dx < .1 && dy < .1, 'Check centring on ' + id);
          const bytes = Buffer.from(encoded,'base64');
          assert.equal(bytes.readUInt32BE(16),size);
          assert.equal(bytes.readUInt32BE(20),size);
          write('png-' + size + '/' + id + '.png',bytes);
        }
      }
    } finally {
      await browser.close();
    }
    assert.deepEqual(clipped,[], 'Leave a transparent outside pixel on each side');
    writeFileSync(join(stage,files[0]), notes.join('\n') + '\n');
    execFileSync('zip',['-q','-X',output,...files.sort()],options);
    execFileSync('unzip',['-tq',output],options);
    const entries = execFileSync('unzip',['-Z1',output],options).trim().split('\n');
    assert.deepEqual(entries,files);
    assert.equal(entries.length,50);
    copyFileSync(join(stage,output),join(path,output));
    console.log(output, 'verified', files.length, 'files');
  } finally {
    rmSync(stage,{recursive:true,force:true});
  }
}

exportPantry().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
