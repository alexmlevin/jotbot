import { FONTS } from './fonts-data.js';

export const FONT_OPTIONS = Object.entries(FONTS).map(([id, f]) => ({ value: id, label: f.name }));

const CAP = 21; // font units from top of capitals to baseline (approx)

// Lay out multi-line text as single-stroke polylines (mm).
export function textPaths(text, { font = 'futural', size = 12, x = 0, y = 0, width = 100, align = 'left', lineHeight = 1.5, tracking = 0 }) {
  const f = FONTS[font] || FONTS.futural;
  const s = size / CAP; // size = cap height in mm
  const spaceW = 14;
  const lines = wrap(String(text ?? ''), f, s, spaceW, tracking, width);
  const out = [];
  lines.forEach((line, li) => {
    const w = measure(line, f, spaceW, tracking) * s;
    let ox = x;
    if (align === 'center') ox = x + (width - w) / 2;
    else if (align === 'right') ox = x + width - w;
    const oy = y + li * size * lineHeight * 1.4;
    let cx = 0;
    for (const ch of line) {
      const code = ch.charCodeAt(0);
      if (code === 32) { cx += spaceW + tracking; continue; }
      const g = f.chars[code - 33];
      if (!g) { cx += spaceW + tracking; continue; }
      const [adv, polys] = g;
      for (const poly of polys) {
        const pts = [];
        for (let i = 0; i < poly.length; i += 2) pts.push([ox + (cx + poly[i]) * s, oy + (poly[i + 1] - 1) * s]);
        out.push(pts);
      }
      cx += adv + tracking;
    }
  });
  return out;
}

function measure(line, f, spaceW, tracking) {
  let w = 0;
  for (const ch of line) {
    const code = ch.charCodeAt(0);
    const g = code === 32 ? null : f.chars[code - 33];
    w += (g ? g[0] : spaceW) + tracking;
  }
  return w;
}

function wrap(text, f, s, spaceW, tracking, width) {
  const out = [];
  for (const para of text.split('\n')) {
    const words = para.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (line && measure(test, f, spaceW, tracking) * s > width) { out.push(line); line = word; }
      else line = test;
    }
    out.push(line);
  }
  return out;
}
