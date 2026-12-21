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
  gold,
  green,
  lavender,
  leaf,
  line,
  mint,
  navy,
  orange,
  oval,
  paper,
  path,
  pink,
  plum,
  sky,
  slate,
  snow,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { aerosol, bubbles, cross } from './cleaning.mjs';
import {
  bottle,
  drop,
  flask,
  flower,
  grain,
  heart,
  pump,
  sack,
  shine,
  tub,
  tube,
  wave,
} from './vessels.mjs';
export const squeeze = (hue, lid, mark) =>
  path('M17 7h14q9 7 6 22l-5 12H16l-5-12Q7 14 17 7Z', hue) +
  box(14, 36, 20, 7, 3, lid) + at(24, 22, .55, mark);
export const lotion = (hue, lid, stamp) =>
  path('M12 14q10-12 24 0l-2 12 2 14q-10 6-24 0l2-14Z', hue) +
  box(16, 5, 16, 8, 2, lid) + at(24, 26, .55, stamp);
export const oil = (hue, head, mark) =>
  path('M12 24q0-7 12-10 12 3 12 10l3 13q0 6-15 6T9 37Z', hue) + box(16, 7, 16, 10, 3, head) +
  box(20, 4, 8, 6, 2, paper) + at(24, 30, .48, mark);
export const leafPair = path('M18 37q-11-2-12-19 18-3 19 14Q23 10 43 6 50 38 18 37Z', leaf, 3.8) +
  line('M24 42 23 30 35 17', green, 3.5);
const refill = (shade, stamp) =>
  path('M8 16 26 6l12 9 2 27H8Z', shade) +
  path('M26 10l6-6 10 6-5 8Z', teal) + at(24, 28, .53, stamp);
const sprayHead = path('M15 16V9h5V5h10v4h4v7Z', slate);
const showerCap = path('M9 33Q1 28 8 20q-4-10 8-11 6-9 13-2 12-2 11 11 9 6 0 15Z', blush) +
  path('M9 33q13-8 31 0l-2 7q-14-6-27 0Z', pink) + dots([[15, 20], [23, 14], [32, 20]], 2.6, coral);
