// What a surface can be made of. Each material is a recipe in millimetres that the kit draws itself:
// no photo, no file to fetch, and a new one is a few lines.

/** Where a material may go. */
export type Place = 'floor' | 'wall' | 'wet wall' | 'cabinet' | 'worktop' | 'outside';
/** What it costs to have, against others of its kind: 1 is the plain choice and 3 the best. */
type Grade = 1 | 2 | 3;

type Recipe = Readonly<{
  base:
    | Readonly<{ kind: 'plain' }>
    /** Veneer and boards: `figure` bends the grain into arches, `stripe` makes dark bands. */
    | Readonly<{ kind: 'wood'; deep: string; figure: number; stripe: number }>
    /** Veins that wander: `scale` is the mm between large ones, `amount` how many there are. */
    | Readonly<{ kind: 'marble'; vein: string; second?: string; scale: number; amount: number }>
    /** Grains side by side. */
    | Readonly<{ kind: 'granite'; chips: readonly [string, string, string]; grain: number }>
    /** Chips that lie in a ground. */
    | Readonly<{ kind: 'terrazzo'; chips: readonly [string, string, string]; grain: number }>
    /** Soft light and dark: cement, plaster, poured floors. */
    | Readonly<{ kind: 'cloud'; deep: string; strength: number; scale: number }>;
  /** Mm that one repeat covers. */
  mm: readonly [number, number];
  tile?: Readonly<{
    mm: readonly [number, number];
    joint: number;
    grout: string;
    shift?: number;
    vary?: number;
  }>;
  /** Upright flutes or slats. */
  flute?: Readonly<{ pitch: number; depth: number; slat?: boolean }>;
  /** 0 is a mirror, 1 is chalk. */
  rough: number;
}>;
export type Material = Readonly<{
  id: string;
  name: string;
  /** The shelf on which a shop has it. */
  kind: string;
  /** What it is and how it lives, in one sentence. */
  about: string;
  hex: string;
  grade: Grade;
  places: readonly Place[];
  recipe: Recipe;
}>;

const hex = (value: string) => value;
type Rest = Pick<Recipe, 'base' | 'mm' | 'rough'> & Partial<Pick<Recipe, 'tile' | 'flute'>>;
const all: Material[] = [];
const add = (
  kind: string,
  about: string,
  grade: Grade,
  places: readonly Place[],
  list: readonly (readonly [id: string, name: string, colour: string, recipe: Rest])[],
) => {
  for (const [id, name, colour, recipe] of list)
    all.push({ id, name, kind, about, hex: hex(colour), grade, places, recipe });
};
const plain = { kind: 'plain' } as const;
const wood = (deep: string, figure = 0.6, stripe = 0.25) =>
  ({ base: { kind: 'wood', deep, figure, stripe }, mm: [1200, 2400], rough: 0.5 }) as const;
const marble = (vein: string, scale: number, amount: number, second?: string) =>
  ({
    base: { kind: 'marble', vein, scale, amount, ...(second ? { second } : {}) },
    mm: [2400, 2400],
    rough: 0.14,
  }) as const;
const granite = (a: string, b: string, c: string, grain = 7) =>
  ({ base: { kind: 'granite', chips: [a, b, c], grain }, mm: [600, 600], rough: 0.18 }) as const;
const cloud = (deep: string, strength: number, scale: number, rough: number) =>
  ({ base: { kind: 'cloud', deep, strength, scale }, mm: [2400, 2400], rough }) as const;
const laid = (
  recipe: Rest,
  w: number,
  h: number,
  grout: string,
  { joint = 2, shift = 0, vary = 0.02, across = 2, up = 2, rough = recipe.rough } = {},
): Rest => ({
  ...recipe,
  rough,
  mm: [w * across, h * up],
  tile: { mm: [w, h], joint, grout, shift, vary },
});

