import {
  at,
  blue,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
  grey,
  ink,
  line,
  navy,
  orange,
  oval,
  paper,
  path,
  red,
  slate,
  snow,
  steel,
  tan,
  wood,
} from './ink.mjs';

import { tapeRing } from './paint.mjs';
import { flex } from './electrical.mjs';
import { sealant } from './plumbing.mjs';
import { shine } from './vessels.mjs';
const hook = (hue) => flex('M16 9v20c0 17 21 15 21-1v-5', hue, 9);
const thread = (hue) =>
  path('M19 11h10v21l-5 11-5-11Z', hue) +
  line('M17 18l14-4m-14 11 14-4m-14 11 14-4', slate, 2.4);
const nail = (hue) => path('M20 10h8v23l-4 10-4-10Z', hue) + box(13, 5, 22, 6, 2, hue);
const screw = (hue) => thread(hue) + box(14, 5, 20, 8, 2, hue) + line('M24 6v4');
const plug = (hue) =>
  path('M15 10h18l-3 23-6 10-6-10Z', hue) + box(12, 5, 24, 7, 2, hue) +
  line('M17 23l-4-4m18 4 4-4M24 19v21');
const eyelet = (hue) => dot(24, 16, 11, hue, 2.6) + dot(24, 16, 5.5, paper, 2.3);
const locked = (hue) =>
  flex('M14 23V15q0-9 10-9t10 9v9', steel, 7) + box(9, 18, 30, 24, 5, hue) +
  dot(24, 28, 4, ink) + path('M23 27h2l2 9h-6Z', ink, 1.3);
const fastener = (hue, shade) =>
  path('M6 17 22 7l19 9 2 17-17 9-19-9Z', hue) + path('M6 17 22 7l19 9-16 10Z', shade) +
  oval(24, 16, 6.6, 4, slate, 2) + line('M25 26v14');
const wire = (hue, stroke) =>
  flex('M41 37Q8 47 8 20C9 1 43 2 38 24 32 41 13 32 16 21q4-11 13-3', hue, stroke);
const bracket = (body) =>
  path('M7 11 23 5l1 18 16 7-16 11-17-8Z', body) + path('M7 11 23 5v18L7 33Z', grey) +
  dots([[15, 16], [15, 23], [21, 31], [29, 30]], 2.25, slate);
const strap = (hue) =>
  box(6, 15, 36, 19, 4, hue) + box(13, 10, 20, 28, 3, steel) + box(17, 14, 12, 20, 1, hue) +
  box(13, 21, 20, 7, 2, grey);
