// Talks to the AxiDraw's EiBotBoard (EBB) straight from Chrome via WebSerial.
// Machine coordinates are millimeters from the home corner (top-left, where the
// carriage sits when you connect). AxiDraw has no limit switches: park it home first.

const STEPS_PER_MM = 80; // 2032 steps/inch at 16x microstepping
const SERVO_MIN = 9855, SERVO_MAX = 27831; // standard AxiDraw pen-lift servo range
const MAX_STEP_RATE = 25; // steps per ms

export class EBB {
  constructor() {
    this.port = null; this.reader = null; this.writer = null;
    this.buf = ''; this.waiter = null; this.pending = [];
    this.connected = false;
    this.sx = 0; this.sy = 0; // current position in steps
    this.penIsUp = true;
    this.log = () => {};
  }

  static supported() { return typeof navigator !== 'undefined' && 'serial' in navigator; }

  async connect() {
    const filters = [{ usbVendorId: 0x04d8, usbProductId: 0xfd92 }];
    this.port = await navigator.serial.requestPort({ filters });
    await this.port.open({ baudRate: 9600 });
    this.writer = this.port.writable.getWriter();
    this.reader = this.port.readable.getReader();
    this.connected = true;
    this.readLoop();
    this.version = await this.query('V');
    await this.cmd('EM,1,1');
    this.sx = this.sy = 0;
    return this.version;
  }

  async disconnect() {
    try { await this.cmd('EM,0,0'); } catch {}
    this.connected = false;
    try { await this.reader.cancel(); this.reader.releaseLock(); } catch {}
    try { this.writer.releaseLock(); } catch {}
    try { await this.port.close(); } catch {}
  }

  async readLoop() {
    const dec = new TextDecoder();
    try {
      while (this.connected) {
        const { value, done } = await this.reader.read();
        if (done) break;
        this.buf += dec.decode(value);
        const parts = this.buf.split(/[\r\n]+/);
        this.buf = parts.pop();
        for (const line of parts) {
          if (!line.trim()) continue;
          if (this.waiter) { const w = this.waiter; this.waiter = null; w(line.trim()); }
          else this.pending.push(line.trim());
        }
      }
    } catch (e) { this.log('Serial read stopped: ' + e.message); }
  }

  nextLine(timeout = 5000) {
    if (this.pending.length) return Promise.resolve(this.pending.shift());
    return new Promise((res, rej) => {
      const t = setTimeout(() => { this.waiter = null; rej(new Error('Plotter did not answer')); }, timeout);
      this.waiter = (l) => { clearTimeout(t); res(l); };
    });
  }

  async write(s) { await this.writer.write(new TextEncoder().encode(s + '\r')); }

  async query(c, timeout) { await this.write(c); return this.nextLine(timeout); }

  async cmd(c, timeout = 30000) {
    await this.write(c);
    const l = await this.nextLine(timeout);
    if (l.startsWith('!')) throw new Error(`Plotter error on "${c}": ${l}`);
    return l;
  }

  // ---- pen ----
  async configurePen(upPct, downPct) {
    const pos = (p) => Math.round(SERVO_MIN + ((SERVO_MAX - SERVO_MIN) * p) / 100);
    await this.cmd(`SC,4,${pos(upPct)}`);
    await this.cmd(`SC,5,${pos(downPct)}`);
  }
  async penUp(delay = 180) { if (!this.penIsUp) { await this.cmd(`SP,1,${delay}`); this.penIsUp = true; } }
  async penDown(delay = 220) { if (this.penIsUp) { await this.cmd(`SP,0,${delay}`); this.penIsUp = false; } }
  async forcePenUp() { await this.cmd('SP,1,250'); this.penIsUp = true; }
  async forcePenDown() { await this.cmd('SP,0,250'); this.penIsUp = false; }

  async motorsOff() { await this.cmd('EM,0,0'); }
  async motorsOn() { await this.cmd('EM,1,1'); }

  get pos() { return [this.sx / STEPS_PER_MM, this.sy / STEPS_PER_MM]; }

  // One straight move at an average speed (mm/s).
  async segment(x, y, v) {
    const tx = Math.round(x * STEPS_PER_MM), ty = Math.round(y * STEPS_PER_MM);
    const dx = tx - this.sx, dy = ty - this.sy;
    if (!dx && !dy) return;
    const a1 = dx + dy, a2 = dx - dy; // CoreXY-style H-bot mixing
    const dist = Math.hypot(dx, dy) / STEPS_PER_MM;
    let ms = Math.round((dist / Math.max(v, 1)) * 1000);
    ms = Math.max(ms, Math.ceil(Math.max(Math.abs(a1), Math.abs(a2)) / MAX_STEP_RATE), 1);
    await this.cmd(`SM,${ms},${a1},${a2}`);
    this.sx = tx; this.sy = ty;
  }

