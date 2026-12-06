// The pen rack. Each tool knows how it looks (preview) and how it should be driven (plot).
// kind drives defaults: pencils go slower and press harder, markers go faster.

export const KINDS = {
  fineliner: { label: 'Fineliner', speed: 35, down: 30, texture: 'ink' },
  gel: { label: 'Gel pen', speed: 25, down: 30, texture: 'gel' },
  marker: { label: 'Marker', speed: 45, down: 32, texture: 'marker' },
  brush: { label: 'Brush pen', speed: 20, down: 26, texture: 'marker' },
  pencil: { label: 'Pencil', speed: 18, down: 22, texture: 'pencil' },
  ballpoint: { label: 'Ballpoint', speed: 30, down: 28, texture: 'ink' },
};

// Alex's actual rack (Dec 2026). He has most of these in many colors —
// duplicate an entry in the Pen rack and change the color.
export const DEFAULT_PENS = [
  { id: 'micron-01', name: 'Sakura Pigma Micron 01', kind: 'fineliner', color: '#141418', width: 0.25 },
  { id: 'sharpie-fine-lilac', name: 'Sharpie Fine Point Lilac', kind: 'marker', color: '#b48fd6', width: 0.9 },
  { id: 'prisma-fine-silver', name: 'Prismacolor Premier Fine Line Metallic Silver', kind: 'gel', color: '#a9adb3', width: 0.5 },
  { id: 'pilot-gold', name: 'Pilot Gold Marker (medium, paint)', kind: 'marker', color: '#c9a24a', width: 1.6 },
  { id: 'prisma-dual-black-fine', name: 'Prismacolor Premier Dual Black (fine tip)', kind: 'marker', color: '#151515', width: 0.7 },
  { id: 'prisma-dual-black-broad', name: 'Prismacolor Premier Dual Black (broad chisel)', kind: 'marker', color: '#151515', width: 3 },
  { id: 'ohuhu-fine', name: 'Ohuhu Art Marker (fine tip)', kind: 'marker', color: '#3a6fd8', width: 0.8 },
  { id: 'chartpak-cool-gray', name: 'Chartpak AD Cool Gray (chisel)', kind: 'marker', color: '#9aa0a6', width: 3.5 },
  { id: 'tombow-abt-850', name: 'Tombow ABT 850 (brush)', kind: 'brush', color: '#efc7a8', width: 1.5 },
  { id: 'tombow-abt-850-fine', name: 'Tombow ABT 850 (bullet tip)', kind: 'marker', color: '#efc7a8', width: 0.8 },
];

export const PAPERS = {
  white: { label: 'White', color: '#fbfaf7' },
  cream: { label: 'Cream', color: '#f3ead6' },
  kraft: { label: 'Kraft', color: '#c9a77c' },
  grey: { label: 'Stone grey', color: '#bcbab4' },
  black: { label: 'Black', color: '#1a1a1c' },
  navy: { label: 'Navy', color: '#1d2742' },
};

export const SIZES = {
  letter: { label: 'Letter 8.5×11 in', w: 215.9, h: 279.4 },
  a4: { label: 'A4', w: 210, h: 297 },
  a5: { label: 'A5', w: 148, h: 210 },
  '5x7': { label: '5×7 in', w: 127, h: 177.8 },
  '9x12': { label: '9×12 in', w: 228.6, h: 304.8 },
  a3: { label: 'A3 (needs A3 machine)', w: 297, h: 420 },
  tabloid: { label: '11×17 in (needs A3 machine)', w: 279.4, h: 431.8 },
  card: { label: 'Card 4×6 in', w: 101.6, h: 152.4 },
};

// Usable travel per AxiDraw model (mm), x = long axis.
export const MODELS = {
  v3: { label: 'AxiDraw V3 / SE-A4', x: 300, y: 218 },
  a3: { label: 'AxiDraw V3/A3 / SE-A3', x: 430, y: 297 },
  xlx: { label: 'AxiDraw V3 XLX', x: 595, y: 218 },
  mini: { label: 'AxiDraw MiniKit', x: 160, y: 101 },
};
