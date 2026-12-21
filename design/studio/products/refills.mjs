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
  lavender,
  lime,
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
  snow,
  steel,
  straw,
  tan,
  teal,
  turn,
  violet,
  wood,
} from './ink.mjs';

import { aerosol, bubbles, jug } from './cleaning.mjs';
import {
  bottle,
  can,
  crate,
  drop,
  flower,
  grain,
  heart,
  packet,
  pump,
  stars,
  tin,
  wave,
} from './vessels.mjs';
import { careTube } from './skincare.mjs';
import { leafPair, lotion } from './bath.mjs';
import { bear } from './baby.mjs';
import { kitten, paw, puppy } from './pets.mjs';

const tee = (body) => path('M17 7 3 14l4 10 5-2v19h24V22l5 2 4-10L31 7q-7 11-14 0Z', body, 3.8);
const seal = (mark) => at(34, 33, .52, mark);
const pearls = dots([[16, 21], [14, 34], [25, 28], [35, 14], [36, 36], [23, 11]], 5.8, lavender, 3);
const foam = dots([[13, 23], [21, 13], [35, 20], [27, 29]], 9, paper, 3) +
  path('M13 21 21 13 34 19 27 30 13 23Z', paper, 0);
const pad = box(15, 4, 18, 40, 9, paper, 3.3) + box(8, 19, 32, 12, 4, blush, 3) +
  box(19, 10, 10, 28, 5, snow, 2.4);
const razor = box(19, 14, 10, 30, 4, teal, 3.2) + box(5, 6, 38, 14, 4, steel, 3.3) +
  line('M10 13h28', paper, 4);
const sanitaryRoll = (band) =>
  path('M7 25v10q15 9 29 1L41 23Z', band) + oval(24, 22, 17, 13, cream) +
  oval(24, 22, 8, 6, paper) + path('M29 34q11-3 12-14v11q0 10-12 11Z', band);
const silk = (hue, lid, mark) =>
  path('M15 12q-7 6-5 24 0 7 14 7t14-7q3-14-6-24Z', hue) +
  box(14, 5, 20, 10, 4, lid) + at(24, 28, .54, mark);
const scoop = path('M5 22q3 19 19 19t19-19Z', lavender) + oval(24, 21, 19, 7, cream) +
  line('M24 24 36 7', wood, 3.6) + dots([[15, 22], [22, 18], [32, 22]], 1.5, tan);
const refill = (hue, detail) =>
  path('M6 17 26 6l12 9 3 27H7Z', hue) + path('M26 10l5-6 10 6-4 8Z', paper) + at(24, 27, .56, detail);
const liquidBadge = dot(24, 24, 17, blue, 4) + at(24, 23, .68, drop(paper));