add(
  'Wood veneer',
  'A thin leaf of real wood on board, sealed with polyurethane. Warm, and it can be polished again.',
  3,
  ['wall', 'cabinet'],
  [
    ['veneer-oak', 'Natural oak veneer', '#c9a679', wood('#9c7447')],
    ['veneer-oak-smoked', 'Smoked oak veneer', '#7b5a3f', wood('#4b3323')],
    ['veneer-walnut', 'Walnut veneer', '#6f4a33', wood('#3b2419', 0.85, 0.35)],
    ['veneer-teak', 'Teak veneer', '#a8743f', wood('#70451f', 0.5, 0.35)],
    ['veneer-ash', 'White ash veneer', '#ddd0bb', wood('#b7a184', 0.8, 0.2)],
    ['veneer-wenge', 'Wenge veneer', '#3c2a22', wood('#1d1310', 0.15, 0.7)],
    ['veneer-zebrano', 'Zebrano veneer', '#b98d58', wood('#5a3a20', 0.1, 1)],
  ],
);
add(
  'Laminate',
  'A thin sheet of pressed paper and resin on board. Easy to wipe, and the plain choice for a kitchen.',
  1,
  ['cabinet', 'wall'],
  [
    [
      'laminate-white',
      'Matt white laminate',
      '#f1efe9',
      { base: plain, mm: [600, 600], rough: 0.62 },
    ],
    ['laminate-greige', 'Greige laminate', '#b9aea0', { base: plain, mm: [600, 600], rough: 0.62 }],
    [
      'laminate-graphite',
      'Graphite laminate',
      '#3f4244',
      { base: plain, mm: [600, 600], rough: 0.6 },
    ],
    ['laminate-sage', 'Sage laminate', '#9aa893', { base: plain, mm: [600, 600], rough: 0.62 }],
    [
      'laminate-oak',
      'Oak look laminate',
      '#c4a37a',
      { ...wood('#a07f55', 0.25, 0.15), rough: 0.62 },
    ],
  ],
);
add(
  'Acrylic, high gloss',
  'An acrylic sheet on board. Deep shine; it shows fingers and fine scratches.',
  2,
  ['cabinet'],
  [
    [
      'acrylic-white',
      'Gloss white acrylic',
      '#f6f5f1',
      { base: plain, mm: [600, 600], rough: 0.06 },
    ],
    [
      'acrylic-champagne',
      'Champagne acrylic',
      '#d6c6ac',
      { base: plain, mm: [600, 600], rough: 0.06 },
    ],
    ['acrylic-navy', 'Navy acrylic', '#26344d', { base: plain, mm: [600, 600], rough: 0.06 }],
  ],
);
add(
  'Lacquer',
  'Polyurethane paint sprayed on board. Any colour and no edge band; a chip has to be sprayed again.',
  2,
  ['cabinet', 'wall'],
  [
    ['lacquer-ivory', 'Ivory lacquer', '#ece5d6', { base: plain, mm: [600, 600], rough: 0.34 }],
    [
      'lacquer-forest',
      'Forest green lacquer',
      '#3d5245',
      { base: plain, mm: [600, 600], rough: 0.34 },
    ],
    [
      'lacquer-terracotta',
      'Terracotta lacquer',
      '#b06a4c',
      { base: plain, mm: [600, 600], rough: 0.34 },
    ],
  ],
);
add(
  'Fluted panel',
  'Half-round flutes in WPC, which is wood flour and plastic, or in wood. It hides an uneven wall.',
  2,
  ['wall', 'cabinet'],
  [
    [
      'flute-oak',
      'Fluted oak panel',
      '#c29d6e',
      { ...wood('#98703f', 0.2, 0.2), flute: { pitch: 24, depth: 9 } },
    ],
    [
      'flute-walnut',
      'Fluted walnut panel',
      '#6a4630',
      { ...wood('#3c261a', 0.2, 0.25), flute: { pitch: 24, depth: 9 } },
    ],
    [
      'flute-white',
      'Fluted white panel',
      '#ece8df',
      { base: plain, mm: [1200, 1200], rough: 0.6, flute: { pitch: 24, depth: 9 } },
    ],
    [
      'louvre-charcoal',
      'Charcoal louvre panel',
      '#3a3835',
      { ...wood('#232120', 0.1, 0.2), flute: { pitch: 30, depth: 12, slat: true } },
    ],
    [
      'slat-oak',
      'Oak slats on black felt',
      '#bd986a',
      { ...wood('#8d683c', 0.2, 0.2), flute: { pitch: 40, depth: 20, slat: true } },
    ],
  ],
);
add(
  'PVC and uPVC sheet',
  'Plastic wall sheet, glued over the old wall. Nothing rots behind a shower; it softens near a hob.',
  1,
  ['wet wall', 'wall'],
  [
    [
      'pvc-white-marble',
      'PVC sheet, white marble look',
      '#eceae5',
      { ...marble('#a9a7a3', 520, 0.45), rough: 0.1 },
    ],
    [
      'upvc-white-board',
      'uPVC board, white',
      '#f4f4f1',
      {
        base: plain,
        mm: [1000, 1000],
        rough: 0.3,
        tile: { mm: [250, 1000], joint: 3, grout: '#d5d5d0' },
      },
    ],
  ],
);
add(
  'Marble',
  'Cut stone, each slab its own. It has to be sealed, and lemon and vinegar mark it.',
  3,
  ['floor', 'wall', 'wet wall', 'worktop'],
  [
    ['marble-statuario', 'Statuario marble', '#f0eeea', marble('#7d7f84', 760, 0.5, '#b9a88a')],
    [
      'marble-calacatta',
      'Calacatta gold marble',
      '#f1ece2',
      marble('#9c8258', 820, 0.55, '#8e8c88'),
    ],
    ['marble-carrara', 'Carrara marble', '#dfe0e1', marble('#9a9ea4', 300, 0.75)],
    ['marble-botticino', 'Botticino marble', '#dccdb4', marble('#b79c75', 340, 0.6)],
    ['marble-nero', 'Nero marquina marble', '#1d1d1f', marble('#e6e3dd', 620, 0.38)],
    ['marble-verde', 'Forest green marble', '#24382f', marble('#a9c0ae', 380, 0.7)],
    ['marble-emperador', 'Dark emperador marble', '#4a3429', marble('#c9a983', 260, 0.7)],
    ['marble-makrana', 'Makrana white marble', '#ecebe8', marble('#b9babc', 480, 0.35)],
  ],
);
add(
  'Granite',
  'Hard stone that takes heat and knives well. Light ones want sealing.',
  2,
  ['worktop', 'floor', 'outside'],
  [
    [
      'granite-black-galaxy',
      'Black galaxy granite',
      '#17171a',
      granite('#101013', '#26262b', '#b08d4f', 4),
    ],
    [
      'granite-steel-grey',
      'Steel grey granite',
      '#5d6063',
      granite('#3c3f42', '#7a7d80', '#1f2123', 6),
    ],
    [
      'granite-tan-brown',
      'Tan brown granite',
      '#4d332a',
      granite('#1f1513', '#7c4b38', '#2f2622', 13),
    ],
    [
      'granite-kashmir',
      'Kashmir white granite',
      '#d3cec6',
      granite('#eae6df', '#a7a09a', '#7e3b3f', 8),
    ],
    [
      'granite-absolute',
      'Jet black granite',
      '#1a1b1d',
      { ...granite('#151618', '#222326', '#1b1c1e', 3), rough: 0.12 },
    ],
  ],
);
add(
  'Quartz and sintered stone',
  'Stone powder bound with resin, or pressed in fire. No sealing; quartz with resin does not like a hot pan.',
  3,
  ['worktop', 'wall', 'wet wall'],
  [
    [
      'quartz-white',
      'Pure white quartz',
      '#f0efec',
      { ...granite('#f5f4f1', '#e6e4df', '#f0efec', 2.5), rough: 0.24 },
    ],
    ['quartz-concrete', 'Concrete grey quartz', '#a5a29d', { ...cloud('#8f8c87', 0.5, 300, 0.4) }],
    [
      'sintered-taj',
      'Sintered stone, warm quartzite look',
      '#dccfb9',
      { ...marble('#b2906a', 560, 0.65, '#efe7d8'), rough: 0.35 },
    ],
    [
      'sintered-black-gold',
      'Sintered stone, black with gold',
      '#1b1a1a',
      { ...marble('#b98f4e', 700, 0.3), rough: 0.2 },
    ],
  ],
);
add(
  'Ceramic tile',
  'Glazed clay for walls. The plain choice for a bathroom.',
  1,
  ['wet wall', 'wall'],
  [
    [
      'ceramic-subway',
      'White subway tile',
      '#f1efe9',
      laid({ base: plain, mm: [1, 1], rough: 0.12 }, 200, 100, '#cfcac0', {
        shift: 0.5,
        across: 3,
        up: 6,
        vary: 0.02,
      }),
    ],
    [
      'ceramic-zellige',
      'Green zellige look',
      '#5c7d6a',
      laid({ base: plain, mm: [1, 1], rough: 0.1 }, 100, 100, '#d8d4c8', {
        across: 8,
        up: 8,
        vary: 0.16,
      }),
    ],
    [
      'ceramic-ochre',
      'Ochre handmade look',
      '#c08b47',
      laid({ base: plain, mm: [1, 1], rough: 0.14 }, 65, 200, '#e0d6c2', {
        across: 12,
        up: 4,
        vary: 0.13,
      }),
    ],
  ],
);
add(
  'Glazed vitrified tile (GVT)',
  'Dense tile with a printed face under matt or polished glaze.',
  2,
  ['floor', 'wall', 'wet wall'],
  [
    [
      'gvt-statuario',
      'GVT, statuario, 600 x 1200',
      '#eeece7',
      laid({ ...marble('#85878b', 620, 0.5), rough: 0.1 }, 600, 1200, '#dad7d0'),
    ],
    [
      'gvt-travertine',
      'GVT, travertine, 600 x 1200',
      '#d6c6ab',
      laid({ ...cloud('#bda685', 0.7, 220, 0.5) }, 600, 1200, '#c4b498'),
    ],
    [
      'gvt-concrete',
      'GVT, concrete, 600 x 600',
      '#a8a49d',
      laid(cloud('#918d86', 0.6, 260, 0.62), 600, 600, '#8f8b84', { across: 3, up: 3 }),
    ],
    [
      'gvt-oak-plank',
      'GVT, oak plank, 200 x 1200',
      '#bd9a6d',
      laid({ ...wood('#8f6b41', 0.5, 0.25), rough: 0.55 }, 200, 1200, '#9b7c54', {
        across: 6,
        up: 2,
        shift: 1 / 3,
        vary: 0.07,
      }),
    ],
  ],
);
add(
  'Double charge tile',
  'Two layers of colour pressed into the tile and polished, so wear does not show a print.',
  2,
  ['floor'],
  [
    [
      'double-ivory',
      'Double charge, ivory, 800 x 800',
      '#e3d9c5',
      laid({ ...granite('#eae1ce', '#d8ccb4', '#e6dcc8', 3), rough: 0.1 }, 800, 800, '#cfc4ad'),
    ],
    [
      'double-grey',
      'Double charge, grey, 800 x 800',
      '#b3b2ae',
      laid({ ...granite('#c0bfbb', '#a3a29e', '#b6b5b1', 3), rough: 0.1 }, 800, 800, '#9d9c98'),
    ],
  ],
);
add(
  'Full body tile',
  'One colour through the whole thickness, so a chip does not show. For parking, steps and outside.',
  2,
  ['floor', 'outside'],
  [
    [
      'fullbody-basalt',
      'Full body, basalt, 600 x 600',
      '#54565a',
      laid({ ...granite('#4a4c50', '#63656a', '#3d3f42', 3), rough: 0.75 }, 600, 600, '#3f4144'),
    ],
    [
      'fullbody-sand',
      'Full body, sand, 600 x 600',
      '#b9a98d',
      laid({ ...granite('#c5b699', '#a89878', '#b9a98d', 3), rough: 0.78 }, 600, 600, '#9c8d72'),
    ],
  ],
);
add(
  'Poured floor',
  'No joints at all. It needs a dry, level slab under it, and it can crack where the slab cracks.',
  3,
  ['floor', 'wall'],
  [
    ['epoxy-grey', 'Epoxy, light grey', '#bfc1c1', cloud('#b2b5b5', 0.25, 700, 0.08)],
    [
      'epoxy-metallic',
      'Metallic epoxy, pearl and smoke',
      '#9a9da3',
      cloud('#4f545c', 1, 620, 0.07),
    ],
    ['microcement-warm', 'Microcement, warm', '#b8ab99', cloud('#9d8f7c', 0.6, 480, 0.55)],
    ['microcement-dark', 'Microcement, dark', '#605d59', cloud('#48453f', 0.6, 480, 0.5)],
  ],
);
add(
  'Terrazzo',
  'Marble chips in cement, ground flat. Also sold as tile.',
  2,
  ['floor', 'worktop', 'wet wall'],
  [
    [
      'terrazzo-white',
      'White terrazzo',
      '#e9e5dc',
      {
        base: { kind: 'terrazzo', chips: ['#a98e70', '#6f7471', '#d3c6b2'], grain: 22 },
        mm: [900, 900],
        rough: 0.25,
      },
    ],
    [
      'terrazzo-green',
      'Green terrazzo',
      '#8fa396',
      {
        base: { kind: 'terrazzo', chips: ['#e7e2d6', '#4d6156', '#c0a67f'], grain: 20 },
        mm: [900, 900],
        rough: 0.25,
      },
    ],
  ],
);
add(
  'Plaster and brick',
  'Laid or trowelled by hand on the wall itself.',
  2,
  ['wall', 'outside'],
  [
    ['plaster-lime', 'Lime plaster', '#e0d6c5', cloud('#cfc3ae', 0.4, 700, 0.9)],
    ['plaster-clay', 'Clay plaster', '#b98f72', cloud('#a88165', 0.4, 700, 0.92)],
    [
      'brick-red',
      'Exposed red brick',
      '#a4563c',
      laid({ ...cloud('#7d3a27', 0.8, 90, 0.88) }, 230, 75, '#cbbfae', {
        joint: 10,
        shift: 0.5,
        across: 4,
        up: 12,
        vary: 0.13,
      }),
    ],
    [
      'brick-white',
      'White washed brick',
      '#e2ddd3',
      laid({ ...cloud('#cfc8bb', 0.7, 90, 0.88) }, 230, 75, '#d8d2c6', {
        joint: 10,
        shift: 0.5,
        across: 4,
        up: 12,
        vary: 0.05,
      }),
    ],
  ],
);

