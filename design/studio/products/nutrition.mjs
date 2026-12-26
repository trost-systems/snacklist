import {
  at,
  blue,
  box,
  brown,
  cocoa,
  cream,
  dot,
  dots,
  gold,
  grey,
  ink,
  leaf,
  line,
  mint,
  navy,
  olive,
  orange,
  paper,
  path,
  red,
  sky,
  snow,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { bottle, carton, crate, drop, grain, jar, packet, pot, sack, tub, wave } from './vessels.mjs';
import { almond, cashew, date, pistachio } from './nuts.mjs';
import { hazel } from './breakfast.mjs';
import { leafPair } from './bath.mjs';
import { loaf } from './bread.mjs';
import { pour } from './sauces.mjs';
import { dumbbell, protein } from './care.mjs';

const bolt = path('M25 4h13L27 19h12L12 44l6-20H8Z', gold, 3.8);
const seal = at(34, 31, .46, dumbbell, -21);
const treat = (hue, colour, mark) =>
  path('M5 10 13 13h22l8-3v28l-8-3H13l-8 3Z', colour) +
  box(11, 13, 26, 22, 3, hue) + at(24, 24, .51, mark);
const shake = (hue, mark) =>
  path('M15 12h18l4 14-4 5 4 5v6H11v-6l4-5-4-5Z', hue) +
  box(19, 5, 10, 9, 2, grey) + box(14, 11, 20, 7, 2, navy) + at(24, 29, .46, mark);
const weights = (shade) => at(24, 24, .94, dumbbell, -25) + at(34, 11, .42, drop(shade));
const drips = dots([[16, 16], [31, 14], [26, 31], [12, 35]], 6, paper, 3);
const cacao = path('M9 33Q1 8 23 5t15 22Q29 43 9 33Z', brown, 3.8) +
  line('M6 38 34 8M18 18l1 9M24 13l6 3M11 24l4 1', cream, 3.3);
const fruitDisc = (colour, stamp) =>
  dot(24, 23, 19, colour, 3.2) + dots([[13, 17], [34, 21], [14, 32], [31, 32]], 2.2, brown) +
  at(24, 23, .5, stamp);
const square = (hue) => box(6, 5, 36, 38, 7, hue, 3) + line('M15 13h16M15 23h10M15 32h6', cream, 3.4);
const seeds = dots([[17, 10], [28, 11], [32, 19], [38, 24], [14, 18]], 1.8, cream);
export const nutrition = [
  [
    'protein-bar',
    'Proteinriegel|Protein bar|protein riegel|protein bar schoko|eiweißriegel|eiweiß riegel|high protein riegel|riegel high protein|fitnessriegel|protein bars|high protein bars|protein snack bar|protein bars chocolate',
    at(24, 24, .87, treat(cocoa, mint, dumbbell), -25),
  ],
  [
    'energy-bar',
    'Energieriegel|Energy bar|energie riegel|energieriegel sport|energieriegel hafer|energy riegel|energieriegel nuss|powerbar|sport riegel|sports bar|energy bars|sports bars|fuel bar',
    at(24, 24, .88, treat(straw, red, bolt), 22),
  ],
  [
    'raw-bar',
    'Dattelriegel|Date bar|dattel riegel|fruchtriegel|obstriegel|dattelriegel kakao|rohkostriegel|fruchtschnitte|fruchtschnitten|date bars|fruit bar|fruit bars|raw fruit bar|raw bars',
    treat(cream, wood, date),
    -9,
  ],
  [
    'mixed-nut-bar',
    'Nussriegel|Nut bar|nuss riegel|nussriegel mix|nussriegel honig|nüsse riegel|nussriegel mischung|nut bars|mixed nut bar|mixed nut bars|nuts and seeds bar',
    treat(leaf, olive, hazel) + at(34, 14, .39, almond, 25),
    11,
  ],
  [
    'protein-pudding',
    'Proteinpudding|Protein pudding|protein pudding|high protein pudding|proteinpudding schoko|proteinpudding vanille|protein pudding schoko|eiweißpudding|eiweiß pudding|high protein schoko pudding|protein desserts|protein dessert|chocolate protein pudding',
    pot(cocoa, blue, dumbbell) + line('M32 13l6-8', ink, 3.1),
    -8,
  ],
  [
    'protein-yogurt',
    'Proteinjoghurt|Protein yogurt|protein joghurt|protein jogurt|proteinjogurt|high protein joghurt|hochprotein joghurt|eiweißjoghurt|eiweiß joghurt|high protein yogurt|high protein yoghurt|protein yoghurt|protein yoghurts|protein yogurts',
    tub(snow, navy, dumbbell),
    8,
  ],
  [
    'protein-quark',
    'Proteinquark|Protein quark|protein quark|eiweißquark|high protein quark|quark high protein|quark protein|high protein curd',
    pot(blue, paper, weights(sky)),
    -6,
  ],
  [
    'protein-milk',
    'Proteinmilch|Protein milk|protein milch|eiweißmilch|high protein milch|milch high protein|high protein milk|protein rich milk|protein chocolate milk',
    carton(navy, cream, dumbbell),
    -6,
  ],
  [
    'protein-bread',
    'Eiweißbrot|Protein bread|proteinbrot|eiweiß brot|protein brot|low carb brot|brot low carb|high protein brot|high protein bread|high protein loaf|low carb bread',
    at(23, 23, .88, loaf(brown, tan) + seeds) + seal,
    -9,
  ],
  [
    'plant-protein',
    'Veganes Proteinpulver|Plant protein powder|pflanzliches proteinpulver|veganes protein|veganes eiweißpulver|protein vegan|proteinpulver vegan|veganes protein pulver|vegan protein powder|plant based protein powder|vegan protein|plant protein',
    protein(leaf, teal, dumbbell) + at(33, 14, .42, leafPair),
    6,
  ],
  [
    'iso-drink',
    'Isogetränk|Sports drink|isodrink|isogetränke|isotonisches getränk|iso drink|iso getränk|sportgetränk|sportgetränke|isotonische getränke|isotonisch|elektrolytgetränk|elektrolyt getränk|isotonic drink|sports drinks|sports beverage|electrolyte drink',
    shake(blue, bolt),
    7,
  ],
  [
    'water-flavour',
    'Getränkepulver|Drink mix powder|getränkepulver wasser|wasserzusatz|wasseraroma|getränkepulver portion|geschmackspulver|geschmack für wasser|wasser mit geschmack pulver|drink mix|flavour drops|water flavouring|water flavoring|powdered drink mix',
    at(17, 26, .76, packet(leaf, teal, drop(sky)), -12) +
    at(31, 22, .79, packet(straw, orange, wave(red)), 6),
  ],
  [
    'glucose',
    'Traubenzucker|Glucose tablets|traubenzuckerplättchen|traubenzucker bonbons|traubenzuckertäfelchen|dextrose|dextro energy|dextro|trauben zucker|glucose tabs|dextrose tablets|glucose sweets',
    crate(straw, orange, bolt) + at(34, 34, .5, square(paper), 16),
    -6,
  ],
  [
    'birch',
    'Birkenzucker|Xylitol|xylit|xylitol zucker|xucker|birken zucker|xylitzucker|xylit zucker|birch sugar|xylitol sweetener',
    sack(cream, olive, leafPair) + line('M15 17l3 13m0-16 2 9', wood, 2.1),
    -7,
  ],
  [
    'erythritol',
    'Erythrit|Erythritol|erythritol pulver|erythrit pulver|erythrit zucker|erythritol zucker|erythrid|erytrit|erythritol sweetener|powdered erythritol',
    packet(snow, blue, drips),
    6,
  ],
  [
    'rice-syrup',
    'Reissirup|Rice syrup|reis sirup|reissirup bio|bio reissirup|brauner reissirup|brown rice syrup|rice malt syrup',
    pour(gold, orange, grain(cream)),
    7,
  ],
  [
    'date-syrup',
    'Dattelsirup|Date syrup|dattel sirup|dattelsüße|dattelsüsse|dattelhonig|dattelsirup bio|date honey|date molasses|dates syrup',
    bottle(brown, tan, date),
    -9,
  ],
  [
    'pistachio-spread',
    'Pistaziencreme|Pistachio spread|pistazienmus|pistazien creme|pistazien mus|pistazienbutter|pistazienaufstrich|pistazienpaste|pistachio butter|pistachio cream|pistachio paste',
    jar(leaf, olive, pistachio),
    8,
  ],
  [
    'almond-spread',
    'Mandelmus|Almond butter|mandel mus|mandelcreme|mandelbutter|mandelpaste|weißes mandelmus|mandelmus weiß|mandelmus braun|braunes mandelmus|mandelaufstrich|almond spread|almond paste|almond cream',
    jar(tan, paper, almond),
    -7,
  ],
  [
    'cashew-spread',
    'Cashewmus|Cashew butter|cashew mus|cashewbutter|cashewcreme|cashewaufstrich|cashewpaste|cashew spread|cashew cream|cashew paste',
    jar(cream, wood, cashew),
    7,
  ],
  [
    'cacao-nibs',
    'Kakaonibs|Cacao nibs|kakao nibs|kakaosplitter|kakao splitter|cocoa nibs|raw cacao nibs|cacao beans',
    packet(wood, cocoa, cacao) + dots([[34, 32], [41, 37], [34, 41]], 2.6, cocoa, 1.5),
    -5,
  ],
  [
    'energy-balls',
    'Energiekugeln|Energy balls|energy balls|energyballs|energiebällchen|dattelkugeln|dattelbällchen|dattel kugeln|proteinbällchen|date balls|energy bites|protein balls',
    at(16, 28, .54, fruitDisc(tan, hazel)) + at(25, 15, .55, fruitDisc(wood, date)) +
    at(33, 32, .51, fruitDisc(tan, almond)),
    7,
  ],
];