export const refills = [
  [
    'baby-cereal',
    'Babymilchbrei|Baby milk cereal|milchbrei|babymilchbreie|baby milchbrei|baby milchbreie|milch getreide brei|milchbrei baby|milchbrei grieß|milchbrei abend|milchbreie|milchbrei abends|grießbrei baby|baby abendbrei|babybrei milch|milk cereal for babies|baby milk porridge|milk cereal',
    at(25, 20, .82, crate(lavender, plum, bear(tan)), 9) + at(17, 31, .64, scoop),
    -5,
  ],
  [
    'baby-care',
    'Babypflege|Baby care set|babypflege set|babypflegeset|baby körperpflege|babykörperpflege|babypflegeprodukte|babypflege set reise|baby pflege|pflegeprodukte baby|baby pflegeprodukte|baby toiletries|baby skin care|baby skincare set|baby bath set|baby care',
    at(28, 20, .83, pump(cream, pink, bear(tan)), 8) + at(16, 31, .58, careTube(sky, teal, heart(pink))),
    -4,
  ],
  [
    'baby-lotion',
    'Babylotion|Baby lotion|baby lotion|babymilch körper|baby bodylotion|babypflegelotion|pflegecreme baby|baby körperlotion|babykörperlotion|babys pflegelotion|baby body lotion|baby moisturiser',
    lotion(mint, teal, bear(cream)) + seal(drop(paper)),
    6,
  ],
  [
    'baby-oat',
    'Getreidebrei|Baby grain cereal|getreidebrei baby|baby getreidebrei|haferbrei baby|babyhaferbrei|baby reisflocken|baby haferflocken|baby oats|infant cereal|baby rice cereal|baby oat cereal|baby oatmeal',
    at(18, 20, .77, packet(cream, wood, grain(straw)), -6) + at(30, 33, .58, scoop, 12),
  ],
  [
    'bath-cream',
    'Cremebad|Bath cream|creme bad|pflegebad|cremebäder|schaumcremebad|schaumbad creme|milchbad|bademilch|creme pflegebad|bath milk|cream bath|cream bubble bath|foaming bath cream',
    silk(lavender, plum, foam) + at(35, 12, .44, bubbles(snow)),
    7,
  ],
  [
    'body-wash-refill',
    'Duschgel-Nachfüllpack|Body wash refill|duschgel nachfüllbeutel|duschgel nachfüller|nachfüllbeutel duschgel|nachfüllpack duschgel|duschgel refill|body wash refill pouch|shower gel refill',
    refill(sky, at(24, 26, 1, wave(blue)) + at(28, 12, .56, bubbles(snow))),
    -5,
  ],
  [
    'shampoo-refill',
    'Shampoo-Nachfüllpack|Shampoo refill|nachfüllbeutel shampoo|shampoo nachfüllbeutel|shampoo nachfüller|nachfüllpack shampoo|shampoo refill pouch|shampoo refills',
    refill(mint, at(24, 24, .94, foam)) + at(37, 13, .4, bubbles(sky)),
    -7,
  ],
  [
    'solid-shampoo',
    'Festes Shampoo|Shampoo bar|shampooseife|haarwaschseife|haarseife|festshampoo|shampoo fest|festes haarshampoo|shampoo am stück|shampoo block|shampoo bars|solid shampoo|hair soap',
    oval(23, 29, 18, 12, teal) + oval(23, 23, 18, 12, mint) + at(23, 22, .48, leafPair) +
    at(35, 12, .44, bubbles(snow)),
    8,
  ],
  [
    'men-care',
    'Herrenpflege|Men’s grooming kit|herrenpflegeset|pflegeprodukte männer|männerpflege|männer pflegeset|herren pflege|pflegeset herren|körperpflege herren|grooming kit|mens grooming set|men’s toiletries|men’s grooming set|mens grooming kit|shaving kit|rasier set|rasierset',
    at(16, 25, .86, aerosol(navy, sky, wave(blue)), -8) + at(29, 22, .71, razor, 12),
  ],
  [
    'period-care',
    'Periodenprodukte|Period supplies|damenhygiene|menstruationsprodukte|menstruationsartikel|monatshygiene|frauenhygiene|periodenartikel|feminine hygiene products|period products|menstrual products|sanitary products|period care',
    at(18, 24, .94, pad, 12) +
    turn(-12, box(28, 10, 11, 25, 5, blush) + line('M33 35q4 2-1 6', berry, 2.5)),
  ],
  [
    'intimate-wash',
    'Intimwaschlotion|Intimate wash|intimpflege|intim waschlotion|intimwaschgel|intim waschgel|intimlotion|intim seife|intimseife|intimpflege waschlotion|feminine wash|intimate cleanser',
    pump(blush, berry, flower(violet)),
    -6,
  ],
  [
    'period-pants',
    'Periodenunterwäsche|Period underwear|perioden panties|periodenpanties|periodenunterhose|periodenslip|periodenhose|menstruationsunterwäsche|menstruationsslip|period pants|period panties|period knickers',
    path('M4 13h40q0 20-16 25h-8Q4 32 4 13Z', plum) +
    path('M4 11h40v8H4Z', blush) + at(24, 27, .36, drop(coral)),
    6,
  ],
  [
    'band-aid-roll',
    'Pflasterrolle|Plaster roll|pflaster rolle|pflasterband|rolle pflaster|heftpflaster rolle|pflaster zum schneiden|pflaster zum zuschneiden|pflaster am stück|pflasterstreifen rolle|adhesive plaster roll|fabric plaster roll|cut to size plasters',
    sanitaryRoll(tan) + dots([[13, 33], [17, 35], [22, 36]], 1.3, brown),
    -11,
  ],
  [
    'sports-tape',
    'Sporttape|Sports tape|kinesiotape|kinesio tape|kinesiologie tape|kinesiologisches tape|sport tape|muskel tape|tape sport|tape verband|kinesiology tape|sports strapping tape|athletic tape',
    at(19, 17, .74, sanitaryRoll(pink), -8) + at(29, 30, .77, sanitaryRoll(blue), 7),
  ],
  [
    'ph-neutral',
    'Neutralreiniger|Neutral cleaner|ph neutralreiniger|ph neutraler reiniger|neutraler reiniger|neutral reiniger|neutralseife|ph neutrales putzmittel|ph neutral cleaner|neutral ph cleaner|neutral cleaning liquid|mild cleaner',
    bottle(mint, teal, bubbles(sky)) + at(33, 16, .41, leafPair),
    6,
  ],
  [
    'heavy-liquid',
    'Flüssiges Vollwaschmittel|Heavy duty liquid detergent|vollwaschmittel flüssig|vollwaschmittel gel|vollwaschmittel flüssig weiß|universalwaschmittel flüssig|flüssigvollwaschmittel|vollwaschmittel weiß flüssig|flüssigwaschmittel weiß|flüssiges universalwaschmittel|liquid detergent for whites|liquid detergent white laundry|heavy duty laundry liquid',
    jug(snow, blue, tee(paper)) + seal(liquidBadge),
    -6,
  ],
  [
    'colour-liquid',
    'Flüssiges Colorwaschmittel|Colour laundry liquid|colorwaschmittel flüssig|color waschmittel flüssig|colorwaschgel|buntwaschmittel flüssig|flüssiges buntwaschmittel|flüssigwaschmittel bunt|flüssigwaschmittel color|color laundry liquid|colour washing liquid|liquid colour detergent|liquid detergent for colours',
    jug(violet, mint, flower(pink)) + seal(liquidBadge),
    8,
  ],
  [
    'laundry-perfume',
    'Wäscheparfüm|Laundry scent beads|wäscheparfum|wäscheduft|wäscheperlen|duftperlen|lenor duftperlen|wäscheduftperlen|duft fürs waschen|duft booster|wäsche parfüm|wäsche parfum|scent beads|laundry perfume|laundry fragrance|in wash scent booster|scent boosters',
    silk(violet, plum, pearls) + at(33, 13, .4, stars(straw)),
    5,
  ],
  [
    'washer-refill',
    'Waschmittel-Nachfüllpack|Detergent refill|waschmittel nachfüller|nachfüllpack waschmittel|nachfüllbeutel waschmittel|waschmittel nachfüllbeutel|laundry detergent refill|laundry liquid refill|washing liquid refill',
    refill(blue, tee(cream)),
    6,
  ],
  [
    'wash-colour-catch',
    'Farbfangtücher|Colour catchers|farbfangtuch|farbfänger|farbschutztücher|farb und schmutzfangtücher|schmutzfangtücher|farbwaschtücher|farbe auffangtücher|colour catcher|color catchers|color catcher|dye catcher sheets|colour catcher sheets',
    turn(16, box(10, 9, 29, 29, 2, lime)) + turn(
      -12,
      box(9, 11, 29, 29, 2, paper) +
        path('M9 29Q15 16 26 29T38 27V39H9Z', pink, 1.8) + at(25, 21, .46, drop(blue)),
    ),
  ],
  [
    'laundry-sheets',
    'Waschmittelblätter|Laundry sheets|waschmittelstreifen|waschblätter|waschtücher waschmittel|waschmittel sheets|waschstreifen|waschmittel in blättern|laundry detergent sheets|detergent sheets|laundry strips',
    at(19, 21, .73, crate(mint, teal, tee(paper)), -12) +
    turn(15, box(20, 18, 19, 23, 2, snow) + at(29, 29, .37, wave(blue))),
  ],
  [
    'wet-dog',
    'Hundenassfutter|Wet dog food|hundefutter nass|nassfutter hund|hunde nassfutter|nassfutter hunde|nassfutter für hunde|hundefutter dose|hundefutter dosen|hundefutter in dosen|dosenfutter hund|dose hundefutter|hundedosen|tinned dog food|dog food tins|canned dog food|tin of dog food|dog food can',
    tin(gold, cream, puppy),
    6,
  ],
  [
    'kibble',
    'Trockenfutter|Kibble|tierfutter trocken|trockenfuttersack|trocken futter|trockenfutter haustiere|dry pet food|pet kibble',
    packet(cream, wood, paw(brown)) + dots([[32, 37], [38, 31], [39, 39]], 3.8, wood, 2),
    -7,
  ],
  [
    'wet-pet',
    'Nassfutter|Wet pet food|naßfutter|nass futter|tierfutter nass|dosenfutter|futter in dosen|futterdosen|wet food for pets|pet food cans|tinned pet food',
    can(orange, paw(cream)) + seal(drop(sky)),
    -7,
  ],
  [
    'cat-pouch',
    'Katzenfutter im Beutel|Cat food pouch|katzenfutter beutel|katzenfutter beutelchen|katzenfutter tüten|katzenfutter tütchen|katzenfutter portionen|katzenfutter in beuteln|katzenfutter portionstütchen|cat food pouches|cat food sachets|wet cat food pouch|pouches of cat food',
    packet(lavender, plum, kitten(cream)),
    -7,
  ],
];
