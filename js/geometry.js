// Polyline helpers. A "path" is an array of [x, y] points in millimeters.

export function densify(path, maxSeg = 0.5) {
  if (path.length < 2) return path;
  const out = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1], [x1, y1] = path[i];
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(d / maxSeg));
    for (let k = 1; k <= n; k++) out.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  return out;
}

// Mask shapes: inside(x, y) -> boolean
export function makeMask(mask, rect) {
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const size = (mask?.size ?? 100) / 100;
  let inside;
  switch (mask?.shape) {
    case 'circle': {
      const r = (Math.min(rect.w, rect.h) / 2) * size;
      inside = (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
      break;
    }
    case 'ring': {
      const r = (Math.min(rect.w, rect.h) / 2) * size;
      const r2 = r * 0.55;
      inside = (x, y) => { const d = (x - cx) ** 2 + (y - cy) ** 2; return d <= r * r && d >= r2 * r2; };
      break;
    }
    case 'rect': {
      const hw = (rect.w / 2) * size, hh = (rect.h / 2) * size;
      inside = (x, y) => Math.abs(x - cx) <= hw && Math.abs(y - cy) <= hh;
      break;
    }
    case 'diamond': {
      const hw = (rect.w / 2) * size, hh = (rect.h / 2) * size;
      inside = (x, y) => Math.abs(x - cx) / hw + Math.abs(y - cy) / hh <= 1;
      break;
    }
    default:
      inside = (x, y) => x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }
  if (mask?.invert && mask.shape && mask.shape !== 'none') {
    const inner = inside;
    inside = (x, y) => !inner(x, y) && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  }
  return inside;
}

export function clipPaths(paths, inside) {
  const out = [];
  for (const p of paths) {
    let cur = [];
    for (const pt of densify(p, 0.4)) {
      if (inside(pt[0], pt[1])) cur.push(pt);
      else if (cur.length) { if (cur.length > 1) out.push(cur); cur = []; }
    }
    if (cur.length > 1) out.push(cur);
  }
  return out;
}

// Ramer–Douglas–Peucker simplification (keeps plotting commands lean).
export function simplify(path, tol = 0.03) {
  if (path.length < 3) return path;
  const keep = new Uint8Array(path.length);
  keep[0] = keep[path.length - 1] = 1;
  const stack = [[0, path.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = path[a], [bx, by] = path[b];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    let maxD = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = path[i];
      let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
      t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px, ey = ay + t * dy - py;
      const d = ex * ex + ey * ey;
      if (d > maxD) { maxD = d; idx = i; }
    }
    if (maxD > t2 && idx > 0) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return path.filter((_, i) => keep[i]);
}

export function pathLength(p) {
  let L = 0;
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return L;
}

// Greedy nearest-neighbor ordering with path reversal + joining touching ends.
// Uses a coarse grid so it stays fast with tens of thousands of strokes.
export function optimize(paths, start = [0, 0], joinTol = 0.15) {
  const n = paths.length;
  if (n < 2) return paths.slice();
  const cell = 5;
  const grid = new Map();
  const key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  const add = (i, end) => {
    const p = paths[i][end ? paths[i].length - 1 : 0];
    const k = key(p[0], p[1]);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i * 2 + end);
  };
  for (let i = 0; i < n; i++) { add(i, 0); add(i, 1); }
  const used = new Uint8Array(n);
  const out = [];
  let [px, py] = start;
  for (let done = 0; done < n; done++) {
    let best = -1, bestD = Infinity;
    const cx = Math.floor(px / cell), cy = Math.floor(py / cell);
    for (let r = 0; r < 400 && best < 0; r++) {
      for (let gx = cx - r; gx <= cx + r; gx++) {
        for (let gy = cy - r; gy <= cy + r; gy++) {
          if (r > 0 && gx > cx - r && gx < cx + r && gy > cy - r && gy < cy + r) continue;
          const list = grid.get(`${gx},${gy}`);
          if (!list) continue;
          for (const e of list) {
            const i = e >> 1;
            if (used[i]) continue;
            const p = paths[i][(e & 1) ? paths[i].length - 1 : 0];
            const d = (p[0] - px) ** 2 + (p[1] - py) ** 2;
            if (d < bestD) { bestD = d; best = e; }
          }
        }
      }
    }
    if (best < 0) { // fallback: linear scan
      for (let i = 0; i < n; i++) if (!used[i]) { best = i * 2; break; }
    }
    const i = best >> 1;
    used[i] = 1;
    const p = (best & 1) ? paths[i].slice().reverse() : paths[i];
    const last = out[out.length - 1];
    if (last && Math.hypot(p[0][0] - px, p[0][1] - py) <= joinTol) last.push(...p.slice(1));
    else out.push(p.slice());
    [px, py] = p[p.length - 1];
  }
  return out;
}

export function bounds(paths) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of paths) for (const [x, y] of p) {
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
}
