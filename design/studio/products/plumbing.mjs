import {
  at,
  blue,
  box,
  coral,
  cream,
  dot,
  dots,
  grey,
  line,
  mint,
  navy,
  oval,
  paper,
  path,
  red,
  rust,
  sky,
  slate,
  snow,
  steel,
  teal,
  wood,
} from './ink.mjs';

import { tapeRing } from './paint.mjs';
import { drop, wave } from './vessels.mjs';
export const sealant = (hue, lid, symbol) =>
  box(15, 16, 18, 26, 2, hue) +
  path('M17 16 22 4h4l5 12Z', lid) + box(13, 38, 22, 5, 1, lid) + at(24, 27, .37, symbol);
const tapHandle = box(17, 9, 7, 17, 1, steel) + box(10, 6, 21, 6, 3, coral);
const tapDrop = at(36, 36, .38, drop(blue));
const uBend = (hue) =>
  path('M6 11h10v15q0 12 13 5 3-3 3-10V11h10v11q0 21-18 21T6 25Z', hue) +
  box(4, 6, 14, 9, 1, steel) + box(30, 6, 14, 9, 1, steel);
const hose = (hue, detail, cap) =>
  path('M7 39V19Q7 6 22 6h4q15 0 15 14v20h-9V20q-8-12-16 0v19Z', hue) +
  box(5, 32, 13, 10, 1, cap) + box(30, 32, 13, 10, 1, cap) + line(detail, slate, 2.4);
const spray = line('M14 25l-4 9m14-9v14m10-14 3 10', blue, 3.8);
const roundSeal = (fill) => dot(24, 24, 17, fill, 2.7) + dot(24, 24, 10.5, paper, 2.5);
const tubBase = (fill) =>
  path('M6 22h36l-7 15H13Z', fill) + oval(24, 22, 18, 8, snow) + oval(24, 23, 11, 4, sky, 1.9);
const sinkTap = path('M10 19V9q1-5 7-5h7v7h-7v9Z', steel);
const seat = (colour) =>
  oval(24, 26, 15, 17, colour) + oval(24, 26, 9, 11, paper, 2.2) + box(12, 5, 24, 8, 2, steel);
