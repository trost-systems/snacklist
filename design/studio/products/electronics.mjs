import {
  at,
  berry,
  blue,
  box,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  grey,
  ink,
  lavender,
  line,
  mint,
  mirror,
  navy,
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
  teal,
  violet,
  wood,
} from './ink.mjs';

import { drop, heart, shine } from './vessels.mjs';
const display = (fill, back = slate) =>
  box(4, 8, 40, 26, 4, back) + box(8, 12, 32, 18, 1, fill, 2) + line('M14 21l5-5m1 8 6-7', paper, 2.4);
const phone = (shade) =>
  box(12, 5, 24, 38, 5, slate) + box(15, 9, 18, 28, 2, shade, 1.8) +
  line('M19 18l4-4m0 8 6-7', paper, 2.6) + dot(24, 40, 1.4, paper);
const base = box(6, 14, 36, 23, 4, sky) + box(11, 21, 26, 16, 2, slate);
const media = (colour, art) =>
  box(14, 4, 20, 40, 6, colour) + dot(19, 10, 2.2, red, 1.8) + line('M25 10h4') +
  dot(24, 23, 7, paper, 2) + at(24, 23, .28, art) + dots([[19, 35], [24, 35], [29, 35]], 1.6);
const jack = (shade, top, face) =>
  box(16, 5, 16, 12, 1, steel) + box(12, 15, 24, 28, 4, shade) + box(12, 14, 24, 7, 2, top) +
  line('M21 9v2m6-2v2') + at(24, 31, .45, face);
const pad = (shade) => path('M7 6h28l6 9v27H7Z', shade) + line('M14 13v5m6-5v5m6-5v5m6-5v5', gold, 3.8);
const paperIn = box(11, 5, 26, 18, 2, paper) + line('M16 10h12');
const ear = box(19, 14, 10, 28, 5, paper) + oval(20, 16, 12, 10, snow) + oval(15, 16, 3, 5, slate);
const router = (shade) =>
  box(4, 19, 40, 19, 4, shade) + line('M8 28h32') + dots([[12, 33], [19, 33], [26, 33]], 1.6, green);