  async waitIdle() {
    for (let i = 0; i < 6000; i++) {
      let l;
      try { l = await this.query('QM', 2000); } catch { return; }
      if (!l.startsWith('QM')) return; // older firmware: give up politely
      if (/^QM,0,0,0(,0)?$/.test(l)) return;
      await sleep(50);
    }
  }
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Velocity profile along a polyline: accelerate, slow for corners, decelerate.
export function profile(pts, vmax, accel, vmin = 4) {
  const n = pts.length;
  const d = new Array(n).fill(0);
  for (let i = 1; i < n; i++) d[i] = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const lim = new Array(n).fill(vmax);
  lim[0] = lim[n - 1] = vmin;
  for (let i = 1; i < n - 1; i++) {
    const ax = pts[i][0] - pts[i - 1][0], ay = pts[i][1] - pts[i - 1][1];
    const bx = pts[i + 1][0] - pts[i][0], by = pts[i + 1][1] - pts[i][1];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (!la || !lb) continue;
    const cos = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (la * lb)));
    const theta = Math.acos(cos);
    lim[i] = Math.max(vmin, vmax * Math.max(0.12, 1 - theta / (Math.PI * 0.55)));
  }
  const v = lim.slice();
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * accel * d[i]));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * accel * d[i + 1]));
  return v;
}

export function estimateTime(pts, vmax, accel) {
  if (pts.length < 2) return 0;
  const v = profile(pts, vmax, accel);
  let t = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    t += d / ((v[i] + v[i - 1]) / 2);
  }
  return t;
}

// Runs a whole multi-pen job. `job.layers` = [{ name, penName, paths (machine mm), speed, down }]
export class PlotRunner {
  constructor(ebb, settings, hooks) {
    this.ebb = ebb; this.s = settings; this.hooks = hooks;
    this.paused = false; this.stopped = false; this.resume = null;
  }
  pause() { this.paused = true; }
  unpause() { this.paused = false; if (this.resume) { this.resume(); this.resume = null; } }
  stop() { this.stopped = true; this.unpause(); }

  async checkpoint() {
    if (this.stopped) throw new Error('stopped');
    if (this.paused) {
      await this.ebb.penUp();
      await new Promise((r) => (this.resume = r));
      if (this.stopped) throw new Error('stopped');
    }
  }

  async travel(x, y) {
    const e = this.ebb;
    const pts = [e.pos, [x, y]];
    const L = Math.hypot(x - pts[0][0], y - pts[0][1]);
    if (L < 0.01) return;
    const n = Math.max(1, Math.ceil(L / 3));
    const dense = [];
    for (let i = 0; i <= n; i++) dense.push([pts[0][0] + ((x - pts[0][0]) * i) / n, pts[0][1] + ((y - pts[0][1]) * i) / n]);
    const v = profile(dense, this.s.travelSpeed, this.s.travelAccel);
    for (let i = 1; i < dense.length; i++) await e.segment(dense[i][0], dense[i][1], (v[i] + v[i - 1]) / 2);
  }

  async draw(path, speed) {
    const e = this.ebb;
    const v = profile(path, speed, this.s.drawAccel);
    for (let i = 1; i < path.length; i++) await e.segment(path[i][0], path[i][1], (v[i] + v[i - 1]) / 2);
  }

  async run(job) {
    const e = this.ebb, s = this.s;
    let total = 0, done = 0;
    for (const L of job.layers) for (const p of L.paths) total += p.len;
    try {
      for (let li = 0; li < job.layers.length; li++) {
        const L = job.layers[li];
        if (li > 0 || s.askFirstPen) {
          await e.penUp();
          await this.travel(0, 0);
          await e.waitIdle();
          // Motors stay energized so the carriage keeps its home position during the swap.
          await this.hooks.onPenChange(L, li);
          if (this.stopped) throw new Error('stopped');
        }
        await e.configurePen(s.penUp, L.down);
        this.hooks.onLayer?.(L, li);
        for (const p of L.paths) {
          await this.checkpoint();
          await this.travel(p.pts[0][0], p.pts[0][1]);
          await e.penDown();
          await this.draw(p.pts, L.speed);
          await e.penUp();
          done += p.len;
          this.hooks.onProgress?.(done, total);
        }
      }
      await e.penUp();
      await this.travel(0, 0);
      await e.waitIdle();
      this.hooks.onDone?.();
    } catch (err) {
      try { await e.forcePenUp(); await this.travel(0, 0); } catch {}
      if (err.message === 'stopped') this.hooks.onStopped?.();
      else this.hooks.onError?.(err);
    }
  }
}
