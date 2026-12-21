import {
  at,
  berry,
  blue,
  blush,
  box,
  brown,
  coral,
  cream,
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
  violet,
} from './ink.mjs';

import { aerosol, bubbles } from './cleaning.mjs';
import {
  bottle,
  curls,
  drop,
  flask,
  flower,
  grain,
  heart,
  pump,
  sack,
  sun,
  tub,
  tube,
  wave,
} from './vessels.mjs';
import { lotion, squeeze } from './bath.mjs';
export const creamPot = (shade, lid, symbol) =>
  box(6, 16, 36, 23, 7, shade) + box(6, 9, 36, 11, 4, lid) + at(24, 29, .43, symbol);
export const careTube = (shade, lid, mark, tilt = -10) =>
  at(24 - Math.sign(tilt), 25, .89, tube(shade, lid, mark), tilt);
export const vial = (hue, lid) =>
  box(12, 18, 24, 25, 5, hue) + box(20, 4, 8, 12, 4, slate) + box(15, 13, 18, 8, 2, lid);
const leafTip = path('M7 39 5 10 18 21 24 4l8 17L44 9l-7 33Z', leaf, 3.8) +
  line('M24 13v23', green, 3.2);
const mask = path('M5 19q0-15 19-15t19 15q0 17-19 25Q5 36 5 19Z', mint) +
  oval(15, 20, 5, 3.4, paper, 2) + oval(33, 20, 5, 3.4, paper, 2) + line('M20 32q4 4 8 0');
const clay = path('M3 36q2-9 10-13 3-17 17-12 8 3 8 14l6 11Z', tan, 4) +
  dots([[17, 28], [25, 18], [30, 27]], 2.8, brown);