export const materials: readonly Material[] = all;
const byId = new Map(all.map((one) => [one.id, one]));
export const materialOf = (id: string): Material | undefined => byId.get(id);

/** What people say, in the words of the library. */
const sayings: readonly (readonly [RegExp, string])[] = [
  [/\b(?:sun)?mica\b/g, 'laminate'],
  [/\blouvers?\b|\blouvres?\b/g, 'louvre panel'],
  [/\bfluting\b|\bribbed\b|\breeded\b/g, 'fluted'],
  [/\bslatted\b|\bbatten(?:s|ed)?\b/g, 'slats'],
  [/\bitalian marble\b/g, 'statuario marble'],
  [/\b(?:vitrified|porcelain)\b/g, 'gvt'],
  [/\bpolished concrete\b|\bcement\b/g, 'microcement'],
  [/\bwooden\b/g, 'wood'],
  [/\bmoroccan\b|\bhandmade\b/g, 'zellige'],
  [/\bgr[ae]y\b/g, 'grey'],
  [/\bsmoke\b/g, 'smoked'],
  [/\bcalcutta\b/g, 'calacatta'],
];
const tokens = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z]+/g) ?? []).filter(
    (word) => word.length > 2 && !/^(?:look|matte?|sheet)$/.test(word),
  );
