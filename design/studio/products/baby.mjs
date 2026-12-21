import {
  at,
  blue,
  blush,
  box,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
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
  pink,
  red,
  sky,
  snow,
  straw,
  tan,
  teal,
  wood,
} from './ink.mjs';

import { bowl, drop, heart, packet, pump, stars, tub } from './vessels.mjs';
import { lotion, oil } from './bath.mjs';
import { careTube, creamPot } from './skincare.mjs';
export const bear = (colour) =>
  dots([[10, 13], [38, 13]], 8, colour, 3.8) + oval(24, 25, 18, 17, colour, 3.8) +
  dots([[17, 22], [31, 22]], 2.6) + oval(24, 30, 7, 5, cream, 2.4) + dot(24, 28, 2.6);
const duck = path('M7 25 21 29q-11-18 2-23 13-5 15 11l7 6-10 4Q38 44 14 41 2 39 7 25Z', straw, 3.6) +
  dot(30, 15, 2.6) + line('M16 33h10', orange, 3.8);
const top = path('M16 14q-1-4 4-6-1-5 4-5t4 5q6 3 4 6Z', tan, 2.2);
const feedingBottle = (hue, lid) =>
  box(12, 16, 24, 27, 6, cream) + path('M12 32q11-6 24 0v5q0 6-6 6H18q-6 0-6-6Z', hue) +
  top + box(11, 13, 26, 7, 2, lid) + line('M26 25h8m-4 5h4m-8 6h8');
const formula = (body, lid, mark) =>
  box(9, 8, 30, 35, 5, body) + box(8, 5, 32, 8, 2, lid) +
  line('M12 37h24', lid, 3.3) + at(24, 25, .5, mark);
export const napkin = (hue) =>
  path('M6 9h36v15Q31 26 31 39H17Q17 26 6 24Z', paper) +
  path('M6 9h36v10H6Z', hue) + box(4, 11, 11, 6, 2, snow) + box(33, 11, 11, 6, 2, snow) +
  line('M6 24q0 14 11 15m14 0q11-1 11-15', ink, 2.7) + at(24, 27, .32, heart(pink));
export const wipes = (hue, detail) =>
  path('M10 15 6 12v26l4-3h28l4 3V12l-4 3Z', hue) + box(9, 16, 30, 18, 3, hue) +
  box(13, 20, 22, 10, 5, paper, 2) + at(24, 24, .33, detail);
const babyJar = (colour, mark) =>
  box(9, 9, 30, 33, 7, colour) + box(8, 8, 32, 9, 3, leaf) +
  box(10, 22, 28, 14, 2, cream) + at(24, 29, .37, mark);
const fruitPouch = path('M17 11h14l9 8-4 11 3 13H9l3-13-4-11Z', straw) +
  box(17, 4, 14, 9, 3, leaf) + dot(26, 30, 8.5, red, 2.35) + line('M25 21l-5-5', green, 3.4);
const appleSauce = path('M17 9Q32-4 36 7q-2 9-14 8l-1 5', leaf, 3.7) +
  path('M24 18q-21-9-18 9 2 16 18 15 17 2 18-16-2-15-18-8Z', red, 3.8);
