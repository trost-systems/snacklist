// A 30 fps drawing that can be scrubbed in either direction. All offsets are
// in the native 360 px list space. The end mark uses the shared Orchard clock.
(() => {
  const { cuts, colors, paper, inputs, time } = story;
  const ink = colors['on-cover'];
  const sky = colors.cover;
  const tile = colors.paper;
  const apple = globalThis.makeApple(story.orchard);
  const { lettering } = globalThis.makeLift(story.orchard);
  const root = document.getElementById('screen');
  const get = id => document.getElementById(id);
  const attr = (node,key,value) => node.setAttribute(key,String(value));
  const move = (node,str) => attr(node,'transform',str);
  const fade = (node,value) => attr(node,'opacity',value);
  const show = (node,visible) => {node.style.display = visible ? '' : 'none';};
  const shift = (x,y) => `translate(${x} ${y})`;
  const phase = (f,a,b) => Math.min(1,Math.max(0,(f-a)/(b-a)));
  const ease = (f,a,b) => {
    const p = phase(f,a,b);
    return p*p*(3-2*p);
  };
  const arc = (f,a,b) => 1 - (1-phase(f,a,b)) ** 3;
  const wink = (f,a) => ease(f,a,a+3) - ease(f,a+4,a+7);
  const around = (x,y,size) => shift(x,y)+' scale('+size+') '+shift(-x,-y);
  const box = (x,y,w,h,fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
  const text = (value,x,y,size,center = false) =>
    `<text x="${x}" y="${y}" class="headline" font-size="${size}" text-anchor="${center ? 'middle':'start'}">${value}</text>`;
  const words = (value,x,y,size) => value.map((s,i) => text(s,x,y+i*size*.99,size)).join('');
  const pic = (ref,x,y,w,h) => `<image href="${ref}" x="${x}" y="${y}" width="${w}" height="${h}"/>`;
  const paint = inner => `<g stroke="${ink}" stroke-width="4.65" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
  const scallops = (count,fill) => `<g fill="${fill}">` +
    Array.from({length:count},(_,i) => `<circle cx="${i*18+9}" cy="0" r="9.05"/>`).join('') + '</g>';
  const band = (y,rows,color = tile) => `<g transform="translate(0 ${y})">`+
    Array.from({length:rows*10},(_,i)=>box(
      (i%10)*36+Math.floor(i/10)%2*18,18*Math.floor(i/10),18.1,18.1,color)).join('')+'</g>';

  let data;
  let frame = null;
  let current;
  let held = false;
  let mounted;
  const photo = id => {
    if (frame === id) return;
    if (frame !== null) show(get('frame-'+frame),false);
    show(get('frame-'+id),true);
    frame = id;
  };

  const foam = paint(`
    <path d="M-39 1Q-47 -12 -32 -11Q-26 -21 -16 -12Q-10 -25 4 -14Q12 -25 19 -12Q36 -18 36 -6Q48 -8 42 5L-39 6Z" fill="#fffdf3" stroke-width="2.8"/>
    <path d="M-27 -5Q-21 -12 -14 -6M12 -5Q19 -12 28 -4" stroke="#abd3ff" stroke-width="3"/>`);
  function mount(size,language) {
    if (mounted === size+'-'+language) return;
    const { width:w,height:h } = cuts[size];
    const wide = size === 'x';
    const tall = size === 'vertical';
    const de = language === 'de';
    const copy = story.copy[language];
    const input = inputs[language];
    const [left,top,rowWidth,rowHeight] = input.point.row;
    const sheets = [...new Set([...input.type,...input.tap,input.saved])];
    const closingSize = Math.min(w,h);
    mounted = size+'-'+language;
    data = { h,w,wide,tall,copy,input,de };
    frame = null;
    current = null;
    held = false;
    root.style.aspectRatio = w+' / '+h;
    root.dataset.size = size;
    root.lang = language;
    // In the wide cut the artwork runs up to the scalloped edge. Let the
    // person read the same two lines at the left before looking across.
    const partition = wide ? box(0,0,292,h,paper)+
      `<g transform="translate(291 0) rotate(90)">${scallops(20,paper)}</g>` : '';
    const clean = `
        <g id="clean">
          <g id="thanks">${paint(story.tooth)}</g>
          <g id="foam">${foam}</g>
          <g id="brushing" stroke="${ink}" stroke-width="4.65" fill="none" stroke-linecap="round" stroke-linejoin="round"></g>
        </g>`;
    // The wide frame has room above the store, where the toolbar used to
    // be. Give the tooth that space and keep the real list row stationary.
    const returnShot = wide ? `
      <svg id="return" x="0" y="0" width="640" height="154" overflow="hidden">
        ${box(0,0,640,154,sky)}
        ${partition}
        ${words(copy.next,26,70,42)}
        <g transform="translate(640 0) scale(-1 1)">${clean}</g>
      </svg>` : '';
    root.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"
        viewBox="0 0 ${w} ${h}" fill="${ink}">
      ${box(0,0,w,h,sky)}
      <g id="intro">
        <g id="sink">${paint(story.parts)}</g>
        <g id="pal">${paint(story.tooth)}</g>
        ${partition}
        <g id="first"></g>
        <g id="poster">
          ${wide ? '' : box(0,h-(tall?194:100),360,196,tile)}
          ${wide ? '' : `<g transform="translate(0 ${h-(tall?194:100)})">${scallops(20,tile)}</g>`}
          ${wide ? pic(story.mark,28,30,170,39) : pic(story.compact,20,tall?76:20,136,31)}
          <g id="line"></g>
          ${tall ? band(h-72,4,sky):''}
        </g>
        ${wide ? '' : `<g id="tiles">${band(h-(tall ? 90 : 36),tall ? 5 : 2)}</g>`}
      </g>
      <g id="shop">
        ${box(0,0,w,h,sky)}
        <rect id="paper" width="${w}" height="${h}" fill="${paper}"/>
        ${tall ? band(0,3,sky)+band(h-90,5):''}
        ${wide ? '' : clean}
        <g id="title"></g>
        <svg id="window" x="0" y="0" width="360" height="360" overflow="hidden"><g id="phone">
          ${sheets.map(i=>`<g id="frame-${i}" style="display:none">${pic(story.images[i],0,0,360,360)}</g>`).join('')}
          <rect id="guide" x="${left+1.5}" y="${top+1.5}" width="${rowWidth-3}" height="${rowHeight-3}" rx="7"
            fill="${colors.cover}" fill-opacity=".12" stroke="${colors.focus}" stroke-width="2.8"/>
          <g id="touch" transform="translate(${input.point.x} ${input.point.y})">
            <circle id="ripple" r="13" fill="none" stroke="${ink}" stroke-width="1.75"/>
            <circle id="finger" r="11" fill="${ink}" stroke="white" stroke-width="2.5"/>
          </g>
        </g></svg>
        ${returnShot}
      </g>
      <g id="end">
        ${box(0,0,w,h,paper)}
        <g id="apple" transform="translate(${(w-closingSize)/2} ${(h-closingSize)/2}) scale(${closingSize/256})"></g>
      </g>
    </svg>`;
    for (const id of ['brush','tube','effort','emphasis','bead']) {
      get('sink').querySelector('[data-art="'+id+'"]').id=id;
    }
    const secondBrush = get('brush').cloneNode(true);
    secondBrush.removeAttribute('id');
    get('brushing').appendChild(secondBrush);
    get('line').innerHTML = posterCaption();
  }
  function posterCaption() {
    const { tall, wide, input,copy } = data;
    const top = wide ? 227 : tall ? 446 : 350;
    const scale = wide ? 1.1 : 1;
    const crop = wide ? 240 : 360;
    const x = wide ? 18 : 0; // Keep room for the vertical scalloped edge.
    const y = top + (wide ? 34 : 43);
    return text(copy.now,wide ? 28 : 20,top+24,wide ? 24 : 23)+
      `<svg x="${x}" y="${y}" width="${crop*scale}" height="${53*scale}" viewBox="0 123 ${crop} 53" overflow="hidden">
        ${pic(story.images[input.saved],0,0,360,360)}
      </svg>`;
  }

  // The sleeve creases inward at the mint band. The neck never scales.
  // The two folds close around the same fixed centre line as the eyes.
  function effort(s) {
    const select = key => get('tube').querySelector('[data-part="'+key+'"]');
    const left = -63+6*s;
    const right = 65-7*s;
    const high = -104+7*s;
    const pinch = 12*s;
    const d = `M-27 -25L-44 -37Q${left} -44 ${left} -59L${left-2} ${high}
      L${-49+pinch} ${-116+9*s}L${-68+pinch} ${-135+15*s}
      L${-47+pinch/2} ${-144+16*s}L-55 ${-158+19*s}
      Q0 ${-148+20*s} 56 ${-159+19*s}
      L${52-pinch} ${-141+16*s}L${68-pinch} ${-128+14*s}
      L${46-pinch} ${-115+12*s}L${right} ${-95+6*s}L${right-3} -55
      Q61 -44 45 -37L27 -25Z`;
    attr(get('tube').querySelector('[data-tube=outline]'),'d',d);
    attr(get('tube').querySelector('[data-tube=stripe]'),'d',
      `M${left-2} ${high}Q-18 ${-106+6*s} 21 ${-94+5*s}Q41 ${-89+3*s} ${right} ${-91+4*s}
      L${right-3} -56Q${right-3} -50 ${right-7} -47Q29 -46 -13 -57Q-40 -62 ${left} -59Z`);
    move(select('roll'),shift(0,19*s)+' rotate('+(-4*s)+' 0 -151)');
    move(select('face'),shift(-2*s,-79+4*s)+' rotate('+(10+2*s)+') scale('+(1-.09*s)+','+(1-.12*s)+')');
    attr(select('mouth'),'ry',7.4-3.8*s);
    attr(select('mouth'),'rx',5.5+2.3*s);
    const folds = get('tube').querySelector('[data-tube=folds]');
    move(folds,shift(-1*s,15*s)+' scale('+(1-.19*s)+',1)');
    move(get('tube').querySelector('[data-tube=shadow]'),
      shift(-7*s,-39)+' scale('+(1-.2*s)+','+(1-.17*s)+') translate(0 39)');
  }

  // Grow one bead from the nozzle, release it under gravity, then compress
  // once at the bristles. The brush flexes there before the cut.
  function squeeze(f) {
    const first = ease(f,0,10)-ease(f,10,17);
    const last = ease(f,16,30)-ease(f,31,44);
    const pressure = .68*first+last;
    const up = arc(f,30,51);
    const x = 249-6*pressure+17*up;
    const y = 172+4*pressure-22*up;
    const angle = 23-5*first+3*last+6*up;
    move(get('tube'),shift(x,y)+' rotate('+angle+')');
    effort(pressure);
    const rays = get('effort');
    fade(rays,pressure);
    move(rays,shift(x-249,y-172));
    const drop = phase(f,30,39);
    const squash = ease(f,38,40)-ease(f,40,44);
    const settle = ease(f,39,47);
    const scaleX = .58+.25*ease(f,0,14)+.13*ease(f,17,30)+.33*squash+.14*settle;
    const scaleY = .57+.23*ease(f,0,14)+.21*ease(f,17,30)-.36*squash-.22*settle;
    const beadX = f < 30 ? x-5*scaleY : 238-6*drop;
    const beadY = f < 30 ? y+10*scaleY : 186+21*drop*drop+2*settle+6*squash;
    move(get('bead'),shift(beadX,beadY)+` rotate(${(1-drop)*15}) scale(${scaleX} ${scaleY})`);
    move(get('brush'),shift(0,2.4*squash)+' rotate('+(.6*squash)+' 205 243)');
    fade(get('emphasis'),ease(f,39,43));
    move(get('emphasis'),shift(beadX-244,beadY-196));
  }
  function pleased(node,local,shine=local) {
    const part = key => node.querySelector('[data-part="'+key+'"]');
    const blink = wink(local,16);
    const greet = arc(local,0,13);
    const bounce = Math.sin(Math.PI * phase(local,5,21));
    const jump = (1-greet)*9 - 5*bounce;
    const tooth = node.querySelector('[data-art=tooth]');
    move(tooth,shift(0,jump)+' rotate('+(-6-4*bounce)+' 79 90)');
    move(part('delight'),shift(2*bounce,bounce+3)+' translate(0 60) scale(1 '+(1-.42*blink)+') translate(0 -60)');
    for (const eye of part('delight').children) {
      if (eye.tagName==='ellipse') attr(eye,'ry',9.3-7.5*blink);
    }
    const a = arc(shine,4,14);
    const b = arc(shine,8,18);
    move(part('spark'),around(130,24,.01+a));
    move(part('shine'),around(146,56,.01+b));
    fade(part('hello'),ease(local,3,7)*(1-ease(local,25,32)));
  }

  function intro(f,poster) {
    const { tall,wide,de,copy } = data;
    const gag = !poster && f >= time.joke;
    const local = Math.max(0,f-time.joke);
    const sink = get('sink');
    const pal = get('pal');
    show(get('poster'),poster);
    if (!wide) show(get('tiles'),!poster);
    show(pal,gag);
    show(get('tube'),!gag);
    show(get('effort'),!gag);
    show(get('emphasis'),!gag);
    squeeze(poster ? 32 : Math.min(f,56));
    const step = poster ? 'cover' : gag ? 'punch' : 'hook';
    if (gag) {
      const zoom = (wide ? 1.63 : 1.44)+.07*arc(local,0,13);
      const tx = wide ? 472 : 224;
      const ty = wide ? 205 : tall ? 366 : 255;
      move(sink,shift(tx,ty)+' scale('+zoom+') translate(-232 -220)');
      const right = wide ? 464 : 254;
      move(pal,shift(right,ty-(wide ? 110 : 104))+' rotate(11) scale('+(wide ? .96 : .94)+') translate(-78 -88)');
      pleased(pal,local);
    } else {
      const dy = wide ? 0 : tall ? (poster ? 97 : 106) : poster ? 2 : 53;
      move(sink,shift(wide ? 285:0,dy));
    }
    if (current !== step) {
      const size = wide ? (gag ? 43 : 47) : gag ? (de ? 33 : 35) : (de ? 36 : 39);
      const ty = wide ? (poster ? 132 : 168) : tall ? (poster ? 173 : 185) : (poster ? 108 : 137);
      get('first').innerHTML = words(copy[step],wide ? 26 : 20,gag && !wide ? (tall ? 131 : 57) : ty,size);
      current = step;
    }
  }

  function shopping(f) {
    const { wide,tall,de,copy,input } = data;
    const shiftUp = arc(f,time.shift,time.shift+19);
    const settled = !wide && f >= time.shift+10;
    const step = settled ? 'after' : 'act';
    if (current !== step) {
      get('title').innerHTML = settled
        ? text(copy.next.join(' '),wide ? 320 : 180,wide ? 43 : tall ? 142 : 59,de ? 30 : 35,true)
        : text(copy.action,wide ? 320 : 180,wide ? 43 : tall ? 142 : 59,de ? 26 : 34,true);
      current = step;
    }
    fade(get('title'),1-ease(f,time.shift,time.shift+9)+ease(f,time.shift+10,time.shift+18));
    // The close-up replaces controls, never the item, store or checkbox.
    const clean = get('clean');
    show(wide ? get('return') : clean,f >= time.shift);
    if (f >= time.shift) {
      const t = Math.min(f-time.shift,52);
      const start = wide ? -8 : tall ? 366 : 277;
      const spin = t < 10 || t >= 36 ? 0 : Math.sin((t-10)*Math.PI*4/26);
      const finish = ease(t,33,49);
      const scrub = 13*spin;
      move(clean,shift(0,start+(wide ? 0 : 177*(1-shiftUp))));
      move(get('thanks'),shift(230+1.6*spin+12*finish,92-3*finish)+' scale(.86) translate(-79 -84)');
      pleased(get('thanks'),t-4,t-32);
      move(get('brushing'),shift(216+scrub-69*(1-shiftUp)-99*finish,94+2.6*spin+9*finish)+' rotate('+(-3+2*spin-5*finish)+') scale(.93) translate(-232 -220)');
      const puff = ease(t,1,16)*(1-ease(t,33,43));
      move(get('foam'),shift(225+4*spin-69*finish,94)+' scale('+puff+')');
    }
    const count = input.type.length;
    const i = Math.floor(phase(f,time.enter,time.enter+28)*(count-1));
    // A six-frame cut on release skips the empty top of the folding
    // sheet. Keep all 21 source frames in the unannotated proof.
    const real = f-time.press + (f>=time.release ? time.trim : 0);
    const index = f < time.press ? input.type[i] : input.tap[real] ?? input.saved;
    photo(index);
    const y = wide ? 64 : tall ? 174 : 90;
    const scale = wide ? 1.5 : 1;
    const port = get('window');
    attr(get('paper'),'height',y);
    attr(port,'x',wide ? 50 : 0);
    attr(port,'y',y);
    attr(port,'width',360*scale);
    attr(port,'height',wide ? 296 : 360-176*shiftUp);
    move(get('phone'),'scale('+scale+')');
    const touch = ease(f,time.press-7,time.press)*(1-ease(f,time.release-3,time.release));
    fade(get('guide'),ease(f,time.press-13,time.press-6)*(1-ease(f,time.release-3,time.release)));
    const press = ease(f,time.press-2,time.press+1);
    const ripple = phase(f,time.press-1,time.release);
    fade(get('touch'),touch);
    attr(get('finger'),'r',12-4*press);
    attr(get('ripple'),'r',12+18*ripple);
    fade(get('ripple'),1-ripple);
  }

  function close(f) {
    const pose = Math.min(f-time.orchard,50);
    if (current!==pose) {
      get('apple').innerHTML = apple(pose)+lettering(pose,'apple','sprig');
      current = pose;
    }
  }

  function draw(f,poster=false) {
    if (!Number.isInteger(f) || f < 0 || f >= time.end) throw Error('Invalid frame');
    const first = poster || f < time.enter;
    const last = !poster && f >= time.orchard+4;
    // Freeze the drawing during its hold. Rewriting the same transforms at
    // 30 fps needlessly invalidates the compositor's cached paint.
    const holding = !poster && f >= time.hold && !last;
    if (held && holding) return;
    held = holding;
    show(get('intro'),first);
    show(get('shop'),!first && !last);
    show(get('end'),last);
    if (first) intro(f,poster);
    else if (!last) shopping(f);
    else close(f);
  }

  // Decode the recordings once before the playback button is available.
  const decode = async () => {
    await Promise.all(story.images.map(src => {
      const image = new Image();
      image.src = src;
      return image.decode();
    }));
    await document.fonts.load('800 34px "Bricolage Grotesque"');
    await document.fonts.ready;
  };
  globalThis.squeeze = { mount, draw, decode, time, cuts };
})();
