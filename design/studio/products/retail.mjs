import {
  at,
  berry,
  blue,
  blush,
  coral,
  cream,
  dot,
  gold,
  green,
  grey,
  ink,
  leaf,
  line,
  mint,
  orange,
  oval,
  paper,
  path,
  red,
  sky,
  slate,
  straw,
  teal,
} from './ink.mjs';
import { snowSeal } from './frozen.mjs';
import { peach, pear, strawberry } from './fruit.mjs';
import { corn } from './vegetables.mjs';
import { packet } from './vessels.mjs';

// A narrow tapered end and one continuous fat cap. Keep the centre solid
// so it still reads differently from the eye of a rib steak.
const strip = path('M4 21q0-9 10-9h19q9 0 9 10v10q0 7-10 7L8 35q-4-1-4-6Z', berry) +
  path('M4 25q0-10 13-11h16q9 0 9 10 0 11-11 9L8 30q-4 0-4-5Z', red) +
  path('M4 25Q2 12 15 11l17 1q8 0 10 9-16-5-26-3-7 0-12 7Z', cream) +
  line('M14 24q4-3 9-1m6 5 5-4', blush, 2.8);

// Meaty short ribs with a marbled seam and broad, short ends of bone.
const beefRibs = path(
  'M10 26h6l-3 12q-2 5-7 1Zm11 0h6l-1 15q-4 4-7 0Zm11 0h6l2 13q-4 4-7 1Z',
  cream,
) +
  path('M6 14Q8 5 17 9q5-5 13-2 13-2 12 10l-2 14q-6 4-12 2-6 3-13 0-5 1-10-3Z', berry) +
  path('M6 14Q8 5 17 9q5-5 13-2 13-2 12 10l-2 8q-6 4-12 2-6 3-13 0-5 1-10-3Z', red) +
  line('M10 17q5-4 13 0t14-2', blush, 3.8) + line('M17 13l-2 14m15-16-2 16');

const block = path('M5 18 15 10h28v20l-10 8H5Z', gold) +
  path('M5 18 15 10h28l-10 8Z', cream) + path('M5 18h28v20H5Z', straw) +
  path('M24 18 34 10h9v20l-10 8h-9l3-7-3-4 3-4Z', red) +
  line('M24 18h9l10-8M33 18v20', ink) +
  dot(13, 25, 3.5, gold, 1.9) + dot(19, 32, 2.2, orange);

// The full-height label leaves space for the stem of a pear and the steam
// above the soup. At list size the pictures are only twelve pixels across.
const tin = (base, label, art) =>
  path('M8 10v28q0 6 16 6t16-6V10Z', label) +
  path('M8 35q16 6 32 0v3q0 6-16 6T8 38Z', base) +
  oval(24, 10, 16, 5, grey) + line('M16 10h6', slate) + at(24, 26.5, .41, art);
const salmonCut = path(
  'M12 42C-5 27 3 5 24 5s29 22 12 37l-9-9q10-15-3-15t-3 15Z',
  coral,
  3.8,
) + line('M8 21l8 3m16 0 8-3M19 9l1 5m9-5-1 5', paper, 3.8);
const hotBowl = path('M2 21h44Q43 42 24 42T2 21Z', teal, 3.8) +
  oval(24, 21, 22, 6, orange, 3.4) +
  line('M12 9q-4-3 0-6m12 6q-4-3 0-6m12 6q-4-3 0-6', ink, 3.6);

// Leave the top-right of the pack clear for the same snow seal used by
// the other frozen vegetables. Keep a loose kernel beside the ear of corn.
const frozen = (colour, mark) => packet(colour, blue, mark) + at(26, 21, .88, snowSeal);
const pods = path('M6 13Q5 32 26 41l3-6Q13 24 13 11Z', green, 3.1) +
  path('M16 8q3 19 22 26l3-6Q27 21 22 7Z', leaf, 3.3) +
  line('M10 12 7 8', ink, 3.2);
const ear = at(17, 24, .69, corn, -18) +
  path('M33 36q-5-10 4-10t4 10q-4 6-8 0Z', gold, 3);