const crystal = path('M6 17 19 7l10 12-9 14L6 31Zm18 15 9-10 10 7-5 12H25Z', lavender, 3.3);
const rose = flower(pink, blush);
const perfumeBulb = oval(37, 13, 6, 5, pink, 2.4) + line('M23 10h10');
export const bath = [
  [
    'shower-gel',
    'duschgel|shower gel|duschbad|duschcreme|duschzeug|fa|body wash|shower wash|shower cream|duschlotion|dusch gel|duschgel herren|duschgel damen|duschgel sensitiv',
    squeeze(mint, teal, bubbles(snow)),
    13,
  ],
  [
    'bubble-bath',
    'badezusatz|bubble bath|schaumbad|badeschaum|badekonzentrat|bath foam|bath soak',
    flask(blue, navy, bubbles(sky)) + at(35, 14, .43, bubbles(mint)),
    -7,
  ],
  [
    'bath-salt',
    'badesalz|bath salts|badesalze|bath salt|badesalz lavendel|badesalz rose|epsom salts',
    sack(blush, pink, crystal),
    -6,
  ],
  [
    'bath-bomb',
    'badekugel|bath bomb|badekugeln|badebombe|badebomben|bath bombs',
    dot(21, 27, 15, pink, 2.6) + path('M6 27q7-7 15 0t15 0q-4 17-17 14Q8 38 6 27Z', lavender) +
    at(34, 12, .4, shine()) + dots([[12, 9], [39, 24]], 2.6, mint, 2),
    9,
  ],
  ['shower-cap', 'duschhaube|shower cap|duschkappe|duschenkappe|shower caps|badehaube', showerCap, -17],
  [
    'liquid-soap',
    'flüssigseife|liquid soap|seife flüssig|seife spender|seifenspender gefüllt|liquid hand soap|flüssig seife',
    pump(sky, blue, bubbles(mint)),
    8,
  ],
  [
    'hand-soap',
    'handseife|hand soap|handwaschseife|hand wash|handwash|hand seife|händeseife|handseifen|handseife flüssig',
    at(24, 24, .94, pump(blush, berry, flower(pink)), -10),
  ],
  [
    'soap-refill',
    'seife nachfüllpack|soap refill|handseife nachfüllpack|flüssigseife nachfüllpack|nachfüllseife|nachfüllpack seife|handseife nachfüller|hand soap refill|liquid soap refill|refill hand soap|seifennachfüller',
    refill(mint, bubbles(snow)),
    7,
  ],
  [
    'hand-gel',
    'handdesinfektion|hand sanitizer|handdesinfektionsmittel|händedesinfektion|händedesinfektionsmittel|desinfektionsgel|hand sanitiser|hand gel|sanitizer|sanitiser|handdesinfektionsgel',
    pump(mint, teal, cross(navy)),
    12,
  ],
  [
    'body-lotion',
    'bodylotion|body lotion|körperlotion|body lotion sensitiv|körpercreme|body cream|bodylotion sensitiv|bebe',
    lotion(blush, pink, drop(cream)),
    -12,
  ],
  [
    'body-milk',
    'körpermilch|body milk|bodymilk|body milk lotion|body milch|körperpflege milch',
    bottle(paper, blue, heart(blue)),
    11,
  ],
  ['body-oil', 'körperöl|body oil|pflegeöl|bodyoil|body oil spray', oil(straw, orange, leafPair), 10],
  ['massage-oil', 'massageöl|massage oil|massage öl|massage oils', oil(orange, berry, rose), -9],
  [
    'massage-gel',
    'massagegel|massage gel|massage gel kühlend|massagegel kühlend',
    at(23, 25, .89, tube(lavender, plum, wave(plum)), 12),
  ],
  [
    'tea-tree',
    'teebaumöl|tea tree oil|teebaum öl|tea tree|teatree oil',
    bottle(brown, slate, grain(leaf)),
    -10,
  ],
  [
    'hand-cream',
    'handcreme|hand cream|hand creme|handcremes|handbalsam|hand lotion|handcream|hand moisturizer',
    at(25, 25, .88, tube(blush, coral, flower(paper, orange)), -14),
  ],
  [
    'shea',
    'sheabutter|shea butter|shea butter creme|karitébutter|sheabutter natur',
    tub(cream, tan, grain(wood)),
    8,
  ],
  [
    'spray',
    'spray|spray|sprühflasche|sprayflasche|sprays|spray bottle',
    box(11, 14, 26, 29, 4, blue) + sprayHead + line('M18 21v13', sky, 3.2) +
    dots([[37, 6], [41, 11]], 1.9, teal),
    12,
  ],
  [
    'deodorant',
    'deo|deodorant|deodorants|axe|axe deo|deo männer|deo frauen|deo ohne aluminium|deo fresh',
    box(13, 5, 22, 38, 10, mint) + path('M13 18q-1-14 11-14t11 14Z', teal) +
    at(24, 29, .46, drop(sky)),
    -15,
  ],
  [
    'roll-on',
    'deoroller|roll on deodorant|deodorant roll on|deo roll on|deo roller|roller deo|roll on|deo rollon|deo rolle',
    dot(24, 13, 9, sky, 2.5) + path('M12 15h24l3 15q1 14-15 14T9 30Z', blush) +
    box(11, 15, 26, 6, 2, coral) + line('M16 28v6', paper, 3),
    13,
  ],
  [
    'deo-spray',
    'deospray|deodorant spray|deo spray|spray deo|body spray|spray deodorant',
    aerosol(sky, navy, wave(teal)),
    12,
  ],
  [
    'deo-stick',
    'deostick|deodorant stick|deo stick|stick deodorant|deostifte|deostift',
    box(10, 8, 28, 34, 6, lavender) + box(10, 6, 28, 15, 4, plum) +
    at(24, 29, .32, flower(blush)) + box(18, 36, 12, 6, 2, plum),
    -9,
  ],
  [
    'antiperspirant',
    'antitranspirant|antiperspirant|anti transpirant|anti perspirant|antitranspirant deo|deo antitranspirant',
    aerosol(paper, blue, path('M7 6h34v20l-17 17L7 26Z', sky, 4) + line('M17 21l6 6 9-12', navy, 4)),
    -11,
  ],
  [
    'perfume',
    'parfüm|perfume|parfum|parfüms|duft|eau de parfum|fragrance|perfumes',
    box(15, 6, 14, 13, 3, gold) + perfumeBulb + oval(23, 29, 17, 14, blush) + at(23, 29, .54, rose),
    10,
  ],
  [
    'cologne',
    'eau de toilette|cologne|eau de cologne|kölnisch wasser|edt|herrenparfum',
    box(10, 14, 28, 29, 6, teal) + box(15, 4, 18, 12, 2, slate) + box(14, 21, 20, 11, 1, mint) +
    line('M18 26h12'),
    -8,
  ],
  [
    'washcloth',
    'waschlappen|flannel|waschhandschuh|waschtuch|washcloth|wash cloth|gesichtstuch|washcloths',
    box(27, 4, 9, 11, 4, teal) + box(9, 8, 30, 35, 6, sky) + path('M10 31h28v6H10Z', teal) +
    dots([[17, 15], [24, 18], [31, 15], [16, 23], [31, 23]], 1.9, blue),
    10,
  ],
  [
    'towel',
    'handtuch|towel|handtücher|frottee|badetuch|badetücher|duschtuch|bath towel|towels|terry cloth|bath towels|hand towel',
    path('M7 11h30v30H7Z', mint) + path('M13 7h28v28H13Z', sky) +
    line('M18 13v13m-4 2h26m-26 5h26', teal, 2.7),
    -10,
  ],
];
