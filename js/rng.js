// Seeded randomness + 2D gradient noise, so every piece can be re-rolled or reproduced exactly.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed) {
  const r = mulberry32(seed);
  return {
    next: r,
    range: (a, b) => a + (b - a) * r(),
    int: (a, b) => Math.floor(a + (b - a + 1) * r()),
    pick: (arr) => arr[Math.floor(r() * arr.length)],
    chance: (p) => r() < p,
  };
}

export function makeNoise(seed) {
  const r = mulberry32(seed ^ 0x9e3779b9);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const grads = Array.from({ length: 256 }, () => {
    const a = r() * Math.PI * 2;
    return [Math.cos(a), Math.sin(a)];
  });
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const dot = (ix, iy, x, y) => {
    const g = grads[perm[perm[ix & 255] + (iy & 255)]];
    return g[0] * (x - ix) + g[1] * (y - iy);
  };
  function noise(x, y) {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const sx = fade(x - x0), sy = fade(y - y0);
    const n00 = dot(x0, y0, x, y), n10 = dot(x0 + 1, y0, x, y);
    const n01 = dot(x0, y0 + 1, x, y), n11 = dot(x0 + 1, y0 + 1, x, y);
    const a = n00 + sx * (n10 - n00);
    const b = n01 + sx * (n11 - n01);
    return (a + sy * (b - a)) * 1.414; // roughly -1..1
  }
  function fbm(x, y, octaves = 3) {
    let v = 0, amp = 1, f = 1, norm = 0;
    for (let i = 0; i < octaves; i++) {
      v += amp * noise(x * f, y * f);
      norm += amp; amp *= 0.5; f *= 2;
    }
    return v / norm;
  }
  return { noise, fbm };
}
