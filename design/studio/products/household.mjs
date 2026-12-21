import {
  at,
  berry,
  blue,
  box,
  cocoa,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  ink,
  lavender,
  leaf,
  line,
  mint,
  navy,
  orange,
  oval,
  paper,
  path,
  red,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  teal,
  violet,
  wood,
} from './ink.mjs';

import { aerosol, bubbles } from './cleaning.mjs';
import { flake, sack } from './vessels.mjs';
const broom = (colour, grip) =>
  box(21, 4, 7, 23, 3, grip) + path('M14 24h20l5 18H9Z', colour) +
  box(13, 20, 22, 9, 3, grip) + line('M17 36v6m7-8v8m7-6v6');
const brushHandle = (colour) => box(20, 18, 8, 25, 4, colour) + dot(24, 38, 1.8);
const bristle = line('M12 32v7m6-7v7m6-7v7m6-7v7m6-7v7');
const sponge = (shade) =>
  path('M7 10h34v11q-5 5 0 11v7H7v-7q5-6 0-11Z', shade) +
  dots([[15, 17], [24, 18], [32, 22], [19, 27]], 1.9, wood);
const trap = path('M10 6h28v36H10Z', tan) + box(14, 11, 20, 22, 2, wood) +
  line('M11 28l26-10', slate, 4) + box(18, 9, 12, 9, 2, straw);
const fly = oval(14, 25, 10, 9, sky, 4) + oval(34, 25, 10, 9, sky, 4) +
  oval(24, 27, 6, 14, slate, 4) + dot(24, 13, 7, cocoa, 3.8);
const stripes = line('M13 21l5 5m3-5 5 5m3-5 5 5', steel, 2.4);
const ashSpade = path('M18 5h12v9h-3v15h-6V14h-3Z', wood) +
  path('M12 23h24l3 20H9Z', slate) + line('M13 37h22', steel, 2.7);