const wireClamp = (hue) => path('M8 37V22C8 3 35 3 35 22v8h6v7H29V22c0-10-14-10-14 0v15Z', hue);
export const fasteners = [
  [
    'screw',
    'schraube|screw|schrauben|schrauben set|schraubenset|metallschrauben|schrauben m6|schrauben m8|m6 schrauben|screws|machine screws',
    screw(steel),
    28,
  ],
  [
    'woodscrews',
    'holzschraube|wood screw|holzschrauben|spax|spax schrauben|wood screws|timber screws',
    at(15, 21, .85, screw(tan), -17) + at(32, 26, .76, screw(wood), 19),
  ],
  [
    'bolt',
    'bolzen|bolt|schraubenbolzen|gewindebolzen|bolts|hex bolts',
    thread(steel) + path('M11 6h26v11H11Z', grey) + line('M18 7v9m12-9v9'),
    19,
  ],
  [
    'thread',
    'gewindestange|threaded rod|gewindestangen|gewindestange m8|threaded bar|threaded rods',
    box(18, 5, 12, 38, 1, steel) +
    line('M17 12l14-5m-14 12 14-5m-14 12 14-5m-14 12 14-5m-14 12 14-5', slate, 2.2),
    36,
  ],
  [
    'hex-nut',
    'mutter|hex nut|muttern|muttern m8|mutter m8|m8 muttern|muttern m6|schraubenmuttern|sechskantmutter|hex nuts|lock nuts|m8 nuts|nuts m8|machine nuts',
    fastener(steel, grey),
    -9,
  ],
  [
    'washer',
    'unterlegscheibe|washers|unterlegscheiben|beilagscheiben|unterlegscheiben m8|washer|flat washers|metal washers',
    at(18, 20, .78, tapeRing(grey, steel), -21) + at(30, 29, .78, tapeRing(grey, steel), 10),
  ],
  [
    'nail',
    'nagel|nails|nägel|stahlnagel|stahlnägel|eisennägel|nail|metal nails',
    at(22, 25, .98, nail(steel), 28),
  ],
  [
    'wire-nails',
    'drahtstifte|wire nails|drahtstift|drahtnägel|wire nail|brads',
    at(16, 23, .84, nail(grey), -20) + at(30, 25, .89, nail(steel), 24),
  ],
  [
    'tack',
    'reißzwecke|thumbtacks|reißzwecken|reißnägel|pinwandnadeln|pinnwandnadeln|drawing pins|drawing pin|thumbtack|push pins|pushpins',
    path('M20 21h8l-4 21Z', steel) + path('M6 23Q6 6 24 6t18 17Z', red) +
    oval(24, 23, 18, 5, coral, 2.1),
    29,
  ],
  [
    'rivet',
    'niete|rivet|nieten|metallnieten|rivets|solid rivet',
    box(17, 13, 14, 26, 2, steel) + path('M9 17Q9 5 24 5t15 12Z', grey) +
    box(14, 35, 20, 7, 3, grey) + line('M21 21v9', snow, 2.3),
    16,
  ],
  [
    'blind-rivet',
    'blindniete|blind rivet|blindnieten|popnieten|pop rivets|blind rivets',
    box(20, 4, 8, 39, 2, steel) + box(14, 23, 20, 8, 1, grey) + box(18, 5, 12, 18, 4, grey),
    -21,
  ],
  [
    'eyelet',
    'öse|eyelet|ösen|metallösen|eyelets|grommets',
    at(17, 26, .88, eyelet(gold), -8) + at(33, 35, .89, eyelet(steel), -7),
  ],
  [
    'wall-plug',
    'dübel|wall plug|dübel 6mm|dübel 8mm|dübel 6 mm|dübel 8 mm|kunststoffdübel|wall plugs|wall anchors|rawlplugs',
    at(22, 25, .99, plug(grey), 26),
  ],
  [
    'expansion-plug',
    'spreizdübel|expansion plug|spreizanker|expansion anchor|expansion plugs',
    plug(blue) + line('M15 27l-5 9m23-9 5 9', navy, 3.8),
    -19,
  ],
  [
    'wall-anchor',
    'hohlraumdübel|drywall anchors|gipskartondübel|rigipsdübel|hohlraumanker|cavity anchors|drywall anchor|hollow wall anchor',
    box(21, 9, 6, 34, 2, steel) + path('M20 20 7 11l5 15 10 5h4l10-5 5-15-13 9Z', grey) +
    box(13, 5, 22, 7, 2, steel),
    16,
  ],
  [
    'hook',
    'haken|hooks|kleiderhaken wand|wandhaken|aufhänger|hook|wall hooks',
    hook(steel) + dot(16, 10, 5.8, grey, 2.6) + dot(16, 10, 1.7),
    15,
  ],
  [
    'adhesive-hook',
    'klebehaken|adhesive hooks|klebehaken weiß|selbstklebende haken|adhesive hook|sticky hooks',
    box(7, 6, 29, 30, 6, paper) + at(26, 27, .84, hook(blue), -11),
    10,
  ],
  [
    'picture-hook',
    'bilderhaken|picture hooks|bildernagel|bilderaufhänger|bilderösen|picture hook|picture hangers',
    path('M6 24 24 6l18 18H27v14l-7 4V24Z', gold) + dot(24, 16, 3, cream, 2.1) +
    line('M24 39q11 4 11-8', brown, 3.2),
    -10,
  ],
  [
    'screw-hook',
    'schraubhaken|screw hook|schraubhäkchen|schraubhaken weiß|screw hooks|cup hooks',
    at(23, 16, .65, thread(steel), 180) + at(25, 28, .76, hook(steel)),
    18,
  ],
  [
    'screw-eye',
    'schrauböse|screw eye|schraubösen|ringschraube|screw eyes|eye screws',
    at(24, 29, .72, thread(steel)) + eyelet(grey),
    20,
  ],
  [
    'hinge',
    'scharnier|hinge|scharniere|türscharnier|türscharniere|möbelscharniere|hinges',
    box(7, 10, 34, 28, 3, grey) + box(20, 6, 8, 36, 3, steel) +
    dots([[14, 17], [14, 31], [34, 17], [34, 31]], 2.7, slate) + line('M20 20h8m-8 9h8'),
    -10,
  ],
  [
    'angle-bracket',
    'winkelverbinder|angle bracket|winkelblech|montagewinkel|eckverbinder|corner brackets|angle brackets',
    bracket(steel),
    -9,
  ],
  [
    'padlock',
    'vorhängeschloss|padlock|vorhängeschlösser|hängeschloss|hängeschlösser|padlocks',
    locked(gold),
    11,
  ],
  [
    'carabiner',
    'karabiner|carabiner|karabinerhaken|karabiner klein|carabiners|snap hook',
    path('M9 13Q9 5 23 5q21 0 11 23-5 14-14 14Q9 42 9 32Zm7 3v15q4 10 13-8 6-15-10-11Z', orange) +
    box(7, 16, 10, 16, 2, steel),
    22,
  ],
  [
    'bike-lock',
    'fahrradschloss|bike lock|fahrradschlösser|fahrrad schloss|bügelschloss|bicycle lock|radschloss|d lock|u lock',
    flex('M12 37V18q0-12 12-12t12 12v20', slate, 7.5) + box(6, 31, 36, 11, 3, blue) +
    box(17, 29, 14, 14, 2, grey) + dot(24, 36, 2.8),
    17,
  ],
  [
    'wire',
    'draht|wire|drähte|blumendraht|gartendraht|bindedraht|eisendraht|metal wire|garden wire',
    wire(steel, 7),
    -7,
  ],
  [
    'rope',
    'seil|rope|seile|kordel|leine seil|schnur|paketschnur|bindfaden|twine|string|cord|hemp rope',
    wire(tan, 8) + line('M7 21l5 4m0-16 4 6m6-11 3 6m6-3 1 7m9 6-6 3M38 40l-4-5', brown, 2.3),
    4,
  ],
  [
    'tie-down',
    'spanngurt|ratchet strap|spanngurte|zurrgurt|zurrgurte|verzurrgurt|ratchet straps|tie down straps|cargo strap',
    strap(orange),
    -21,
  ],
  [
    'cable-clamp',
    'kabelschelle|cable clip|kabelschellen|nagelschellen|cable clips|cable clamp',
    wireClamp(paper) + line('M38 40V24m-3 0h6', steel, 3.2),
    -14,
  ],
  [
    'pipe-clamp',
    'rohrschelle|pipe clamp|rohrschellen|schlauchschelle|schlauchschellen|hose clamp|pipe clamps',
    dot(24, 22, 15, steel, 2.5) + dot(24, 22, 10, paper, 2) +
    box(5, 19, 10, 6, 1, grey) + box(33, 19, 10, 6, 1, grey) + box(20, 34, 8, 9, 1, steel),
    15,
  ],
  [
    'mounting-glue',
    'montagekleber|construction adhesive|montageklebstoff|kraftkleber|mounting glue|mounting adhesive',
    sealant(gold, red, shine(cream)),
    27,
  ],
  [
    'hook-loop',
    'klettband|hook and loop tape|klettverschluss|klettband selbstklebend|velcro|velcro tape',
    tapeRing(slate, grey) + path('M7 20h11l15 18-21-3Z', steel) + line('M14 25l3 5m2-4 3 5'),
    11,
  ],
  [
    'gaffer',
    'gewebeband|gaffer tape|gewebeklebeband|gewebeband schwarz|gaffers tape|gaffa tape|cloth tape',
    tapeRing(grey, slate) + line('M15 32v5m6-3v6m6-6v6m6-8v6', grey, 2.4),
    -12,
  ],
  [
    'duct',
    'panzertape|duct tape|panzerband|duck tape|panzertape silber',
    tapeRing(steel, grey) + path('M7 22Q18 32 38 28l4 14H29Q9 39 7 22Z', steel),
    9,
  ],
];
