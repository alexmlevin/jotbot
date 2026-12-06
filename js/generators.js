// Pattern generators. Each returns an array of polylines (mm) inside `rect`.
import { makeRng, makeNoise } from './rng.js';
import { textPaths, FONT_OPTIONS } from './text.js';

const range = (key, label, min, max, step, def) => ({ key, label, type: 'range', min, max, step, default: def });
const select = (key, label, options, def) => ({ key, label, type: 'select', options, default: def });
const check = (key, label, def) => ({ key, label, type: 'check', default: def });
const text = (key, label, def) => ({ key, label, type: 'text', default: def });

const center = (r) => [r.x + r.w / 2, r.y + r.h / 2];

export const GENERATORS = {
  flow: {
    name: 'Flow field',
    blurb: 'Hair-like strands following an invisible current.',
    params: [
      range('count', 'Strands', 50, 3000, 10, 700),
      range('length', 'Strand length (mm)', 5, 300, 1, 60),
      range('scale', 'Current size', 5, 200, 1, 60),
      range('turbulence', 'Turbulence', 0.2, 6, 0.1, 2),
      range('detail', 'Detail', 1, 5, 1, 2),
      check('grid', 'Even start points', true),
    ],
    generate(p, rect, seed) {
      const rng = makeRng(seed), nz = makeNoise(seed);
      const out = [];
      const step = 0.6;
      const n = p.count;
      const cols = Math.ceil(Math.sqrt((n * rect.w) / rect.h)), rows = Math.ceil(n / cols);
      for (let i = 0; i < n; i++) {
        let x, y;
        if (p.grid) {
          x = rect.x + ((i % cols) + rng.range(0.1, 0.9)) * (rect.w / cols);
          y = rect.y + (Math.floor(i / cols) + rng.range(0.1, 0.9)) * (rect.h / rows);
        } else { x = rng.range(rect.x, rect.x + rect.w); y = rng.range(rect.y, rect.y + rect.h); }
        const line = [[x, y]];
        const steps = Math.floor(p.length / step);
        for (let s = 0; s < steps; s++) {
          const a = nz.fbm(x / p.scale, y / p.scale, p.detail) * Math.PI * p.turbulence;
          x += Math.cos(a) * step; y += Math.sin(a) * step;
          if (x < rect.x || x > rect.x + rect.w || y < rect.y || y > rect.y + rect.h) break;
          line.push([x, y]);
        }
        if (line.length > 3) out.push(line);
      }
      return out;
    },
  },

  ridges: {
    name: 'Ridges',
    blurb: 'Stacked mountain lines with hidden-line removal.',
    params: [
      range('rows', 'Lines', 10, 200, 1, 70),
      range('amp', 'Height (mm)', 1, 80, 1, 22),
      range('freq', 'Roughness', 2, 80, 1, 18),
      range('peak', 'Center focus', 0, 1, 0.05, 0.75),
      check('hidden', 'Hide lines behind', true),
    ],
    generate(p, rect, seed) {
      const nz = makeNoise(seed);
      const res = 0.5;
      const cols = Math.ceil(rect.w / res) + 1;
      const sky = new Float64Array(cols).fill(Infinity);
      const out = [];
      const gap = (rect.h - p.amp) / Math.max(1, p.rows - 1);
      for (let r = p.rows - 1; r >= 0; r--) {
        const base = rect.y + p.amp + r * gap;
        let cur = [];
        for (let c = 0; c < cols; c++) {
          const x = rect.x + c * res;
          const t = (x - rect.x) / rect.w;
          const env = (1 - p.peak) + p.peak * Math.pow(Math.sin(Math.PI * t), 3);
          const n = Math.max(0, nz.fbm(x / (200 / p.freq), r * 0.35, 3) * 0.5 + 0.5);
          const y = base - p.amp * env * Math.pow(n, 1.6) * 1.6;
          const visible = !p.hidden || y < sky[c] - 0.15;
          if (visible) cur.push([x, Math.max(rect.y, y)]);
          else if (cur.length) { if (cur.length > 1) out.push(cur); cur = []; }
          if (y < sky[c]) sky[c] = y;
        }
        if (cur.length > 1) out.push(cur);
      }
      return out;
    },
  },

  hatch: {
    name: 'Hatching',
    blurb: 'Parallel or cross-hatched fill. Great with a shape mask.',
    params: [
      range('spacing', 'Spacing (mm)', 0.4, 15, 0.1, 2),
      range('angle', 'Angle', 0, 180, 1, 45),
      check('cross', 'Cross-hatch', false),
      range('crossAngle', 'Cross angle', 0, 180, 1, 90),
      range('wobble', 'Hand wobble', 0, 2, 0.05, 0),
    ],
    generate(p, rect, seed) {
      const nz = makeNoise(seed);
      const out = [];
      const pass = (deg, off) => {
        const a = (deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
        const [cx, cy] = center(rect);
        const R = Math.hypot(rect.w, rect.h) / 2 + 2;
        for (let d = -R; d <= R; d += p.spacing) {
          const line = [];
          for (let t = -R; t <= R; t += 1) {
            const w = p.wobble ? nz.noise((t + off) / 25, d / 7) * p.wobble : 0;
            line.push([cx + ca * t - sa * (d + w), cy + sa * t + ca * (d + w)]);
          }
          out.push(line);
        }
      };
      pass(p.angle, 0);
      if (p.cross) pass(p.angle + p.crossAngle, 999);
      return out;
    },
  },

  truchet: {
    name: 'Truchet tiles',
    blurb: 'Random quarter-arc tiles that weave into mazes.',
    params: [
      range('cell', 'Tile size (mm)', 4, 60, 1, 14),
      range('bands', 'Arcs per corner', 1, 8, 1, 3),
      select('style', 'Style', [{ value: 'arcs', label: 'Arcs' }, { value: 'diag', label: 'Diagonals' }], 'arcs'),
    ],
    generate(p, rect, seed) {
      const rng = makeRng(seed);
      const out = [];
      const s = p.cell;
      const cols = Math.floor(rect.w / s), rows = Math.floor(rect.h / s);
      const ox = rect.x + (rect.w - cols * s) / 2, oy = rect.y + (rect.h - rows * s) / 2;
      const arc = (cx, cy, r, a0) => {
        const pts = [];
        for (let k = 0; k <= 16; k++) { const a = a0 + (k / 16) * (Math.PI / 2); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
        return pts;
      };
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const x = ox + i * s, y = oy + j * s, flip = rng.chance(0.5);
        for (let b = 1; b <= p.bands; b++) {
          const f = b / (p.bands + 1);
          if (p.style === 'diag') {
            const o = (f - 0.5) * s;
            if (flip) out.push([[x, y + s / 2 + o], [x + s / 2 + o, y]], [[x + s / 2 - o, y + s], [x + s, y + s / 2 - o]]);
            else out.push([[x, y + s / 2 - o], [x + s / 2 - o, y + s]], [[x + s / 2 + o, y], [x + s, y + s / 2 + o]]);
          } else {
            const r = f * s;
            if (flip) out.push(arc(x, y, r, 0), arc(x + s, y + s, r, Math.PI));
            else out.push(arc(x + s, y, r, Math.PI / 2), arc(x, y + s, r, -Math.PI / 2));
          }
        }
      }
      return out;
    },
  },

  spiro: {
    name: 'Spirograph',
    blurb: 'Classic hypotrochoid loops.',
    params: [
      range('R', 'Big wheel', 20, 200, 1, 100),
      range('r', 'Small wheel', 3, 150, 1, 37),
      range('d', 'Pen offset', 1, 150, 1, 60),
      range('copies', 'Rotated copies', 1, 12, 1, 1),
      range('size', 'Size (%)', 10, 100, 1, 90),
    ],
    generate(p, rect) {
      const [cx, cy] = center(rect);
      const gcd = (a, b) => (b ? gcd(b, a % b) : a);
      const turns = p.r / gcd(Math.round(p.R), Math.round(p.r));
      const maxR = Math.abs(p.R - p.r) + p.d;
      const scale = ((Math.min(rect.w, rect.h) / 2) * (p.size / 100)) / maxR;
      const out = [];
      for (let c = 0; c < p.copies; c++) {
        const rot = (c / p.copies) * ((Math.PI * 2) / Math.max(1, turns));
        const pts = [];
        const N = Math.min(40000, Math.ceil(turns * 720));
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * turns * Math.PI * 2;
          const k = (p.R - p.r) / p.r;
          const x = (p.R - p.r) * Math.cos(t) + p.d * Math.cos(k * t);
          const y = (p.R - p.r) * Math.sin(t) - p.d * Math.sin(k * t);
          const xr = x * Math.cos(rot) - y * Math.sin(rot), yr = x * Math.sin(rot) + y * Math.cos(rot);
          pts.push([cx + xr * scale, cy + yr * scale]);
        }
        out.push(pts);
      }
      return out;
    },
  },

  lissajous: {
    name: 'Lissajous',
    blurb: 'Harmonic figures, like an oscilloscope.',
    params: [
      range('a', 'X frequency', 1, 15, 1, 3),
      range('b', 'Y frequency', 1, 15, 1, 4),
      range('phase', 'Phase', 0, 180, 1, 90),
      range('echoes', 'Echo lines', 1, 30, 1, 8),
      range('shrink', 'Echo spacing (%)', 0, 10, 0.5, 3),
    ],
    generate(p, rect) {
      const [cx, cy] = center(rect);
      const out = [];
      for (let e = 0; e < p.echoes; e++) {
        const k = 1 - (e * p.shrink) / 100;
        if (k <= 0) break;
        const pts = [];
        const N = 3000;
        for (let i = 0; i <= N; i++) {
          const t = (i / N) * Math.PI * 2;
          pts.push([cx + (Math.sin(p.a * t + (p.phase * Math.PI) / 180) * rect.w * k) / 2, cy + (Math.sin(p.b * t) * rect.h * k) / 2]);
        }
        out.push(pts);
      }
      return out;
    },
  },

  moire: {
    name: 'Moiré rings',
    blurb: 'Two sets of rings that interfere into ghost patterns.',
    params: [
      range('spacing', 'Ring spacing (mm)', 0.8, 10, 0.1, 2.2),
      range('offset', 'Center offset (mm)', 0, 80, 0.5, 14),
      range('angle', 'Offset direction', 0, 360, 1, 0),
      check('second', 'Second ring set', true),
    ],
    generate(p, rect) {
      const [cx, cy] = center(rect);
      const R = Math.hypot(rect.w, rect.h) / 2 + p.offset;
      const a = (p.angle * Math.PI) / 180;
      const set = (x0, y0) => {
        const out = [];
        for (let r = p.spacing; r < R; r += p.spacing) {
          const pts = [], N = Math.max(24, Math.ceil(r * 2));
          for (let i = 0; i <= N; i++) { const t = (i / N) * Math.PI * 2; pts.push([x0 + Math.cos(t) * r, y0 + Math.sin(t) * r]); }
          out.push(pts);
        }
        return out;
      };
      const dx = (Math.cos(a) * p.offset) / 2, dy = (Math.sin(a) * p.offset) / 2;
      return [...set(cx - dx, cy - dy), ...(p.second ? set(cx + dx, cy + dy) : [])];
    },
  },

  tunnel: {
    name: 'Twisted squares',
    blurb: 'Nested polygons, each a little rotated.',
    params: [
      range('sides', 'Sides', 3, 12, 1, 4),
      range('count', 'Layers', 3, 200, 1, 60),
      range('twist', 'Twist per layer', -10, 10, 0.1, 2.5),
      range('size', 'Size (%)', 10, 100, 1, 95),
    ],
    generate(p, rect) {
      const [cx, cy] = center(rect);
      const R0 = (Math.min(rect.w, rect.h) / 2) * (p.size / 100);
      const out = [];
      for (let i = 0; i < p.count; i++) {
        const r = R0 * (1 - i / p.count);
        const rot = (i * p.twist * Math.PI) / 180 - Math.PI / 2 + Math.PI / p.sides;
        const pts = [];
        for (let k = 0; k <= p.sides; k++) { const t = rot + (k / p.sides) * Math.PI * 2; pts.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
        out.push(pts);
      }
      return out;
    },
  },

  dots: {
    name: 'Stipple',
    blurb: 'Tiny marks whose density follows a noise map.',
    params: [
      range('count', 'Marks', 200, 20000, 100, 4000),
      range('scale', 'Cloud size', 10, 200, 1, 70),
      range('contrast', 'Contrast', 0.5, 5, 0.1, 2.2),
      range('mark', 'Mark size (mm)', 0.2, 3, 0.1, 0.6),
      select('shape', 'Mark', [{ value: 'dot', label: 'Dot' }, { value: 'dash', label: 'Dash' }, { value: 'circle', label: 'Tiny circle' }], 'dot'),
    ],
    generate(p, rect, seed) {
      const rng = makeRng(seed), nz = makeNoise(seed);
      const out = [];
      let tries = 0;
      while (out.length < p.count && tries++ < p.count * 30) {
        const x = rng.range(rect.x, rect.x + rect.w), y = rng.range(rect.y, rect.y + rect.h);
        const v = Math.pow(nz.fbm(x / p.scale, y / p.scale, 3) * 0.5 + 0.5, p.contrast);
        if (rng.next() > v) continue;
        const m = p.mark / 2;
        if (p.shape === 'dash') { const a = nz.noise(x / 30, y / 30) * Math.PI; out.push([[x - Math.cos(a) * m * 2, y - Math.sin(a) * m * 2], [x + Math.cos(a) * m * 2, y + Math.sin(a) * m * 2]]); }
        else if (p.shape === 'circle') { const pts = []; for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI * 2; pts.push([x + Math.cos(t) * m, y + Math.sin(t) * m]); } out.push(pts); }
        else out.push([[x - m * 0.3, y], [x + m * 0.3, y + 0.05]]);
      }
      return out;
    },
  },

  frame: {
    name: 'Frame',
    blurb: 'Clean borders, with optional corner ornaments.',
    params: [
      range('lines', 'Lines', 1, 6, 1, 2),
      range('gap', 'Gap (mm)', 0.5, 10, 0.5, 2),
      range('inset', 'Inset (mm)', 0, 40, 0.5, 0),
      check('corners', 'Corner squares', false),
    ],
    generate(p, rect) {
      const out = [];
      for (let i = 0; i < p.lines; i++) {
        const o = p.inset + i * p.gap;
        const x0 = rect.x + o, y0 = rect.y + o, x1 = rect.x + rect.w - o, y1 = rect.y + rect.h - o;
        if (x1 > x0 && y1 > y0) out.push([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]);
      }
      if (p.corners) {
        const s = p.gap * p.lines * 2 + 4, o = p.inset;
        for (const [cx, cy] of [[rect.x + o, rect.y + o], [rect.x + rect.w - o - s, rect.y + o], [rect.x + o, rect.y + rect.h - o - s], [rect.x + rect.w - o - s, rect.y + rect.h - o - s]]) {
          out.push([[cx, cy], [cx + s, cy], [cx + s, cy + s], [cx, cy + s], [cx, cy]]);
          out.push([[cx, cy], [cx + s, cy + s]], [[cx + s, cy], [cx, cy + s]]);
        }
      }
      return out;
    },
  },

  text: {
    name: 'Words',
    blurb: 'Single-stroke lettering that looks hand-written.',
    params: [
      text('text', 'Text', 'Hello from JotBot'),
      select('font', 'Font', FONT_OPTIONS, 'scripts'),
      range('size', 'Letter height (mm)', 2, 80, 0.5, 14),
      select('align', 'Align', [{ value: 'left', label: 'Left' }, { value: 'center', label: 'Center' }, { value: 'right', label: 'Right' }], 'center'),
      range('top', 'Position from top (%)', 0, 100, 1, 45),
      range('lineHeight', 'Line spacing', 0.8, 3, 0.05, 1.2),
      range('tracking', 'Letter spacing', -4, 20, 0.5, 0),
      range('strokes', 'Bold passes', 1, 4, 1, 1),
    ],
    generate(p, rect) {
      const y = rect.y + (rect.h * p.top) / 100;
      const out = [];
      for (let k = 0; k < p.strokes; k++) {
        const off = k * 0.25;
        out.push(...textPaths(p.text, { font: p.font, size: p.size, x: rect.x + off, y: y + off * 0.5, width: rect.w, align: p.align, lineHeight: p.lineHeight, tracking: p.tracking }));
      }
      return out;
    },
  },
};

export function defaultParams(genId) {
  const g = GENERATORS[genId];
  return Object.fromEntries(g.params.map((p) => [p.key, p.default]));
}