const sunWater = at(24, 16, .7, sun()) + at(24, 34, .78, wave(blue));
export const skincare = [
  [
    'skincare',
    'pflege|skin care|hautpflege|pflegeprodukte|pflegecreme|skincare|skin care products',
    at(17, 19, .74, pump(sky, teal, heart(leaf)), -7) +
    at(30, 34, .65, tub(cream, mint, grain(leaf)), 7),
  ],
  [
    'skin-cream',
    'creme|cream for skin|hautcreme|nivea|nivea creme|cremes|skin cream|creme dose',
    creamPot(sky, navy, curls(paper)),
    -10,
  ],
  [
    'balm',
    'balsam|balm|pflegebalsam|hautbalsam|skin balm|salbe|ointment',
    creamPot(cream, green, grain(leaf)),
    13,
  ],
  [
    'cream-gel',
    'cremegel|gel cream|creme gel|gelcreme|gel creme|cream gel|gel moisturizer',
    creamPot(lavender, plum, drop(blue)),
    -12,
  ],
  [
    'gel',
    'gel|gel|pflegegel|pflege gel|hautgel|feuchtigkeitsgel|skin gel',
    squeeze(sky, blue, drop(snow)),
    11,
  ],
  [
    'lotion',
    'lotion|lotion|pflegelotion|hautlotion|skin lotion|moisturising lotion|moisturizing lotion',
    pump(paper, blue, drop(blue)),
    9,
  ],
  [
    'foam',
    'schaum|foam|reinigungsschaum|waschschaum|gesichtsschaum|foaming cleanser|cleansing foam',
    pump(lavender, violet, curls(paper)),
    13,
  ],
  [
    'aloe',
    'aloegel|aloe vera gel|aloe vera|aloe gel|aloevera|aloeveragel|aloe',
    careTube(mint, teal, leafTip),
  ],
  [
    'face-cream',
    'gesichtscreme|face cream|tagescreme|nachtcreme|feuchtigkeitscreme|gesichts creme|gesichtscrème|moisturiser|moisturizer|face moisturizer|day cream|night cream',
    creamPot(blush, pink, flower(paper, gold)),
    10,
  ],
  [
    'face-wash',
    'gesichtsreiniger|face wash|gesichtsreinigung|gesichtswaschgel|waschgel gesicht|gesichtspeeling|reinigungsgel|facial cleanser|face cleanser|facial wash',
    at(20, 24, .9, tube(snow, teal, mask), 8) + at(37, 28, .4, bubbles(sky)),
    -4,
  ],
  [
    'face-mask',
    'gesichtsmaske|face mask|masken gesicht|maske|gesichtsmasken|tuchmaske|sheet mask|skin mask|face pack|facial mask',
    mask,
    12,
  ],
  [
    'toner',
    'gesichtswasser|facial toner|hauttonic|toner gesicht|skin toner|face toner',
    lotion(mint, teal, wave(teal)),
    -12,
  ],
  [
    'micellar',
    'mizellenwasser|micellar water|mizellen reinigungswasser|mizellen wasser|mizellen lotion|micellar cleanser',
    flask(snow, pink, bubbles(blush)),
    9,
  ],
  [
    'cleansing-milk',
    'reinigungsmilch|cleansing milk|gesichtsreinigungsmilch|cleansing lotion|facial cleansing milk',
    lotion(paper, mint, grain(teal)),
    10,
  ],
  [
    'makeup-remover',
    'make up entferner|makeup remover|makeup entferner|makeupentferner|augen make up entferner|augenmakeupentferner|abschminkmittel|abschminköl|make up remover|eye makeup remover',
    bottle(blush, plum, wave(berry)),
    8,
  ],
  [
    'face-serum',
    'serum|serum|gesichtsserum|hyaluronserum|vitamin c serum|hyaluron serum|face serum|facial serum|hyaluronic acid serum',
    vial(blush, berry) + at(24, 32, .42, drop(coral)),
    -13,
  ],
  [
    'rose-water',
    'rosenwasser|rose water|rosewater|rosen wasser',
    bottle(pink, berry, flower(coral, blush)),
    -12,
  ],
  [
    'thermal-water',
    'thermalwasser|thermal water|thermalwasserspray|thermal water spray|face mist|gesichtsspray',
    aerosol(paper, sky, wave(blue)),
    -10,
  ],
  [
    'clay',
    'tonerde|clay|grüne tonerde|kosmetische tonerde|weiße tonerde|green clay|cosmetic clay',
    tub(mint, green, clay),
    -11,
  ],
  [
    'clay-powder',
    'heilerde|healing clay|heilerde pulver|heilerde maske|healing earth|clay powder',
    sack(tan, brown, clay),
    7,
  ],
  [
    'sunblock',
    'sonnencreme|sunscreen|sonnenschutz|sonnenschutzcreme|sonnencreme lsf 50|sonnencreme lsf 30|sonnencreme 50|sonnencreme 30|sonnencreme lsf50|sonnencreme lsf 50+|sunscreen spf 50|spf 50|sun block|sunblock|sun cream|suncream',
    careTube(straw, blue, sun(orange), 11),
  ],
  [
    'sun-lotion',
    'sonnenmilch|sun lotion|sonnenlotion|sonnen milk|sonnenmilch lsf 50|suntan lotion|sun milk|sunscreen lotion',
    lotion(orange, navy, sun(straw)),
    -10,
  ],
  [
    'sun-spray',
    'sonnenspray|sun spray|sonnenschutz spray|sonnenspray 50|spray sunscreen|sunscreen spray',
    aerosol(straw, orange, sun(orange)),
    11,
  ],
  [
    'after-sun',
    'after sun|after sun|aftersun|after sun lotion|after sun gel|aftersun lotion|aftersun gel',
    squeeze(sky, teal, sunWater),
    -11,
  ],
  [
    'body-scrub',
    'peeling|body scrub|körperpeeling|bodypeeling|duschpeeling|skin scrub|peeling scrub',
    creamPot(blush, coral, bubbles(straw)),
    -7,
  ],
  [
    'silicone-pads',
    'silikonpads|silicone pads|silikonpad|silikon pads|silicone pad',
    oval(18, 18, 12, 15, lavender) + oval(30, 28, 12, 15, blush) +
    dots([[25, 24], [31, 22], [36, 25], [27, 31], [34, 31], [31, 37]], 1.8, berry),
    -14,
  ],
];