export const baby = [
  [
    'nappy',
    'windel|diapers|pampers|windeln|windeln größe 4|windeln größe 3|windeln größe 5|windeln größe 6|windeln gr. 4|windeln 4|windeln 5|windeln 6|pampers 4|pampers 5|pampers 6|pampers größe 4|diaper|nappy|nappies|diapers size 4|size 4 nappies|baby diapers',
    napkin(sky),
    -9,
  ],
  [
    'nappy-bags',
    'windelbeutel|nappy bags|windel müllbeutel|windelmüllbeutel|windelsäcke|windelentsorgungsbeutel|nappy sacks|diaper bags|diaper disposal bags|nappy bag',
    path('M11 18V6h9v10h8V6h9v12q10 18 2 24H9q-8-7 2-24Z', lavender) + at(24, 29, .49, napkin(mint)),
    8,
  ],
  [
    'baby-wipes',
    'babytücher|baby wipes|babyfeuchttücher|baby feuchttücher|feuchttücher baby|feuchte babytücher|baby wipe|pampers feuchttücher|baby wipes sensitive',
    wipes(mint, bear(tan)) + at(25, 15, .39, heart(pink)),
    13,
  ],
  [
    'baby-bottle',
    'babyflasche|baby bottle|babyflaschen|fläschchen|babyfläschchen|flasche baby|baby bottles|feeding bottle',
    feedingBottle(sky, blue),
    27,
  ],
  [
    'bottle-teat',
    'silikonsauger|bottle teat|silikon sauger|flaschensauger|teats|silicone teat|baby bottle nipple|baby bottle teats',
    path('M9 29Q8 21 18 17V9q6-10 12 0v8q10 5 9 12Z', cream) +
    box(6, 27, 36, 11, 3, sky) + line('M13 31v4m7-4v4m7-4v4m7-4v4', blue, 2.3),
    -16,
  ],
  [
    'pacifier',
    'schnuller|pacifier|schnuller baby|nuckel|beruhigungssauger|schnuller 0 6 monate|pacifiers|dummy|dummies|soother',
    path('M17 19Q7 5 24 5t7 14Z', tan) + oval(24, 22, 19, 8, mint) +
    dot(24, 32, 10, pink, 2.6) + dot(24, 32, 5, paper, 2) + box(15, 18, 18, 7, 2, teal),
    22,
  ],
  [
    'teether',
    'beißring|teething ring|beißringe|beißspielzeug|beißhilfe|teether|teething toy',
    dot(24, 24, 17, sky, 2.5) + dot(24, 24, 10, paper, 2.3) +
    dots([[12, 12], [23, 7], [34, 10], [40, 20]], 5.2, coral, 2.4),
    -12,
  ],
  [
    'teething-gel',
    'zahnungsgel|teething gel|zahn gel baby|zahngel|baby tooth gel|baby teething gel',
    careTube(sky, navy, bear(paper), 16),
  ],
  [
    'bib',
    'lätzchen|bib|babylätzchen|lätzchen baby|bibs|baby bibs|baby bib',
    path('M14 5q-20 27-1 38h22q19-16-1-38l-5 3q10 16-5 15T19 8Z', blush) +
    path('M7 30h34l-6 13H13Z', pink) + at(24, 32, .32, heart(coral)),
    -8,
  ],
  [
    'burp-cloth',
    'spucktücher|burp cloths|spucktuch|mulltuch|mulltücher|mullwindeln|burp cloth|muslin cloths',
    box(7, 8, 27, 28, 2, paper) + box(13, 13, 27, 28, 2, cream) +
    line('M17 18v18h18', sky, 3) + at(27, 26, .42, duck),
    -12,
  ],
  [
    'nursing-pads',
    'stilleinlagen|nursing pads|stilleinlage|einmal stilleinlagen|breast pads|nursing pad',
    oval(18, 19, 13, 14, blush) + oval(18, 19, 8, 9, paper, 2) + oval(30, 28, 12, 15, paper) +
    oval(30, 28, 7, 9, sky, 2),
    -12,
  ],
  [
    'breast-pump',
    'milchpumpe|breast pump|stillpumpe|muttermilchpumpe|electric breast pump',
    box(20, 21, 19, 22, 5, cream) + path('M24 23V12h9v11Z', pink) + path('M28 12 8 6v20l20-10Z', sky) +
    oval(9, 16, 4, 10, snow, 2.2) + line('M31 29h7m-5 6h5', wood, 2.4),
    10,
  ],
  [
    'formula',
    'babymilch|baby formula|säuglingsmilch|babymilchpulver|milchpulver baby|milchnahrung|infant formula|formula|formula milk',
    formula(cream, blue, bear(sky)),
    -7,
  ],
  [
    'first-milk',
    'pre milch|first infant milk|premilch|anfangsmilch|anfangsnahrung|pre nahrung|säuglingsanfangsnahrung|pre babymilch|first milk|first infant formula',
    formula(snow, mint, at(24, 24, .99, feedingBottle(sky, teal), 14)),
    7,
  ],
  [
    'follow-on',
    'folgemilch|follow on formula|folgemilch 2|folgenahrung|follow up formula|follow on milk|toddler formula',
    formula(straw, coral, stars(paper)),
    9,
  ],
  [
    'baby-food',
    'babynahrung|baby food|hipp|baby nahrung|säuglingsnahrung|babyessen|hipp gläschen|baby food jars',
    babyJar(tan, bear(gold)),
    9,
  ],
  [
    'baby-jar',
    'gläschen|baby food jar|babygläschen|baby gläschen|baby obstgläschen|obstgläschen|fruchtgläschen|baby fruit jar',
    babyJar(blush, appleSauce),
    -10,
  ],
  [
    'baby-porridge',
    'babybrei|baby porridge|brei|obstbrei|abendbrei|gemüsebrei|baby brei|baby cereal|baby puree',
    box(27, 4, 7, 25, 3, blue) + bowl(mint, cream) + at(23, 32, .35, heart(pink)),
    13,
  ],
  [
    'baby-biscuits',
    'babykekse|baby biscuits|babykeks|baby kekse|baby cookies|baby snacks|baby rusk',
    packet(straw, wood, bear(tan)),
    -9,
  ],
  [
    'fruit-pouch',
    'quetschie|baby food pouch|quetschies|quetschbeutel|fruchtquetschie|fruchtquetschies|quetschi|quetschies kinder|baby food pouches|fruit pouches|fruit pouch|applesauce pouches',
    fruitPouch,
    7,
  ],
  [
    'baby-bath',
    'babybad|baby bath|baby badezusatz|babybadeschaum|baby waschgel|baby bubble bath|baby wash',
    pump(sky, teal, duck),
    11,
  ],
  [
    'baby-soap',
    'babyseife|baby soap|baby seife|baby bar soap',
    box(5, 12, 38, 26, 9, blush) + at(24, 24, .59, duck),
    -16,
  ],
  [
    'baby-shampoo',
    'babyshampoo|baby shampoo|kindershampoo|kinder shampoo|kids shampoo|baby shampoo mild',
    lotion(cream, orange, duck),
    -10,
  ],
  ['baby-oil', 'babyöl|baby oil|baby öl|babypflegeöl|baby body oil', oil(blush, pink, bear(paper)), 11],
  [
    'baby-powder',
    'babypuder|baby powder|baby puder|puder baby|talcum powder',
    path('M11 12h26l2 27q-15 8-30 0Z', snow) + box(11, 5, 26, 10, 3, sky) +
    dots([[17, 10], [24, 10], [31, 10]], 1.5, teal) + at(24, 28, .54, bear(tan)),
    -10,
  ],
  [
    'nappy-cream',
    'wundschutzcreme|nappy cream|wundcreme baby|penaten|windelcreme|pocreme|po creme|diaper cream|diaper rash cream|baby cream|babycreme',
    creamPot(paper, blue, bear(straw)),
    7,
  ],
  [
    'finger-paint',
    'fingerfarbe|finger paint|fingerfarben|finger paints',
    at(16, 18, .61, tub(pink, red, drop(red)), -10) + at(31, 19, .61, tub(mint, teal, drop(teal)), 9) +
    at(24, 33, .64, tub(straw, orange, drop(orange))),
  ],
];
