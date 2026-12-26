export const cuts = {
  feed: { width:360, height:450, pixels:1080 },
  vertical: { width:360, height:640, pixels:1080 },
  x: { width:640, height:360, pixels:1600 },
};

// Each interval ends at the next start. The first four Orchard frames are
// transparent. They play over the final hold, just as in Last drop.
export const time = {
  fps:30, joke:60, enter:112, press:158, release:164, trim:6, shift:189,
  hold:242, orchard:258, end:330,
};

export const copy = {
  en: {
    title:'One more squeeze',
    hook:['One more', 'squeeze.'],
    punch:['Enough for', 'one tooth.'],
    action:'Add the next tube.',
    next:['Mint,', 'as usual.'],
    now:'Add the next tube.',
    cover:['One more','squeeze?'],
    still:'An almost empty tube squeezes a tiny dot of toothpaste onto a brush. Mint toothpaste is on the shopping list, still unchecked.',
    description:'A crumpled tube manages one tiny dot of toothpaste. A single tooth beams. Someone types “tooth” and taps the mint toothpaste they bought before. It appears at the chemist on their grocery list. The box is still empty. Three strokes meet inside the Snacklist apple.',
    tags:['One more squeeze','One tooth','Choose toothpaste','On the list','Snacklist'],
  },
  de: {
    title:'Einmal geht noch',
    hook:['Einmal','geht noch.'],
    punch:['Reicht für','einen Zahn.'],
    action:'Die nächste auf die Liste.',
    next:['Wie immer', 'mit Minze.'],
    now:'Ab auf die Liste.',
    cover:['Einmal','geht noch.'],
    still:'Eine fast leere Tube drückt einen winzigen Klecks auf die Zahnbürste. Zahnpasta mit Minze steht auf der Einkaufsliste. Das Kästchen ist noch leer.',
    description:'Aus einer zerknitterten Tube kommt ein winziger Klecks Zahnpasta. Ein einzelner Zahn strahlt. Jemand tippt „zahn“ ein und wählt die Zahnpasta mit Minze vom letzten Einkauf. Sie steht jetzt unter Drogerie auf der Liste. Das Kästchen ist noch leer. Drei Striche treffen sich im Snacklist-Apfel.',
    tags:['Einmal geht noch','Ein Zahn','Zahnpasta wählen','Auf der Liste','Snacklist'],
  },
};
