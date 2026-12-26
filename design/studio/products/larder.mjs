import {
  at,
  berry,
  box,
  brown,
  coral,
  cream,
  dot,
  dots,
  gold,
  green,
  ink,
  leaf,
  lime,
  line,
  olive,
  orange,
  oval,
  paper,
  path,
  pink,
  plum,
  red,
  rust,
  snow,
  straw,
  tan,
  turn,
  wood,
} from './ink.mjs';

import { bowl, carton, jar, packet, tin } from './vessels.mjs';
import { jamJar } from './breakfast.mjs';
import { onion, potato, pumpkin } from './vegetables.mjs';
import { cherries, sprig } from './fruit.mjs';
import { meat } from './cuts.mjs';
import { sausage } from './sausages.mjs';
import { seed } from './nuts.mjs';
import { prawn } from './seafood.mjs';
import { peas, pickle, soup } from './tins.mjs';
import { herb, parsley } from './herbs.mjs';
import { apple } from './staples.mjs';
import { greenChili } from './seasoning.mjs';
const kernel = dots(
  [[10, 18], [19, 10], [34, 15], [24, 27], [38, 27], [13, 33], [27, 38]],
  5,
  wood,
  3.2,
);
const steamy = (shade, garnish) =>
  bowl(snow, shade) + garnish + line('M16 12q-6-4 0-7m8 7q-6-4 0-7', rust, 2.4);
const fat = box(6, 17, 36, 14, 4, cream, 3.3) + dot(8, 15, 7, cream, 3.5) + dot(40, 15, 7, cream, 3.5) +
  dot(8, 33, 7, cream, 3.5) + dot(40, 33, 7, cream, 3.5);
const leek = line('M19 11 28 34', paper, 10) +
  dots([[11, 14], [25, 28], [33, 12]], 9, lime, 4) + dots([[11, 14], [25, 28], [33, 12]], 4, green);
const cubes = box(6, 16, 10, 9, 2, cream, 1.8) + box(20, 14, 9, 8, 2, paper, 1.8) +
  box(30, 18, 8, 8, 2, paper, 1.8);
const plumFruit = oval(24, 27, 17, 16, plum, 3.6) + sprig + line('M22 12q14 6 7 25', ink, 3.4);
const fig = path('M17 3Q19 11 11 19 1 43 23 43q22-2 14-22L26 5Z', plum, 3.6) +
  path('M23 15Q4 38 24 36T23 15Z', pink, 3);
