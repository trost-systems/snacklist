import {
  at,
  blue,
  blush,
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
  mint,
  orange,
  oval,
  paper,
  path,
  red,
  rust,
  sky,
  slate,
  snow,
  steel,
  straw,
  tan,
  teal,
  turn,
  wood,
} from './ink.mjs';

import { tapeRing } from './paint.mjs';
const screw = box(17, 29, 14, 13, 3, steel) + line('M16 33h16m-16 5h16', ink, 2.4);
const bulb = (shade) => screw + path('M16 31C16 26 9 23 9 16c0-16 30-16 30 0 0 8-7 11-7 15Z', shade);
const plate = (shade) => box(6, 6, 36, 36, 5, shade);
export const socket = (shade, hue) =>
  dot(24, 24, 16, shade, 2.6) + dots([[18, 24], [30, 24]], 3, hue) +
  line('M24 10v4m0 20v4', steel, 2.9);
export const plug = (hue) =>
  line('M17 16V5m14 11V5', ink, 4.6) + path('M10 15h28v12q-14 15-28 0Z', hue) +
  box(19, 31, 10, 9, 2, steel) + line('M24 38v5M16 21h16m-14 5h12');
const spool = (shade, body) =>
  path('M7 39h35M17 26 9 38m23-12 8 12', steel, 3.8) +
  dot(24, 22, 17, body, 2.6) + dot(24, 22, 11, shade, 2.3) + dot(24, 22, 5, steel, 2) +
  dot(34, 12, 3, slate, 2.3);
export const flex = (d, hue, size = 8) => line(d, ink, size) + line(d, hue, size - 4.1);
const cord = flex('M10 33C30 52 47 28 33 11 22 0 2 11 12 23s27 0 13-6', sky);
const cableEnd = (shade) =>
  box(17, 5, 14, 10, 2, grey) + box(13, 13, 22, 15, 3, shade) +
  box(20, 28, 8, 14, 2, slate) + line('M20 9h8', steel, 2.7);
const strip = (shade, count) =>
  box(4, 13, 40, 22, 4, shade) +
  Array.from({ length: count }, (_, i) => at(12 + i * 12, 24, .34, socket(paper, ink))).join('');
const tie = (shade) =>
  box(21, 6, 6, 37, 2, shade) + box(17, 5, 14, 9, 1, slate) +
  line('M21 19h6m-6 7h6m-6 7h6', steel, 2.4);
const fan = dot(24, 24, 18, snow, 3) +
  [0, 120, 240].map((angle) => turn(angle, path('M24 25Q3 13 24 9q13-2 0 16Z', blue, 2.9))).join('') +
  dot(24, 24, 4, steel, 2.3);
const bell = path('M9 31q4-6 4-12 0-12 11-12t11 12q0 6 4 12Z', straw, 3.5) +
  box(6, 30, 36, 7, 2, gold, 3.1) + dot(24, 40, 3.4, brown, 2);
const dial = (colour) => dot(24, 24, 12, colour, 2.5) + line('M24 23l7-9', slate, 3.3);
const lampShade = (shade) => path('M15 5h18l7 19H8Z', shade) + line('M13 18h21', cream, 2.7);
const spot = path('M10 12 29 5l8 24-19 8Z', steel) + oval(15, 24, 9, 13, straw) +
  line('M31 19q13 4 6 14l-6 8', slate, 4) + box(22, 37, 18, 6, 2, grey);
