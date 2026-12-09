/** Maps normalised product names to bundled image filenames. */
const productPhotos: Record<string, string> = {
  'anker 20000mah power bank': 'product-1-01.jpg',
  'sony digital camera': 'product-1-02.jpg',
  'sony digital camera updated': 'product-1-02.jpg',
  'canon dslr camera': 'product-1-03.jpg',
  'canon eos r50 mirrorless camera': 'product-1-04.jpg',
  'canon eos r50 vlogging kit': 'product-1-05.jpg',
  'dell xps 13 laptop': 'product-1-06.jpg',
  'epson home cinema projector': 'product-1-07.jpg',
  'sony wh-1000xm4 headphones': 'product-1-08.jpg',
  'casio fx-991ex scientific calculator': 'product-1-09.jpg',
  'ti-84 plus ce graphing calculator': 'product-1-10.jpg',
  'universal 100w usb-c laptop charger': 'product-1-11.jpg',
  'ipad 10th gen with apple pencil': 'product-1-12.jpg',

  'bosch 18v cordless combi drill': 'product-2-01.jpg',
  'bosch cordless lawn mower': 'product-2-02.jpg',
  'dewalt pendulum jigsaw': 'product-2-03.jpg',
  'makita random orbit sander': 'product-2-04.jpg',
  'ryobi 18v hedge trimmer': 'product-2-05.jpg',
  'stanley 150-piece household tool kit': 'product-2-06.jpg',
  'youngman 3-way combination ladder': 'product-2-07.jpg',
  'karcher k4 pressure washer': 'product-2-08.jpg',
  'hozelock 30m hose reel': 'product-2-09.jpg',
  'heavy duty 100l wheelbarrow': 'product-2-10.jpg',
  'vax platinum carpet washer': 'product-2-11.jpg',
  'campingaz portable gas stove': 'product-2-12.jpg',

  'ninja dual zone air fryer': 'product-3-01.jpg',
  'instant pot duo 7-in-1': 'product-3-02.jpg',
  'le creuset cast iron fondue set': 'product-3-03.jpg',
  'babyzen yoyo2 travel pushchair': 'product-3-04.jpg',
  'lindam sure shut stair gate': 'product-3-05.jpg',
  '3x3m pop-up gazebo': 'product-3-06.jpg',
  '6ft folding trestle table': 'product-3-07.jpg',
  'adjustable dumbbell set 2x24kg': 'product-3-08.jpg',
  'carrera subway hybrid bike': 'product-3-09.jpg',
  'coleman ridgeline 4-person tent': 'product-3-10.jpg',
  'vango ultralite sleeping bag': 'product-3-11.jpg',
  'yoga starter kit (mat, blocks, strap)': 'product-3-12.jpg',

  'casio 61-key keyboard': 'product-4-01.jpg',
  'focusrite scarlett 2i2 interface': 'product-4-02.jpg',
  'jbl partybox 110 speaker': 'product-4-03.jpg',
  'kala soprano ukulele': 'product-4-04.jpg',
  'yamaha fg800 acoustic guitar': 'product-4-05.jpg',
  'shure sm58 vocal microphone': 'product-4-06.jpg',
  'led party light set': 'product-4-07.jpg',
  'meta quest 3 vr headset': 'product-4-08.jpg',
  'nintendo switch oled bundle': 'product-4-09.jpg',
  'catan board game + expansion': 'product-4-10.jpg',
  'codenames party game': 'product-4-11.jpg',
  'manfrotto befree travel tripod': 'product-4-12.jpg',

  'sigma 30mm f/1.4 portrait lens': 'product-5-01.jpg',
  'database system concepts 7th ed.': 'product-5-02.jpg',
  'engineering mathematics (stroud) 8th ed.': 'product-5-03.jpg',
  'introduction to algorithms (clrs) 4th ed.': 'product-5-04.jpg',
  'lonely planet japan travel guide': 'product-5-05.jpg',
  'principles of marketing 18th ed.': 'product-5-06.jpg',
  'project hail mary': 'product-5-07.jpg',
  'the complete sherlock holmes': 'product-5-08.jpg',
  'temporary delete test item': 'product-5-09.jpg',
  'temporary test item updated': 'product-5-09.jpg',
  'borrowloop collection test camera': 'product-5-11.jpg'
};

/** Returns the local photo path for a normalised product name or null when no match exists. */
export function getProductPhoto(
  productName: string
): string | null {

  const normalisedName = productName
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

  const filename = productPhotos[normalisedName];

  return filename
    ? `/item-photos/${filename}`
    : null;
}