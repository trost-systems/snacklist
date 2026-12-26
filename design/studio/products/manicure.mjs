import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  green,
  grey,
  lavender,
  leaf,
  line,
  mint,
  mirror,
  navy,
  orange,
  oval,
  paper,
  path,
  pink,
  red,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  violet,
  wood,
} from './ink.mjs';

import { drop, flask, flower, heart, shine, stars } from './vessels.mjs';
import { leafPair } from './bath.mjs';
import { careTube, vial } from './skincare.mjs';
const polish = (shade, lid) =>
  box(11, 19, 26, 24, 6, shade) + box(17, 5, 14, 16, 2, lid) + line('M17 25v10', paper, 3.2);
const groomingShears = (handle, tip) =>
  oval(15, 35, 6.6, 8, handle) + oval(33, 35, 6.6, 8, handle) +
  path(tip, steel) + mirror(path(tip, steel)) + dot(24, 22, 2.4, paper, 2);
const cutter = (shade, wide) =>
  path('M17 14 14 5q16 4 17 20l5 15-6 2-11-24Z', steel) +
  mirror(path('M17 14 14 5q16 4 17 20l5 15-6 2-11-24Z', steel)) +
  box(11, 25, 7, wide, 3, shade) + box(30, 25, 7, wide, 3, shade) + dot(24, 19, 3, steel, 2.1);
const file = (main, tip) =>
  box(16, 4, 16, 39, 7, main) + box(16, 28, 16, 15, 6, tip) +
  line('M20 14l7-4m-7 11 8-5', slate, 2.4);
const falseNail = (shade) =>
  path('M12 41 10 21Q8 5 24 5q16 0 14 16l-2 20Z', shade, 3.4) +
  path('M11 18Q24 6 37 18q-2-14-13-13T11 18Z', paper, 2.8);
const tips = (hue, lighter) =>
  at(16, 23, .71, falseNail(hue), -22) + at(32, 23, .68, falseNail(lighter), 21);
const nailKit = (shade) =>
  box(6, 7, 36, 35, 5, shade) + line('M24 7v35') +
  at(15, 24, .6, file(steel, grey)) + at(33, 24, .52, cutter(paper, 12));
const nailPlate = box(8, 7, 32, 34, 4, paper) +
  Array.from(
    { length: 6 },
    (_, i) =>
      at(16 + 15 * (i % 2), 14 + 10 * Math.floor(i / 2), .19, i % 2 ? heart(coral) : stars(violet)),
  ).join('');