export const electrical = [
  [
    'light-bulb',
    'glühbirne|light bulb|glühbirnen|glühbirne e27|birne e27|leuchtmittel|glühlampe|glühlampen|glühlampe e27|bulb|bulbs|light bulbs|lightbulb|lightbulbs',
    bulb(straw) + line('M21 29l-4-10h14l-4 10', orange, 2.7) + line('M15 14l5-4', paper, 3),
    17,
  ],
  [
    'led-bulb',
    'led birne|led bulb|led lampe|led glühbirne|led glühbirnen|led birnen|led lampe e27|led leuchtmittel|led birne e27|led bulbs|led lamp|led light bulbs|led light bulb',
    bulb(snow) + path('M11 21h26l-6 11H17Z', grey) + line('M17 12h14', gold, 3.2),
    -16,
  ],
  [
    'low-energy',
    'energiesparbirne|energy saving bulb|energiesparlampe|energiesparlampen|energiesparbirnen|cfl bulb|low energy bulb',
    screw + box(11, 5, 11, 25, 5, sky) + box(26, 5, 11, 25, 5, sky) + box(11, 24, 26, 10, 3, paper),
    13,
  ],
  [
    'fluorescent',
    'leuchtstoffröhre|fluorescent tube|leuchtstoffröhren|neonröhre|neonröhren|led röhre|tube light|fluorescent light',
    box(18, 6, 12, 36, 3, snow) + box(16, 4, 16, 7, 2, grey) + box(16, 36, 16, 7, 2, grey) +
    line('M24 16v14', sky, 3.2),
    45,
  ],
  [
    'socket-light',
    'lampenfassung|lamp holder|fassung e27|lampenfassungen|bulb socket|light socket|lamp socket',
    box(15, 7, 18, 17, 4, steel) + path('M10 17h28v17H10Z', cream) + oval(24, 33, 14, 7, tan) +
    oval(24, 33, 9, 4, slate, 2) + line('M15 22h18'),
    -13,
  ],
  [
    'lamp',
    'lampe|lamp|lampen|leuchte|leuchten|tischlampe|nachttischlampe|schreibtischlampe|desk lamp|table lamp|lamps',
    box(21, 17, 6, 25, 1, wood) + box(11, 37, 26, 6, 2, wood) + lampShade(gold) + line('M33 25v6'),
    -8,
  ],
  [
    'ceiling-light',
    'deckenleuchte|ceiling light|deckenlampe|deckenleuchten|ceiling lights|pendant lamp|pendelleuchte|hängelampe',
    box(15, 5, 18, 5, 1, steel) + line('M24 10v14') + dot(24, 35, 7, straw, 2.4) +
    path('M6 32q4-16 18-16t18 16Z', mint),
    6,
  ],
  [
    'spotlight',
    'strahler|spotlight|baustrahler|spot|einbaustrahler|spotlights|floodlight',
    spot + line('M9 15l7 15', cream, 3.4),
    -12,
  ],
  [
    'led',
    'led|leds|leuchtdiode|leuchtdioden|lichtdiode|light emitting diodes',
    line('M19 24v19m10-19v15', steel, 3.8) + path('M12 24V14q12-20 24 0v10Z', coral) +
    box(9, 22, 30, 7, 2, red) + line('M18 15l3-4', blush, 2.9),
    16,
  ],
  [
    'light-strip',
    'led streifen|led strip|led streifen licht|led band|led lichtband|led strips|led light strip|ledstrip|led lights',
    tapeRing(straw, grey) + path('M18 31q15 3 24-4v12l-24 2Z', cream) +
    dots([[23, 36], [31, 35], [38, 34]], 2.25, gold, 1.3),
    -10,
  ],
  [
    'fairy-lights',
    'lichterkette|fairy lights|lichterketten|weihnachtsbeleuchtung|led lichterkette|string lights|christmas lights',
    line('M5 8Q18 31 43 9M9 14v8m14-3v10m13-13v8', slate, 2.7) +
    oval(10, 27, 5, 7, red) + oval(23, 35, 5, 7, straw) + oval(36, 29, 5, 7, sky),
    -6,
  ],
  [
    'socket',
    'steckdose|socket|steckdosen|wandsteckdose|steckdose weiß|power socket|wall socket|wall outlet|power outlet|sockets|electrical outlet',
    plate(paper) + at(24, 24, .89, socket(grey, ink)),
    -9,
  ],
  [
    'weather-socket',
    'außensteckdose|outdoor socket|außensteckdosen|feuchtraumsteckdose|gartensteckdose|outdoor outlet|weatherproof socket',
    plate(steel) + at(24, 28, .76, socket(cream, ink)) + path('M8 7h32l4 14H4Z', teal) +
    line('M16 15h16', mint, 2.8),
    6,
  ],
  [
    'plug',
    'stecker|plug|netzstecker|schukostecker|stromstecker|electrical plug|power plug',
    plug(gold),
    -27,
  ],
  [
    'extension',
    'verlängerungskabel|extension cord|verlängerungskabel 5m|verlängerungsschnur|extension lead|extension cable|extension cables',
    flex('M13 22Q1 39 22 39t14-15', coral) + at(15, 15, .53, plug(grey), 19) +
    at(33, 16, .55, socket(grey, ink)),
    8,
  ],
  [
    'power-strip',
    'steckdosenleiste|power strip|mehrfachsteckdose|mehrfachstecker|steckdosenleisten|dreifachsteckdose|power bar|power strips',
    at(24, 24, .98, strip(cream, 3), -24),
  ],
  [
    'switch',
    'schalter|light switch|lichtschalter|ein ausschalter|steckdosenschalter|wippschalter|switch|light switches',
    plate(paper) + path('M14 12h20v24H14Z', grey) + path('M14 12h20l-3 19H11Z', sky) +
    dot(23, 17, 2, teal),
    8,
  ],
  [
    'dimmer',
    'dimmer|dimmer switch|lichtdimmer|drehdimmer|dimmerschalter',
    plate(cream) + dial(paper) + dots([[11, 13], [15, 9], [22, 9]], 1.3, slate),
    -8,
  ],
  [
    'timer',
    'zeitschaltuhr|timer switch|zeitschalter|zeitschaltuhren|plug timer|socket timer|light timer',
    box(9, 5, 30, 38, 5, paper) + dot(24, 18, 10, sky, 2.4) + line('M24 11v7l5 3') +
    dots([[19, 35], [29, 35]], 2.7),
    15,
  ],
  [
    'motion-sensor',
    'bewegungsmelder|motion sensor|bewegungssensor|bewegungsmelder außen|motion detector|motion sensors',
    box(9, 6, 30, 33, 4, steel) + box(12, 9, 24, 9, 2, slate) + dot(24, 30, 12, paper, 2.2) +
    line('M17 29h14m-12 6h10M24 23v15', grey, 2.6),
    10,
  ],
  [
    'smoke-alarm',
    'rauchmelder|smoke alarm|rauchwarnmelder|feuermelder|smoke detector|smoke detectors|smoke alarms',
    path('M5 19h38v10q-19 19-38 0Z', grey) + oval(24, 19, 19, 12, paper) +
    oval(24, 19, 9, 5, grey, 2) + dot(24, 19, 2.4, red) + line('M13 31v3m7-1v5m8-5v5m7-7v3', slate, 2.2),
    -14,
  ],
  [
    'doorbell',
    'klingel|doorbell|türklingel|haustürklingel|door bell|doorbells|klingelknopf',
    box(10, 5, 28, 38, 6, grey) + at(24, 19, .52, bell) + dot(24, 34, 4, paper, 2),
    -12,
  ],
  [
    'cable',
    'kabel|cable|stromkabel|elektrokabel|anschlusskabel|cables|power cable|electric cable|wire cable',
    cord + box(6, 29, 10, 9, 2, slate) + line('M9 37l-3 4m8-4v5', wood, 2.6),
    9,
  ],
  [
    'cable-ties',
    'kabelbinder|cable ties|kabelbinder schwarz|kabelbinder weiß|cable tie|zip ties|zip tie|tie wraps',
    at(15, 23, .84, tie(slate), -15) + at(30, 25, .89, tie(blue), 16),
  ],
  ['cable-reel', 'kabeltrommel|cable reel|kabelrolle|extension reel|cord reel', spool(slate, red), 10],
  [
    'cable-duct',
    'kabelkanal|cable duct|kabelkanäle|kabelschacht|cable trunking|wire channel|cable channel',
    path('M6 25 29 8l13 5v13L19 41 6 36Z', grey) + path('M7 25l12 4 23-16-13-5Zm12 4v11', snow) +
    path('M8 28l8 3v6l-8-3Z', slate),
    -8,
  ],
  [
    'insulating-tape',
    'isolierband|electrical tape|isoband|isolierband schwarz|elektroisolierband|insulating tape',
    tapeRing(slate, steel) + path('M9 23 5 38l14-4Z', slate),
    -17,
  ],
  [
    'junction',
    'abzweigdose|junction box|verteilerdose|abzweigdosen|electrical junction box',
    box(7, 7, 34, 34, 5, steel) + box(4, 18, 40, 12, 4, grey) + box(17, 4, 14, 40, 3, grey) +
    box(11, 11, 26, 26, 5, paper) + dots([[17, 17], [31, 17], [17, 31], [31, 31]], 2.4, slate),
    9,
  ],
  [
    'terminal',
    'lüsterklemme|terminal block|lüsterklemmen|kabelklemme|kabelklemmen|screw terminal|wire connector',
    box(5, 15, 38, 18, 5, grey) +
    [12, 24, 36].map((x) =>
      box(x - 5, 10, 10, 27, 3, cream) + dot(x, 23, 4, steel, 1.7) + line(`M${x - 2} 23h4`)
    ).join(''),
    -17,
  ],
  [
    'fuse',
    'sicherung|fuses|sicherungen|schmelzsicherung|feinsicherung|elektrische sicherung|fuse',
    box(17, 7, 14, 34, 3, sky) + box(15, 5, 18, 10, 1, steel) + box(15, 33, 18, 10, 1, steel) +
    line('M24 15l-4 8h8l-4 10', orange, 2.6),
    31,
  ],
  [
    'adapter',
    'adapter|adapter|reiseadapter|steckdosenadapter|steckadapter|travel adapter|power adapter|adaptor',
    line('M18 17V5m12 12V5', slate, 4) + box(9, 13, 30, 29, 6, paper) +
    at(24, 27, .73, socket(sky, ink)),
    14,
  ],
  [
    'power-supply',
    'netzteil|power supply|ladegerät|steckernetzteil|usb netzteil|usb ladegerät|handyladegerät|phone charger|charger|usb charger|charger plug|ac adapter',
    line('M19 16V5m11 11V5', slate, 4.3) + box(10, 13, 28, 29, 6, cream) +
    box(16, 23, 16, 11, 3, steel) + line('M20 28h8', slate, 3),
    -19,
  ],
  [
    'charging',
    'ladekabel|charging cable|usb kabel|usb c kabel|usb c ladekabel|handyladekabel|charging cord|phone cable|usb cable|usb c cable|lightning cable',
    flex('M12 21q0 20 12 20t12-20', blue) + at(13, 16, .52, cableEnd(grey), 15) +
    at(35, 16, .56, cableEnd(paper), -12),
    7,
  ],
  [
    'heater',
    'heizlüfter|fan heater|heizgerät|elektroheizung|electric heater|space heater',
    box(9, 6, 30, 35, 6, slate) + box(13, 16, 22, 20, 2, rust) + line('M19 19v13m10-13v13', gold, 3.4) +
    line('M15 26h18', orange, 2.4) + dots([[18, 11], [29, 11]], 2, grey),
    -9,
  ],
  [
    'aircon',
    'klimaanlage|air conditioner|klimagerät|klimageräte|air conditioning|aircon|ac unit',
    box(5, 8, 38, 23, 5, paper) + box(9, 20, 30, 8, 2, sky) + line('M15 24h18') +
    line('M14 34l-4 6m14-6v8m9-8 4 6', blue, 3.3) + dot(35, 14, 2.4, teal),
    -6,
  ],
  [
    'fan',
    'ventilator|fan|tischventilator|lüfter|electric fan|desk fan|standing fan',
    box(12, 34, 24, 9, 3, steel) + at(24, 21, .89, fan),
    10,
  ],
];