/** Words that name a colour or a size of many things and no material by themselves. */
const loose = new Set(['white', 'black', 'grey', 'green', 'dark', 'light', 'warm', 'gold', 'pure']);

/** The material that fits these words best in one of these places, or null when none is meant. */
export function findMaterial(
  words: string,
  places: readonly Place[],
  colour = '',
): Material | null {
  const said = tokens(
    sayings.reduce((text, [from, to]) => text.replace(from, to), words.toLowerCase()),
  );
  const shade = tokens(colour.toLowerCase().replace(/\bgray\b/g, 'grey'));
  let best: { material: Material; score: number } | null = null;
  for (const material of all) {
    if (!places.some((place) => material.places.includes(place))) continue;
    const name = new Set(tokens(material.name)),
      kind = new Set(tokens(material.kind));
    const named = said.filter((word) => name.has(word)),
      kinds = said.filter((word) => kind.has(word) && !name.has(word));
    if (![...named, ...kinds].some((word) => !loose.has(word))) continue;
    // Of two that are named alike the one with the shorter name says nothing that was not asked.
    const score =
      named.length * 3 +
      kinds.length * 2 +
      shade.filter((word) => name.has(word) && !named.includes(word)).length -
      (name.size - named.length) * 0.1;
    if (!best || score > best.score) best = { material, score };
  }
  return best?.material ?? null;
}
