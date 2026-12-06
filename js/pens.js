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

export const DEFAULT_PENS = [
  { id: 'micron-005', name: 'Micron 005 Black', kind: 'fineliner', color: '#1b1b1f', width: 0.2 },
  { id: 'micron-05', name: 'Micron 05 Black', kind: 'fineliner', color: '#141418', width: 0.45 },
  { id: 'sharpie-fine', name: 'Sharpie Fine Black', kind: 'marker', color: '#111111', width: 0.9 },
  { id: 'stabilo-red', name: 'Stabilo 88 Red', kind: 'fineliner', color: '#d6332f', width: 0.4 },
  { id: 'stabilo-blue', name: 'Stabilo 88 Ultramarine', kind: 'fineliner', color: '#2843a8', width: 0.4 },
  { id: 'stabilo-teal', name: 'Stabilo 88 Turquoise', kind: 'fineliner', color: '#0d8f8a', width: 0.4 },
  { id: 'gelly-gold', name: 'Gelly Roll Gold', kind: 'gel', color: '#c9a24a', width: 0.5 },
  { id: 'gelly-white', name: 'Gelly Roll White', kind: 'gel', color: '#f4f1ea', width: 0.5 },
  { id: 'pencil-2b', name: 'Staedtler 2B Pencil', kind: 'pencil', color: '#5d5f63', width: 0.35 },
  { id: 'brush-black', name: 'Pentel Brush Pen', kind: 'brush', color: '#121212', width: 1.4 },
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