export const retail = [
  [
    'striploin',
    'Striploin-Steak|Strip loin steak|striploin|strip loin|striploin steak|striploin steaks|strip loin steaks|beef striploin|beef strip loin|beef striploin cuts|beef strip loin cuts|strip steak|strip steaks|new york strip steak|new york strip|ny strip steak|striploinsteak|striploinsteaks',
    strip,
    -22,
  ],
  [
    'beef-ribs',
    'Rinderrippen|Beef ribs|rinderrippe|rinderrippchen|rippchen vom rind|querrippe vom rind|rinderquerrippe|beef rib|beef rib cuts|short ribs|beef short rib|beef short ribs|beef back ribs|short ribs vom rind',
    beefRibs,
    8,
  ],
  [
    'block-cheese',
    'Käse am Stück|Block cheese|käseblock|käse im block|blockkäse|stück käse|block of cheese|cheese block|cheese blocks|cheese brick|brick of cheese',
    block,
    -10,
  ],
  [
    'canned-salmon',
    'Dosenlachs|Canned salmon|lachs aus der dose|lachs in der dose|lachs in dosen|lachskonserve|lachs dose|tinned salmon|tin of salmon|can of salmon|salmon in a can|canned pink salmon|canned red salmon|canned wild salmon',
    tin(teal, sky, salmonCut),
    8,
  ],
  [
    'canned-soup',
    'Suppenkonserve|Canned soup|suppe aus der dose|suppe in dosen|suppe aus dosen|suppe in der dose|suppe dose|suppen in dosen|suppendose|dosensuppen|canned soups|tin of soup|can of soup|tinned soup|tinned soups|soup can|soup cans|soup in a can',
    tin(red, cream, hotBowl),
    -7,
  ],
  [
    'canned-peaches',
    'Dosenpfirsiche|Canned peaches|dosenpfirsich|pfirsichdose|pfirsich dose|pfirsiche dose|pfirsiche aus der dose|pfirsich aus der dose|pfirsiche in dosen|pfirsiche in der dose|pfirsichhälften dose|canned peach|tinned peaches|can of peaches|tin of peaches|canned peach halves|canned sliced peaches|canned peach slices',
    tin(orange, cream, peach),
    6,
  ],
  [
    'canned-pears',
    'Dosenbirnen|Canned pears|dosenbirne|birnendose|birnen dose|birnen aus der dose|birne aus der dose|birnen in dosen|birnen in der dose|birnenhälften dose|canned pear|tinned pears|can of pears|tin of pears|canned pear halves|canned sliced pears|canned pear slices',
    tin(green, paper, pear),
    -8,
  ],
  [
    'frozen-green-beans',
    'TK-Brechbohnen|Frozen green beans|tk grüne bohnen|tk prinzessbohnen|tk buschbohnen|tk fisolen|brechbohnen tk|grüne bohnen tk|gefrorene grüne bohnen|gefrorene brechbohnen|gefrostete brechbohnen|grüne bohnen tiefgekühlt|tiefgekühlte grüne bohnen|tiefkühlfisolen|frozen french beans|frozen string beans|frozen cut green beans|green beans frozen',
    frozen(cream, pods),
    -6,
  ],
  [
    'frozen-corn',
    'TK-Mais|Frozen corn|mais tk|tk zuckermais|tk maiskörner|tk gemüsemais|tiefkühlmais|gefrorener mais|gefrorene maiskörner|tiefgekühlter mais|mais tiefgekühlt|frozen sweet corn|frozen sweetcorn|frozen corn kernels|frozen whole kernel corn|corn frozen|sweetcorn frozen',
    frozen(mint, ear),
    7,
  ],
  [
    'frozen-strawberries',
    'TK-Erdbeeren|Frozen strawberries|tk erdbeere|tkerdbeeren|erdbeeren tk|tiefkühlerdbeeren|tiefkühl erdbeeren|erdbeeren gefroren|erdbeeren tiefgekühlt|gefrorene erdbeeren|tiefgekühlte erdbeeren|frozen strawberry|frozen whole strawberries|frozen sliced strawberries|strawberries frozen',
    frozen(blush, at(20, 27, .78, strawberry, -36)),
    -5,
  ],
];