const tweezer = (shade) => path('M20 5h8l8 34-7 4-5-27-5 27-7-4Z', shade) + line('M15 33l5 1m9 0 5-1');
export const manicure = [
  [
    'nail-polish',
    'nagellack|nail polish|nagelfarbe|lack nägel|nagellack rot|nail varnish|red nail polish|nagellacke',
    polish(red, slate),
    -12,
  ],
  [
    'nail-remover',
    'nagellackentferner|nail polish remover|entferner|nagellack entferner|nagellackentferner acetonfrei|nail varnish remover|acetone',
    flask(pink, blush, at(24, 24, .9, falseNail(coral))),
    9,
  ],
  [
    'nail-oil',
    'nagelöl|nail oil|nagelpflegeöl|nagel öl|nail treatment oil',
    vial(straw, wood) + at(24, 31, .46, drop(orange)),
    10,
  ],
  [
    'cuticle-oil',
    'nagelhautöl|cuticle oil|nagelhaut|nagelhaut öl|nagelhautentferner|cuticle care',
    polish(tan, paper) + at(28, 32, .37, leafPair),
    -13,
  ],
  [
    'nail-care',
    'nagelpflege|nail care|nagelcreme|nagelpflegecreme|nail cream',
    careTube(blush, pink, falseNail(coral), 13),
  ],
  [
    'nail-hardener',
    'nagelhärter|nail hardener|nagelhärter lack|nail strengthener',
    polish(sky, navy) + at(28, 31, .39, shine(straw)),
    7,
  ],
  [
    'nail-white',
    'nagelweiß|nail whitener|nagelweissstift|nagelweißstift|white nail pencil',
    box(18, 14, 12, 29, 3, paper) + path('M18 14 24 4l6 10Z', cream) + box(17, 33, 14, 9, 2, sky),
    32,
  ],
  ['nail-file', 'nagelfeile|nail file|nagelfeilen|nail files|fingernagelfeile', file(steel, pink), 34],
  [
    'glass-file',
    'glasfeile|glass nail file|glasnagelfeile|glass file',
    box(17, 4, 14, 39, 6, sky) + path('M17 17H31v19q-6 13-14 0Z', snow) +
    line('M20 25l8-5m-8 12 8-5', blue, 2.8),
    25,
  ],
  [
    'emery-board',
    'sandblattfeile|emery board|sandblattfeilen|sandfeile|emery boards',
    box(16, 5, 16, 38, 7, tan) +
    dots([[22, 12], [26, 17], [21, 23], [27, 27], [21, 32], [25, 37]], 1.8, brown),
    -31,
  ],
  [
    'foot-file',
    'hornhautfeile|foot file|fußfeile|fussfeile|hornhautraspel|fußraspel|pedicure file|callus file',
    box(19, 19, 10, 24, 5, mint) + box(12, 4, 24, 25, 10, mint) + box(16, 8, 16, 17, 5, slate, 1.8) +
    dots([[21, 13], [27, 14], [21, 19], [27, 20]], 1.6, steel),
    31,
  ],
  [
    'heel-shaver',
    'hornhauthobel|callus shaver|hornhautschaber|foot scraper|pedicure razor',
    box(20, 18, 8, 24, 4, pink) + box(12, 5, 24, 18, 6, steel) + path('M15 15h18v4H15Z', grey),
    25,
  ],
  [
    'nail-clippers',
    'nagelknipser|nail clippers|nagelklipser|zehennagelknipser|fingernagelknipser|nail clipper|toenail clippers',
    box(15, 7, 18, 36, 6, steel) + path('M13 6 17 17l-2 15H31l-2-15 6-11Z', grey) +
    dot(24, 13, 3, slate, 1.9) + line('M20 26h8', slate, 2.6),
    26,
  ],
  [
    'nail-nipper',
    'nagelzange|nail nippers|zehennagelzange|nagelhautzange|nail nipper|cuticle nippers',
    cutter(blue, 17),
    19,
  ],
  [
    'nail-scissors',
    'nagelschere|nail scissors|nagelscheren|fingernagelschere|manicure scissors',
    groomingShears(blush, 'M16 28 31 5l-2 11-9 13Z'),
    13,
  ],
  [
    'cuticle-scissors',
    'nagelhautschere|cuticle scissors|hautschere',
    groomingShears(steel, 'M15 28Q29 19 31 5q5 9-12 26Z'),
    -15,
  ],
  [
    'nail-brush',
    'nagelbürste|nail brush|nagelbürsten|handbürste|nailbrush|nail brushes',
    box(7, 17, 34, 17, 2, cream) + line('M14 24v10m7-10v10m7-10v10m7-10v10') +
    box(6, 12, 36, 12, 5, pink) + line('M14 18h20', blush, 3),
    -17,
  ],
  [
    'tweezers',
    'pinzette|tweezers|pinzetten|augenbrauenpinzette|tweezer|eyebrow tweezers',
    tweezer(steel),
    30,
  ],
  [
    'tick-tweezers',
    'zeckenzange|tick remover|zeckenpinzette|zeckenkarte|zeckenhaken|tick tweezers',
    tweezer(leaf) + line('M18 14h12', green, 4) + box(17, 4, 14, 7, 1, mint),
    -22,
  ],
  [
    'nail-kit',
    'nagelset|manicure set|nagelpflegeset|nagelpflege set|maniküreset|maniküre set|nail kit|manicure kit',
    nailKit(blush),
    -7,
  ],
  [
    'nail-decor',
    'nageldesign|nail art|nageldeko|nail design|nageldekoration',
    at(23, 24, .98, falseNail(pink)) + at(24, 27, .56, flower(coral, straw)),
    13,
  ],
  [
    'nail-stickers',
    'nagelsticker|nail stickers|nagelaufkleber|nail decals|nagel tattoos',
    nailPlate,
    -11,
  ],
  [
    'nail-buffer',
    'nagelpolierer|nail buffer|polierfeile|polierblock|nail buffing block',
    path('M5 18 13 10h30v19l-9 9H5Z', lavender) + path('M5 18h29v20H5Z', pink) +
    path('M34 18l9-8v19l-9 9Z', blue) + line('M11 24h17', paper, 3),
    -13,
  ],
  [
    'nail-glue',
    'nagelkleber|nail glue|nagelklebstoff|glue for nails',
    path('M16 18h16l4 24H12Z', pink) + path('M17 18 22 4h4l5 14Z', paper) + at(24, 30, .4, heart(berry)),
    12,
  ],
  [
    'nail-tips',
    'nageltips|nail tips|nageltipps|künstliche nagelspitzen|artificial nail tips',
    tips(blush, cream),
    11,
  ],
  [
    'fake-nails',
    'kunstnägel|false nails|fingernägel|künstliche fingernägel|künstliche nägel|falsche nägel|fake nails|press on nails|artificial nails',
    box(9, 7, 30, 34, 4, blush) + at(24, 24, .77, tips(red, pink)),
    10,
  ],
  [
    'acrylic-nails',
    'acrylnägel|acrylic nails|acryl nägel|acrylic nail set',
    tips(lavender, violet) + at(16, 22, .34, shine(straw)),
    -6,
  ],
  [
    'gel-nails',
    'gelnägel|gel nails|gel nägel|nagelgel|uv nagellack|gel polish',
    at(16, 21, .77, falseNail(coral), -15) + at(32, 28, .69, polish(pink, slate), 12),
  ],
];