export const household = [
  [
    'sponge',
    'schwamm|sponge|schwämme|spülschwämme|spülschwamm|putzschwämme|putzschwamm|kitchen sponges|washing up sponges|dish sponges|kitchen sponge',
    sponge(straw) + path('M7 31h34v8H7Z', teal),
    -12,
  ],
  [
    'scourer',
    'topfschwamm|scourer|topfschwämme|scheuerschwamm|scheuerschwämme|scouring pads|scourers|scrub sponge|scheuerpad',
    box(6, 10, 36, 28, 8, leaf) + box(6, 10, 36, 19, 6, teal) +
    line('M12 16l5 6 6-6 6 6 6-6', mint, 2.9),
    16,
  ],
  [
    'wire-wool',
    'stahlwolle|steel wool|stahlwolleschwamm|metallschwamm|drahtschwamm|wire wool|edelstahlschwamm',
    path('M9 29q-9-6 2-12 0-9 10-6 7-10 14 2 11-2 6 10 8 9-5 10 0 11-9 6-9 7-13-3-7 3-5-7Z', steel) +
    line('M15 19q8-11 13 0t-8 9q-8-4 4-9t11 6M16 33q7-9 17-2', slate, 3.2),
    -12,
  ],
  [
    'brush',
    'bürste|brush|bürsten|schrubber|wurzelbürste|putzbürste|scrubbing brush|scrub brush',
    path('M13 24q0-24 22-13v8H20v5Z', wood) + box(7, 28, 34, 11, 2, cream) +
    bristle + box(5, 20, 38, 10, 3, tan),
    -17,
  ],
  [
    'dish-brush',
    'spülbürste|dish brush|spülbürsten|geschirrbürste|washing up brush|dishwashing brush',
    brushHandle(teal) + box(12, 5, 24, 16, 5, mint) +
    line('M16 8v7m8-7v7m8-7v7', teal, 3.3) + at(36, 21, .4, bubbles()),
    35,
  ],
  [
    'bottle-brush',
    'flaschenbürste|bottle brush|flaschenbürsten|flaschenreiniger bürste|bottle cleaner',
    brushHandle(leaf) + box(15, 4, 18, 24, 8, paper) + line('M15 13h18m-18 7h18M24 7v17', teal, 2.7),
    25,
  ],
  [
    'toilet-brush',
    'klobürste|toilet brush|toilettenbürste|wc bürste|wcbürste|klobürsten|toilet brushes',
    box(21, 4, 7, 26, 3, teal) + oval(24, 28, 10, 9, grey) +
    path('M11 25h26l-4 18H15Z', sky) + line('M17 30l1 7', snow, 2.9),
    -13,
  ],
  [
    'duster',
    'staubwedel|duster|swiffer|staubwischer|staubtuch|federwedel|feather duster',
    brushHandle(tan) +
    path('M14 26q-8-2-3-10-4-10 6-8 6-9 13-1 10-3 7 9 9 8-2 10-4 6-11 1-7 6-10-1Z', lavender) +
    line('M16 16l8 6 8-7M24 21V10', violet, 3),
    -32,
  ],
  [
    'squeegee',
    'abzieher|squeegee|fensterabzieher|duschabzieher|fensterwischer|window squeegee',
    at(26, 25, .91, brushHandle(blue) + box(6, 9, 36, 11, 1, steel) + box(5, 6, 38, 7, 1, teal), -15),
  ],
  [
    'broom',
    'besen|broom|kehrbesen|straßenbesen|zimmerbesen|brooms',
    at(25, 23, .94, broom(straw, wood), 18),
  ],
  [
    'dustpan',
    'kehrschaufel|dustpan|kehrblech|kehrset|kehrgarnitur|schaufelblech|dust pan',
    box(20, 5, 8, 19, 4, slate) + path('M12 20h24l7 21H5Z', red) +
    path('M16 25h16l4 10H12Z', coral) + line('M7 40h34', grey, 2.4) + dot(24, 10, 1.8),
    8,
  ],
  [
    'hand-brush',
    'handfeger|hand brush|kehrbürste|handbesen|handkehrer|dustpan brush',
    path('M6 22q2-9 20-8l13 1q8 6-2 9H6Z', tan) +
    path('M8 24h20l1 15H5Z', gold) + line('M13 32v7m8-7v7'),
    -24,
  ],
  [
    'coal-shovel',
    'kohlenschaufel|coal shovel|ascheschaufel|kaminschaufel|ash shovel|ash scoop',
    at(25, 22, .95, ashSpade, 25),
  ],
  [
    'vacuum-bags',
    'staubsaugerbeutel|vacuum bags|staubsaugerbeutel miele|staubsaugerbeutel bosch|staubbeutel|vacuum bag|hoover bags|vacuum cleaner bags',
    path('M9 8h30l-3 10 4 24H8l4-24Z', paper) + line('M13 35h22', steel, 3.2) +
    box(14, 6, 20, 21, 3, wood) + dot(24, 16.5, 6, cocoa, 2),
    -9,
  ],
  [
    'bug-spray',
    'insektenspray|insect spray|mückenspray|insektenmittel|mückenschutz|autan|mosquito spray|bug spray|bug repellent|insect repellent|insecticide',
    aerosol(leaf, orange, fly),
    -13,
  ],
  [
    'fly-swatter',
    'fliegenklatsche|fly swatter|fliegenklatschen|flyswatter',
    at(
      21,
      25,
      .93,
      brushHandle(teal) + path('M9 6h30l-6 18H15Z', coral) +
        line('M18 8v13m6-13v13m6-13v13M13 15h22', berry, 2.4),
      25,
    ),
  ],
  [
    'fly-trap',
    'fliegenfänger|fly paper|fliegenfalle|fliegenfallen|fliegenpapier|fliegenband|fly trap|sticky fly trap|flypaper',
    line('M20 9q4-10 8 0') + path('M18 8h12l6 12-10 11 8 12H20l-8-14 9-10Z', straw) +
    at(30, 18, .48, fly, 25) + at(17, 34, .43, fly, -40),
    8,
  ],
  [
    'ant-bait',
    'ameisenköder|ant bait|ameisenfalle|ameisengift|ameisenfallen|ant trap|ant traps',
    path('M7 23h34v10q-17 13-34 0Z', grey) + oval(24, 21, 17, 9, coral) +
    dot(24, 20, 5, ink) + path('M18 37v-5h12v5Z', slate),
    -14,
  ],
  [
    'mouse-trap',
    'mausefalle|mouse trap|mäusefalle|mausefallen|mäusefallen|mousetrap|mousetraps',
    trap,
    14,
  ],
  [
    'rat-poison',
    'rattengift|rat poison|mäusegift|mouse poison',
    sack(steel, red, box(6, 6, 36, 36, 6, ink, 3.8) + line('M15 15l18 18m0-18L15 33', paper, 5)),
    5,
  ],
  [
    'rock',
    'stein|stone|steine|steine deko|steinchen|pebble|rock|rocks',
    path('M5 31 12 14l16-5 11 7 4 16-14 7-17-2Z', steel) + path('M12 14 28 9l8 8-11 7Z', grey) +
    line('M25 25l5 12', slate, 2.7),
    7,
  ],
  [
    'road-salt',
    'streusalz|road salt|auftausalz|gehwegsalz|grit salt|deicing salt|rock salt for ice',
    sack(steel, orange, flake(navy)),
    -6,
  ],
  [
    'yellow-bags',
    'gelbe säcke|recycling bags|gelber sack|gelbe tüten|gelbe müllsäcke|recycling sack|recycling bag|recycling bin bags',
    path('M21 13 14 5h20l-7 8q18 17 10 28H11Q4 30 21 13Z', straw) +
    line('M17 13h14M16 33l8-12 8 12h-9m4-4-5 4 5 5', green, 2.6),
    -10,
  ],
  [
    'bin',
    'mülleimer|trash can|abfalleimer|küchenmülleimer|rubbish bin|garbage can|dustbin|waste bin|mülltonne|garbage bin|trash bin',
    path('M10 13h28l-3 30H13Z', teal) + box(18, 5, 12, 7, 2, teal) + box(7, 10, 34, 8, 2, mint) +
    line('M17 24l1 13m6-13v13m7-13-1 13', mint, 3),
    -9,
  ],
  [
    'paper-bin',
    'papierkorb|wastepaper basket|papierkörbe|waste basket|wastebasket',
    path('M9 16h30L34 42H14Z', grey) + stripes + path('M12 14 18 5l7 6 9-4 3 12H12Z', paper) +
    box(7, 14, 34, 6, 2, steel) + line('M16 29l5 5 6-5 4 6', slate, 2.1),
    11,
  ],
];
