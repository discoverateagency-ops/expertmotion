// ADR-043: the 40 kinetic beats of preset:shape.kinetic (five groups of eight). One source of truth for the catalogue params
// (zod enum), the engine renderer, the composer's `beat` block and the prompts. `loopMs` = the natural loop length of the beat.
export const KINETIC_GROUPS = ['morph', 'bounce', 'burst', 'rhythm', 'draw'] as const;
export type KineticGroup = (typeof KINETIC_GROUPS)[number];

export interface KineticInfo { readonly id: string; readonly group: KineticGroup; readonly en: string; readonly idn: string; readonly loopMs: number; readonly sfx: 'whoosh' | 'pop' | 'click' | 'tick' | 'ding' | 'rise' | null }
const k = (id: string, group: KineticGroup, en: string, idn: string, loopMs: number, sfx: KineticInfo['sfx']): KineticInfo => ({ id, group, en, idn, loopMs, sfx });

export const KINETIC_CATALOGUE: readonly KineticInfo[] = [
  // Morph — one shape turns into another
  k('circle-to-square', 'morph', 'Circle to square', 'Lingkaran ke kotak', 2000, 'whoosh'),
  k('shape-cycle', 'morph', 'Shape cycle', 'Siklus bentuk', 3200, 'whoosh'),
  k('blob-morph', 'morph', 'Blob morph', 'Gumpalan lentur', 2400, null),
  k('split-merge', 'morph', 'Split and merge', 'Pecah dan satu', 2000, 'pop'),
  k('paper-fold', 'morph', 'Paper fold', 'Lipat kertas', 2200, 'whoosh'),
  k('star-morph', 'morph', 'Star morph', 'Lingkaran jadi bintang', 2200, 'pop'),
  k('corner-twist', 'morph', 'Corner twist', 'Putar sudut', 2400, 'whoosh'),
  k('flip-tiles', 'morph', 'Flip tiles', 'Balik ubin', 2400, 'tick'),
  // Bounce — squash, stretch and spring
  k('bounce-drop', 'bounce', 'Bounce drop', 'Bola jatuh', 2000, 'pop'),
  k('squash-stretch', 'bounce', 'Squash and stretch', 'Pipih dan lonjong', 1800, null),
  k('elastic-pop', 'bounce', 'Elastic pop', 'Muncul elastis', 2000, 'pop'),
  k('newton-cradle', 'bounce', "Newton's cradle", 'Ayunan Newton', 2000, 'tick'),
  k('jelly-wobble', 'bounce', 'Jelly wobble', 'Goyang jeli', 2000, 'pop'),
  k('spin-snap', 'bounce', 'Spin snap', 'Putar jepret', 2000, 'click'),
  k('slide-through', 'bounce', 'Slide through', 'Meluncur lewat', 1600, 'whoosh'),
  k('heartbeat', 'bounce', 'Heartbeat', 'Detak jantung', 1600, null),
  // Burst — things fly outward
  k('confetti-burst', 'burst', 'Confetti burst', 'Ledakan konfeti', 2400, 'pop'),
  k('shape-explosion', 'burst', 'Shape explosion', 'Ledakan bentuk', 2200, 'pop'),
  k('firework', 'burst', 'Firework', 'Kembang api', 2600, 'rise'),
  k('bubble-pop', 'burst', 'Bubble pop', 'Gelembung pecah', 2200, 'pop'),
  k('shockwave', 'burst', 'Shockwave', 'Gelombang kejut', 2000, 'whoosh'),
  k('radial-fan', 'burst', 'Radial fan', 'Kipas melingkar', 2400, null),
  k('particle-orbit', 'burst', 'Particle orbit', 'Orbit partikel', 3000, null),
  k('spiral-out', 'burst', 'Spiral out', 'Spiral keluar', 2400, 'whoosh'),
  // Rhythm — repeated beats that keep time with the voice
  k('domino-fall', 'rhythm', 'Domino fall', 'Domino jatuh', 3000, 'tick'),
  k('wave-dots', 'rhythm', 'Wave dots', 'Titik bergelombang', 2000, null),
  k('grid-cascade', 'rhythm', 'Grid cascade', 'Kisi berjenjang', 2400, null),
  k('equalizer', 'rhythm', 'Equalizer', 'Ekualiser', 2000, null),
  k('shape-parade', 'rhythm', 'Shape parade', 'Pawai bentuk', 2400, 'tick'),
  k('stack-up', 'rhythm', 'Stack up', 'Tumpuk naik', 3000, 'tick'),
  k('stair-hop', 'rhythm', 'Stair hop', 'Loncat tangga', 3000, 'tick'),
  k('loader-dots', 'rhythm', 'Loader dots', 'Titik memuat', 1400, null),
  // Draw — strokes that draw themselves
  k('squiggle-draw', 'draw', 'Squiggle draw', 'Garis gelombang', 2400, null),
  k('circle-draw', 'draw', 'Circle draw', 'Lingkaran digambar', 2400, null),
  k('check-draw', 'draw', 'Check draw', 'Centang digambar', 2000, 'ding'),
  k('underline-swipe', 'draw', 'Underline swipe', 'Garis bawah menyapu', 2000, 'whoosh'),
  k('arrow-draw', 'draw', 'Arrow draw', 'Panah digambar', 2400, 'whoosh'),
  k('spirograph', 'draw', 'Spirograph', 'Spirograf', 3600, null),
  k('path-follow', 'draw', 'Path follow', 'Ikuti jalur', 2400, null),
  k('infinity-draw', 'draw', 'Infinity draw', 'Tak hingga digambar', 3000, null),
];

export const KINETIC_KINDS = KINETIC_CATALOGUE.map((x) => x.id) as unknown as readonly [string, ...string[]];
export type KineticKindId = string;
const BY_ID = new Map(KINETIC_CATALOGUE.map((x) => [x.id, x] as const));
export const kineticInfo = (id: string): KineticInfo | undefined => BY_ID.get(id);
export const isKineticKind = (v: unknown): v is string => typeof v === 'string' && BY_ID.has(v);
