import { KINDS, PAPERS } from './pens.js';

// Draw the page and all visible layers to a canvas, simulating each tool's look.
export function renderPreview(canvas, { page, paper, margin, layers, pens, highlight, plotted }) {
  const dpr = window.devicePixelRatio || 1;
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const pad = 36;
  const s = Math.min((cw - pad * 2) / page.w, (ch - pad * 2) / page.h) * dpr;
  const ox = (canvas.width - page.w * s) / 2, oy = (canvas.height - page.h * s) / 2;

  // paper
  const paperColor = PAPERS[paper]?.color || '#fff';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 24 * dpr; ctx.shadowOffsetY = 6 * dpr;
  ctx.fillStyle = paperColor;
  ctx.fillRect(ox, oy, page.w * s, page.h * s);
  ctx.restore();

  // paper grain
  ctx.save();
  ctx.globalAlpha = 0.035;
  ctx.fillStyle = isDark(paperColor) ? '#fff' : '#000';
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1800; i++) ctx.fillRect(ox + r() * page.w * s, oy + r() * page.h * s, dpr, dpr);
  ctx.restore();

  // margin guide
  ctx.save();
  ctx.setLineDash([4 * dpr, 4 * dpr]);
  ctx.strokeStyle = isDark(paperColor) ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)';
  ctx.lineWidth = dpr;
  ctx.strokeRect(ox + margin * s, oy + margin * s, (page.w - margin * 2) * s, (page.h - margin * 2) * s);
  ctx.restore();

  const dark = isDark(paperColor);
  for (const L of layers) {
    if (!L.visible || !L.paths) continue;
    const pen = pens.find((p) => p.id === L.penId) || pens[0];
    const tex = KINDS[pen.kind]?.texture || 'ink';
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = pen.color;
    ctx.lineWidth = Math.max(0.5 * dpr, pen.width * s);
    ctx.globalCompositeOperation = dark ? 'source-over' : 'multiply';
    let alpha = { ink: 0.95, gel: 0.97, marker: 0.82, pencil: 0.5 }[tex] ?? 0.95;
    if (highlight && highlight !== L.id) alpha *= 0.25;
    ctx.globalAlpha = alpha;
    strokePaths(ctx, L.paths, s, ox, oy, 0);
    if (tex === 'pencil') { ctx.globalAlpha = alpha * 0.6; strokePaths(ctx, L.paths, s, ox, oy, 0.12 * s); }
    ctx.restore();
  }

  if (plotted) {
    ctx.save();
    ctx.fillStyle = '#ff5a1f';
    ctx.beginPath(); ctx.arc(ox + plotted[0] * s, oy + plotted[1] * s, 4 * dpr, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function strokePaths(ctx, paths, s, ox, oy, jitter) {
  ctx.beginPath();
  for (const p of paths) {
    ctx.moveTo(ox + p[0][0] * s + jitter, oy + p[0][1] * s);
    for (let i = 1; i < p.length; i++) ctx.lineTo(ox + p[i][0] * s + jitter, oy + p[i][1] * s + (jitter ? jitter * 0.5 : 0));
  }
  ctx.stroke();
}

export function isDark(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
}