const ringHoles = dots([[14, 14], [34, 14], [14, 34], [34, 34]], 2.1, cream);
export const plumbing = [
  [
    'tap',
    'wasserhahn|faucet|wasserhähne|wasserhahn küche|badarmatur|wandwasserhahn|tap|water tap|bathroom tap|bathroom faucet',
    tapHandle + path('M6 18h25q10 0 10 12H30v-4H6Z', steel) + box(4, 15, 8, 15, 2, grey) + tapDrop,
    -4,
  ],
  [
    'mixer',
    'mischbatterie|mixer tap|mischarmatur|einhebelmischer|mixer faucet|bath mixer',
    box(9, 12, 17, 30, 3, steel) + box(15, 6, 20, 7, 2, grey) +
    path('M26 18h11l5 14H32l-2-6h-4Z', grey) + dot(14, 19, 2.3, red) + dot(21, 19, 2.3, blue) + tapDrop,
    4,
  ],
  [
    'kitchen-tap',
    'küchenarmatur|kitchen tap|armatur|küchenwasserhahn|spültischarmatur|küchen armatur|kitchen faucet|sink tap',
    path('M8 41V20Q8 5 23 5t15 16h-9Q29 13 23 13t-6 7v21Z', steel) +
    box(6, 29, 14, 13, 2, grey) + box(28, 19, 12, 6, 1, grey) + at(34, 33, .37, drop(sky)),
    -7,
  ],
  [
    'aerator',
    'perlator|tap aerator|strahlregler|wasserhahn sieb|mischdüse|luftsprudler|faucet aerator',
    box(11, 7, 26, 15, 4, grey) + line('M13 11h22m-22 5h22', slate, 2.2) + box(7, 19, 34, 13, 3, steel) +
    oval(24, 32, 17, 7, grey) + dots([[15, 32], [21, 30], [22, 35], [27, 32], [33, 31]], 1.6),
    16,
  ],
  [
    'angle-valve',
    'eckventil|angle valve|eckventile|absperrventil|stop valve',
    path('M6 22h14V10h12v24H6Z', steel) + box(6, 19, 8, 18, 1, grey) + box(16, 6, 20, 10, 2, grey) +
    box(29, 20, 13, 16, 5, blue) + line('M34 22v12m4-12v12', navy, 2.2),
    -12,
  ],
  [
    'thermostat',
    'thermostatkopf|radiator thermostat|thermostat|heizkörperthermostat|thermostatventil|radiator control',
    box(12, 8, 24, 31, 6, paper) + box(15, 35, 18, 8, 2, steel) + box(10, 6, 28, 12, 4, grey) +
    line('M17 23v8m7-8v8m7-8v8', steel, 3.3) + dots([[18, 12], [24, 12], [30, 12]], 1.8, red),
    19,
  ],
  [
    'shower',
    'duschkopf|shower head|duschbrause|brausekopf|duschköpfe|showerhead|rain shower head|regenduschkopf',
    box(21, 5, 6, 11, 1, steel) + path('M6 22q1-11 18-11t18 11Z', grey) + spray,
    -12,
  ],
  [
    'hand-shower',
    'handbrause|hand shower|handdusche|brausegriff|handheld shower head|hand shower head',
    path('M8 43q3-24 13-27l9 7Q20 26 17 43Z', steel) + oval(28, 15, 14, 10, grey) +
    oval(31, 20, 13, 6, sky) + line('M25 29l-2 5m9-6v10m6-11 3 7', blue, 2.9),
    8,
  ],
  [
    'shower-hose',
    'duschschlauch|shower hose|brauseschlauch|duschschläuche|brauseschläuche',
    hose(steel, 'M8 22h7m-6 6h6m-4-15 6 4m7-10v6m14 0-6 4m1 6h7m-7 5h7', grey),
    5,
  ],
  [
    'shower-rail',
    'duschstange|shower rail|duschvorhangstange|duschstangen|dusch gleitstange|shower bar|curtain rod',
    box(20, 5, 8, 37, 2, grey) + box(14, 5, 20, 7, 2, steel) + box(14, 36, 20, 7, 2, steel) +
    path('M16 20h17l4-3 3 6-7 5H16Z', blue),
    23,
  ],
  [
    'shower-curtain',
    'duschvorhang|shower curtain|duschvorhänge|dusche vorhang|shower curtain liner',
    line('M5 8h38', slate, 3.5) + path('M9 10h30v30l-7-2-6 4-6-4-8 3-5-3Z', sky) +
    line('M14 5v8m10-8v8m10-8v8') + line('M15 19v13m9-13v16m9-16v13', blue, 2.8),
    6,
  ],
  [
    'basin',
    'waschbecken|washbasin|handwaschbecken|badwaschbecken|waschtisch|wash basin|bathroom sink|basin',
    sinkTap + tubBase(grey) + line('M19 41h10', steel, 3),
    -6,
  ],
  [
    'sink',
    'spülbecken|kitchen sink|spüle|küchenspüle|edelstahlspüle|sink',
    sinkTap + box(5, 14, 38, 25, 4, steel) + box(9, 18, 20, 17, 4, sky) + dot(19, 26, 3, slate) +
    line('M34 21v11m5-11v11', snow, 2.6),
    -10,
  ],
  [
    'sink-plug',
    'abflussstöpsel|sink plug|stöpsel|ablaufstopfen|waschbeckenstöpsel|drain plug|sink stopper',
    line('M24 24V10q9-8 19 4', slate, 2.3) +
    dots([[24, 11], [31, 7], [38, 9], [42, 15]], 2.8, steel, 1.6) +
    path('M7 24h34l-7 16H14Z', slate) + oval(24, 23, 17, 7, steel) + dot(24, 23, 4, grey, 1.9),
    -8,
  ],
  [
    'pipe',
    'rohr|pipe|rohre|wasserrohr|kunststoffrohr|kunststoffrohre|pvc rohr|pvc rohre|plastic pipe|pipes',
    path('M13 10h22v27q-11 11-22 0Z', steel) + oval(24, 10, 11, 6, grey) +
    oval(24, 10, 6, 3, slate, 1.9) +
    line('M18 20v14', snow, 2.8),
    37,
  ],
  [
    'drain-pipe',
    'abflussrohr|drain pipe|abflussrohre|abwasserrohr|abwasserrohre|ht rohr|waste pipe',
    at(
      23,
      20,
      .89,
      path('M6 16h19q15 0 15 14v12H26V30H6Z', steel) + box(5, 12, 9, 22, 1, grey) +
        box(22, 34, 21, 9, 1, grey) +
        line('M21 21h5l8 6', snow, 2.6),
      -13,
    ),
  ],
  [
    'waste-trap',
    'siphon|sink trap|syphon|geruchsverschluss|siphon waschbecken|u bend|p trap|waste trap',
    uBend(blue),
    6,
  ],
  [
    'inlet-hose',
    'zulaufschlauch|inlet hose|waschmaschinenzulauf|wasserzulaufschlauch|washing machine hose',
    hose(sky, 'M9 25h5m21 0h5', blue),
    -8,
  ],
  [
    'outlet-hose',
    'abwasserschlauch|drain hose|ablaufschlauch|abflussschlauch|washing machine drain hose|outlet hose',
    hose(grey, 'M8 20h7m-7 6h7M12 12l4 4m16 0 4-5m-3 9h7m-7 6h7', rust),
    7,
  ],
  [
    'cistern',
    'spülkasten|cistern|wc spülkasten|toilettenspülkasten|flush tank|toilet tank',
    box(9, 11, 30, 26, 4, paper) + box(17, 5, 14, 7, 2, steel) + box(7, 9, 34, 7, 2, grey) +
    box(19, 36, 10, 7, 2, steel) + line('M15 22v9', sky, 3),
    8,
  ],
  [
    'toilet-seat',
    'toilettensitz|toilet seat|klobrille|wc sitz|toilettenbrille|toilettendeckel|klodeckel|wc deckel|toilet lid',
    seat(snow),
    21,
  ],
  [
    'toilet',
    'kloschüssel|toilet bowl|toilette|klo|wc|wc schüssel|toilet',
    box(7, 6, 12, 19, 3, snow) + path('M8 23h34q0 10-12 13v6H12l3-10Z', paper) +
    box(16, 19, 27, 6, 2, sky) + line('M21 30h12', grey, 2.7),
    -6,
  ],
  [
    'plunger',
    'pümpel|plunger|saugglocke|pömpel|abflusspumpe|klopümpel|toilet plunger',
    at(
      26,
      22,
      .92,
      box(20, 4, 8, 28, 4, wood) + path('M8 38q3-14 16-14t16 14Z', red) + box(6, 36, 36, 7, 2, coral),
      14,
    ),
  ],
  [
    'gasket',
    'dichtung|gasket|dichtungen|gummidichtung|dichtungsgummi|gummidichtungen|gaskets|rubber seal',
    box(7, 7, 34, 34, 8, slate) + dot(24, 24, 10, paper, 2.1) + ringHoles,
    13,
  ],
  [
    'o-ring',
    'dichtungsring|sealing ring|dichtungsringe|o ring|o ringe|o rings|gummiring|gummiringe',
    at(19, 21, .78, roundSeal(slate), -15) + at(30, 28, .8, roundSeal(coral), 15),
  ],
  [
    'seal-tape',
    'dichtband|sealing tape|dichtungsband|abdichtband|sealant tape',
    tapeRing(snow, teal) + line('M12 33q12 5 24-1', mint, 2.4),
    -12,
  ],
  [
    'thread-tape',
    "teflonband|plumbers tape|gewindedichtband|teflon band|ptfe band|ptfe tape|plumber’s tape|plumber's tape|thread seal tape",
    tapeRing(red, paper) + path('M27 29 42 17l-2 17-11 4Z', paper, 2),
    -11,
  ],
  [
    'silicone',
    'silikon|silicone|silikonkartusche|silikon transparent|silicone caulk|silicone cartridge',
    sealant(paper, steel, drop(steel)),
    25,
  ],
  [
    'bath-sealant',
    'sanitärsilikon|silicone sealant|sanitär silikon|silikon weiß|badsilikon|bathroom sealant|bath silicone',
    sealant(snow, teal, wave(blue)),
    -26,
  ],
];