export const electronics = [
  [
    'monitor',
    'Bildschirm|Monitor|monitor|bildschirme|pc monitor|computerbildschirm|bildschirm pc|displays|computer screen|computer monitor|screen',
    box(20, 28, 8, 12, 1, grey) + line('M14 40h20', ink, 3.2) + display(sky),
    6,
  ],
  [
    'laptop',
    'Laptop|Laptop|laptops|notebook pc|macbook|notebook computer|computer|rechner|pc',
    at(24, 22, .86, display(mint, grey)) +
    path('M8 31h32l4 9H4Z', grey) + line('M20 36h8'),
    -5,
  ],
  [
    'television',
    'Fernseher|TV|fernsehgerät|fernsehen|smart tv|television|tv set',
    line('M14 33l-6 6m26-6 6 6', ink, 3.3) + display(blue) +
    at(24, 21, .36, path('M12 5 41 24 12 43Z', paper, 4)),
    7,
  ],
  [
    'radio',
    'Radio|Radio|radios|kofferradio|küchenradio|tragbares radio|batterieradio|portable radio|dab radio',
    line('M11 19 24 5', ink, 3) + box(4, 15, 40, 26, 4, gold) + dot(17, 29, 8, cream, 2.5) +
    dot(17, 29, 3) +
    box(28, 21, 11, 6, 1, paper, 2) + dots([[31, 34], [37, 34]], 2.2),
    -7,
  ],
  [
    'phone',
    'Handy|Phone|handys|telefon|smartphone|smartphones|telefon mobil|mobiltelefon|mobile|mobile phone|cell phone|cellphone|iphone',
    phone(blue),
    12,
  ],
  [
    'tablet-pc',
    'Tablet|Tablet|ipad|tablet pc|tablet computer',
    box(8, 5, 32, 38, 4, grey) + box(12, 9, 24, 27, 1, sky) + line('M16 17l4-4m1 9 7-7', paper, 2.7) +
    dot(24, 39),
    -8,
  ],
  [
    'phone-case',
    'Handyhülle|Phone case|handyhüllen|handy hülle|handytasche|handycase|smartphone case|phone cover|iphone case',
    box(11, 5, 26, 38, 5, pink) + box(14, 8, 11, 11, 3, berry, 2) +
    dots([[17, 11], [22, 15]], 1.8, paper) + at(24, 28, .32, heart(cream)),
    12,
  ],
  [
    'screen-protector',
    'Displayschutzfolie|Screen protector|handyfolie|panzerglas|schutzglas|displayfolie|phone screen protector|tempered glass screen protector',
    box(8, 10, 24, 32, 4, slate) + path('M16 6h24v23l-10 9H16Z', sky) + path('M30 38v-9h10Z', paper) +
    at(25, 18, .34, shine(paper)),
    6,
  ],
  [
    'powerbank',
    'Powerbank|Power bank|power bank|power banks|portable charger|external battery|akkupack',
    box(10, 6, 28, 36, 5, teal) + box(10, 6, 28, 10, 4, grey) + line('M17 11h7m5 0h2') +
    path('M25 20 17 30h6l-2 7 11-11h-8Z', gold, 1.9),
    -12,
  ],
  [
    'mouse',
    'Computermaus|Computer mouse|funkmaus|maus|pc maus|kabelmaus|mouse|wireless mouse|usb maus',
    line('M24 13q0-12 9-7t8 0') + box(11, 12, 26, 31, 12, grey) + line('M12 26h24M24 12v13') +
    box(21, 17, 6, 8, 3, sky, 1.8),
    13,
  ],
  [
    'keyboard',
    'Tastatur|Keyboard|tastaturen|funktastatur|computertastatur|pc tastatur|wireless keyboard|computer keyboard|usb tastatur',
    box(4, 12, 40, 24, 4, steel) +
    dots([17, 23].flatMap((y) => [9, 15, 21, 27, 33, 39].map((x) => [x, y])), 1.9, paper) +
    line('M15 30h18', paper, 3.6),
    -10,
  ],
  [
    'printer',
    'Drucker|Printer|farbdrucker|drucker gerät|printers|inkjet printer',
    paperIn + base + box(14, 27, 20, 15, 1, paper) + line('M18 32h12m-12 5h8') + dot(36, 18),
    7,
  ],
  [
    'ink-cartridges',
    'Druckerpatronen|Ink cartridges|druckerpatrone|tintenpatronen|tintenpatrone|druckertinte|druckerpatrone schwarz|druckertinte schwarz|ink cartridge|printer ink|printer cartridge|ink for printer|ink cartridges black',
    box(11, 8, 26, 34, 2, slate) + box(8, 6, 32, 8, 2, grey) + at(24, 27, .56, drop(sky)) +
    line('M16 37h15', gold, 2.8),
    -10,
  ],
  [
    'printer-toner',
    'Toner|Toner|tonerkartusche|druckertoner|toner schwarz|toner cartridge|printer toner',
    box(4, 19, 40, 13, 3, grey) + box(9, 12, 30, 25, 3, slate) + box(15, 9, 18, 7, 2, steel) +
    box(13, 20, 22, 10, 2, paper),
    11,
  ],
  [
    'headphones',
    'Kopfhörer|Headphones|headset|headsets|headphones bluetooth|bluetooth kopfhörer|wireless headphones|kopfhörer kabellos',
    path('M6 30Q3 6 24 6t18 24H36Q39 12 24 12T12 30Z', navy) +
    box(5, 22, 12, 19, 5, blue) + box(31, 22, 12, 19, 5, blue),
    -11,
  ],
  [
    'earbuds',
    'Ohrhörer|Earbuds|in ears|in ear kopfhörer|airpods|inears|earphones|ear buds|wireless earbuds|in ear headphones',
    at(16, 20, .78, ear, -16) + at(32, 26, .78, mirror(ear), 14),
  ],
  [
    'speaker',
    'Lautsprecher|Speaker|soundbox|bluetooth lautsprecher|bluetooth box|boombox|musikbox|speakers|bluetooth speaker|portable speaker',
    box(10, 5, 28, 38, 5, navy) + dot(24, 14, 4, grey, 2) + dot(24, 29, 9, steel, 2.1) + dot(24, 29, 4),
    9,
  ],
  [
    'camera',
    'Kamera|Camera|kamera foto|fotokamera|fotoapparat|digital camera|cameras',
    box(16, 8, 16, 15, 3, steel) + box(5, 13, 38, 26, 4, slate) + dot(24, 26, 10, grey, 2.4) +
    dot(24, 26, 6, blue, 2) + dot(22, 24, 2, paper) +
    box(9, 17, 4, 3, 1, gold, 0),
    -8,
  ],
  [
    'sd-card',
    'Speicherkarte|SD card|sd karte|sd karten|micro sd|microsd|microsd karte|micro sd karte|sd cards|memory card|micro sd card',
    pad(slate) + box(10, 23, 28, 15, 1, paper, 2) + line('M14 28h19m-19 5h11', navy, 2.3),
    7,
  ],
  [
    'usb',
    'USB-Stick|USB stick|usbstick|usb sticks|speicherstick|flash drive|thumb drive|usb drive|usb flash drive|memory stick',
    jack(blue, navy, shine(paper)),
    21,
  ],
  [
    'hard-drive',
    'Festplatte|Hard drive|externe festplatte|ssd|hdd|external hard drive|ssd drive|hard disk',
    box(8, 5, 32, 38, 4, steel) + dot(24, 20, 11, paper, 2.2) + dot(24, 20, 3, slate, 2.1) +
    path('M28 24 37 34l-7 3Z', straw) + line('M13 38h9'),
    -11,
  ],
  [
    'remote',
    'Fernbedienung|Remote control|tv fernbedienung|fernbedienung fernseher|remote|tv remote|remote controller',
    media(slate, dot(24, 24, 10, blue, 3)),
    18,
  ],
  [
    'wifi',
    'Router|Wi-Fi router|wlan router|wifi router|modem|wlan modem|internet router|wi fi',
    line('M10 26 6 7m32 19 4-19', ink, 3.5) + router(grey),
    -7,
  ],
  [
    'hdmi',
    'HDMI-Kabel|HDMI cable|hdmi|hdmi kabel 2m|hdmi cables',
    line('M24 30q6 17 16 11', ink, 4) + path('M10 10h28v12l-6 10H16l-6-10Z', slate) +
    path('M10 10l5-5h18l5 5v8H10Z', steel) + line('M17 11h14'),
    -12,
  ],
  [
    'network',
    'Netzwerkkabel|Ethernet cable|lan kabel|lankabel|ethernet kabel|patchkabel|netzwerk kabel|network cable|patch cable|lan cable',
    path('M13 5h22v24H13Z', sky) + line('M18 9v9m6-9v9m6-9v9', wood, 3) + box(11, 21, 26, 12, 2, navy) +
    path('M18 33h12v10H18Z', blue) + line('M17 27h14', paper, 2.4),
    18,
  ],
  [
    'gaming',
    'Controller|Game controller|spielecontroller|gamepad|spielcontroller|joystick|gaming controller|video game controller',
    path('M6 17q2-9 12-6h12q11-3 12 6l2 15q0 12-12-1H16Q4 44 4 32Z', violet) +
    line('M10 21h10m-5-5v10', ink, 3) + dot(31, 22, 2.6, gold, 1.8) + dot(37, 18, 2.6, coral, 1.8),
    -9,
  ],
  [
    'disc',
    'CD|CD|cds|dvd|dvds|cd rohling|dvd rohling|blank cds|compact disc|dvd disc',
    dot(24, 24, 19, lavender, 2.5) + dot(24, 24, 6, cream, 2.4) +
    line('M10 21q1-8 9-11m11 27 6-6', paper, 3.5),
    -7,
  ],
];