const apricot = dot(24, 26, 17, orange, 3.5) + sprig + line('M19 12q10 13 3 26', rust, 3.1);
const blend = (body, mark) => jar(body, orange, mark) + line('M15 17h17', paper, 2.8);
export const larder = [
  [
    'goulash-soup',
    'Gulaschsuppe|Goulash soup|gullaschsuppe|gulasch suppe|gulaschsuppe dose|ungarische gulaschsuppe|hungarian goulash soup',
    tin(rust, red, soup(rust, meat(coral, brown))),
    7,
  ],
  [
    'miso-soup',
    'Misosuppe|Miso soup|miso suppe|instant misosuppe|instant miso soup',
    bowl(red, wood) + cubes + dots([[17, 22], [30, 15], [25, 25]], 2, green) +
    line('M13 12q-4-4 0-7m10 7q-4-4 0-7', wood, 2.5),
    -7,
  ],
  [
    'pea-soup',
    'Erbsensuppe|Pea soup|erbseneintopf|erbsen suppe|erbsencremesuppe|erbsensuppe dose|split pea soup|pea stew',
    tin(olive, lime, soup(green, peas())),
    7,
  ],
  [
    'lentil-soup',
    'Linsensuppe|Lentil soup|linseneintopf|linsen suppe|rote linsensuppe|linsensuppe dose|red lentil soup|lentil stew',
    tin(wood, orange, soup(orange, kernel)),
    -6,
  ],
  [
    'leek-soup',
    'Lauchsuppe|Leek soup|lauchcremesuppe|lauch suppe|porreesuppe|kartoffel lauch suppe|käse lauch suppe|potato leek soup|leek and potato soup',
    soup(cream, leek),
    7,
  ],
  [
    'potato-soup',
    'Kartoffelsuppe|Potato soup|kartoffel suppe|kartoffelcremesuppe|kartoffeleintopf|potato stew',
    tin(gold, green, soup(cream, potato)),
    6,
  ],
  [
    'pumpkin-soup',
    'Kürbissuppe|Pumpkin soup|kürbis suppe|kürbiscremesuppe|butternut soup|squash soup|butternut squash soup',
    carton(orange, leaf, pumpkin()),
    -6,
  ],
  [
    'chervil-soup',
    'Kerbelsuppe|Chervil soup|kerbel suppe|kerbelcremesuppe',
    steamy(lime, at(22, 20, .43, parsley) + dots([[12, 21], [33, 17], [35, 22]], 1.8, olive)),
    8,
  ],
  [
    'lobster-soup',
    'Hummersuppe|Lobster bisque|hummer suppe|hummerbisque|hummercremesuppe|lobster soup',
    steamy(orange, at(28, 18, .66, prawn(coral), 12)),
    -7,
  ],
  [
    'sausage-soup',
    'Würstelsuppe|Sausage soup|würstel suppe|würstchensuppe|würstchen suppe|würstelsuppe mit nudeln',
    steamy(wood, at(21, 19, .78, sausage(rust), 8) + at(27, 23, .68, sausage(coral), -4)),
    7,
  ],
  [
    'bone-broth',
    'Knochenbrühe|Bone broth|knochenfond|rinderknochenbrühe|knochen brühe|beef bone broth|chicken bone broth',
    jar(wood, brown, turn(-28, fat)),
    -9,
  ],
  [
    'soup-powder',
    'Tütensuppe|Soup mix|suppentüte|tütensuppen|fertigsuppe|instantsuppe|instant suppe|instant soup|soup powder|packet soup|cup a soup',
    packet(straw, red, soup(wood, herb())),
    8,
  ],
  [
    'crouton-soup',
    'Zwiebelsuppe|Onion soup|französische zwiebelsuppe|french onion soup|onion soup mix',
    packet(tan, brown, onion()),
    -8,
  ],
  [
    'mixed-pickles',
    'Mixed Pickles|Mixed pickles|essiggemüse|sauergemüse|gemüse eingelegt|eingelegtes gemüse|mischpickles|gemischte pickles|pickled vegetables',
    jar(lime, olive, at(15, 26, .76, pickle, 18) + at(32, 26, .71, onion(pink), -8)),
    7,
  ],
  [
    'pickled-jalapeno',
    'Eingelegte Jalapeños|Pickled jalapeños|jalapenos glas|jalapeños im glas|jalapenos im glas|jalapenos eingelegt|jalapeño scheiben|jalapeno scheiben|pickled jalapenos|jalapeno slices',
    jar(leaf, green, greenChili),
    -8,
  ],
  [
    'jam-cherry',
    'Kirschmarmelade|Cherry jam|kirsch marmelade|kirschkonfitüre|kirsch konfitüre|sauerkirschmarmelade|cherry preserves',
    jamJar(berry, rust, cherries),
    -7,
  ],
  [
    'jam-fig',
    'Feigenmarmelade|Fig jam|feigen marmelade|feigenkonfitüre|feigenaufstrich|fig preserves',
    jamJar(plum, leaf, fig),
    8,
  ],
  [
    'jam-plum',
    'Pflaumenmus|Plum jam|pflaumenmarmelade|pflaumen mus|zwetschgenmarmelade|zwetschgenmus|powidl|plum butter|damson jam|plum preserves',
    jamJar(plum, berry, plumFruit),
    -7,
  ],
  [
    'jam-apricot',
    'Aprikosenmarmelade|Apricot jam|aprikosenkonfitüre|marillenkonfitüre|marillenmarmelade|aprikosen marmelade|apricot preserves',
    jamJar(gold, rust, apricot),
    7,
  ],
  [
    'pie-filling',
    'Kirschfüllung|Cherry pie filling|kirsch füllung|kirschen zum backen|kirschgrütze|cherry filling',
    tin(berry, pink, cherries),
    8,
  ],
  [
    'pumpkin-puree',
    'Kürbispüree|Pumpkin purée|kürbis püree|kürbismus|kürbis aus der dose|kürbispüree dose|pumpkin puree|pureed pumpkin|canned pumpkin|pumpkin purée',
    tin(orange, gold, pumpkin()),
    -8,
  ],
  [
    'chestnut-puree',
    'Maronenpüree|Chestnut purée|maronencreme|maronen püree|kastanienpüree|kastaniencreme|maronipüree|marronipüree|chestnut puree|chestnut cream',
    tin(brown, straw, seed(wood) + line('M8 32q17-7 32 0', cream, 4)),
    7,
  ],
  [
    'apple-butter',
    'Apfelkraut|Apple butter|apfelaufstrich|apfelsirup|apple spread',
    blend(wood, apple(leaf)),
    -7,
  ],
];
