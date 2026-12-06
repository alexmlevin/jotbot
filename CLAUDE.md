# JotBot — notes for Claude

JotBot is Alex's browser app for driving his **AxiDraw** pen plotter. It makes layered, multi-pen
generative illustrations, patterns and single-stroke lettering, then plots them layer by layer
and pauses for a pen swap between layers. The AxiDraw is plugged into Alex's Mac by USB.

## Architecture (plain ES modules, no build step)
- Runs in **Chrome** and talks to the AxiDraw's EiBotBoard directly over **WebSerial**
  (`navigator.serial`, USB VID 0x04D8 / PID 0xFD92). No Python and no server.
- Serve locally with `python3 -m http.server 8080` → http://localhost:8080 (localhost counts as a
  secure context, which WebSerial requires). Later it can be deployed on GitHub Pages (HTTPS).
- All geometry is in **millimeters**. A path is an array of `[x, y]`.

## Built so far (`js/`)
- `rng.js`: seeded RNG plus 2D gradient noise/fbm, so every piece re-rolls from a seed.
- `geometry.js`: densify, masks (circle/ring/rect/diamond, invert), clipping, RDP simplify,
  greedy nearest-neighbor path ordering with reversal and joining (grid-accelerated), bounds.
- `generators.js`: flow field, ridges (with hidden-line removal), hatching/cross-hatch, Truchet,
  spirograph, Lissajous, moiré rings, twisted polygons, stipple, frame, text. Each has `params`
  metadata (range/select/check/text) so the UI can auto-build controls.
- `text.js` + `fonts-data.js`: Hershey single-stroke fonts (from hersheytext, MIT) with wrapping and alignment.
- `pens.js`: pen kinds (speed/pressure/texture defaults), **Alex's real pen rack**, paper colors,
  paper sizes, and AxiDraw model travel limits.
- `render.js`: canvas preview that simulates paper color and each tool's look (multiply blending,
  pencil texture).
- `ebb.js`: EBB driver (`SM` moves with H-bot mixing a1=dx+dy, a2=dx−dy, 80 steps/mm, `SC`/`SP` pen
  servo, `QM` idle polling), a velocity profile with acceleration and corner slowdown, time estimates,
  and `PlotRunner` (multi-layer job, pause/resume/stop, homes between layers for the pen swap).

## Still to build (v1)
1. `index.html` + `css/app.css` + `js/main.js`:
   - Top bar: project name, paper size/orientation/color, margin, New/Save/Open (JSON), Export SVG
     (Inkscape layers, mm units), Plot.
   - Left: layers list (pen color swatch, eye toggle, reorder, duplicate, delete, "+ Add layer" by generator).
   - Center: live canvas preview (`renderPreview`), redrawn on change.
   - Right: inspector for the selected layer: name, pen, generator, auto-built params, seed + 🎲 re-roll,
     mask shape/size/invert.
   - Pen rack modal: edit/add/duplicate pens (name, kind, color, width).
   - Plot panel: Connect, firmware version, model select, pen-up %, per-layer pen-down % and speed
     (defaults from pen kind), pen up/down test buttons, motors off, choose layers, estimated time,
     Start / Pause / Stop, progress, and a pen-change dialog ("Load: Pilot Gold Marker").
   - Autosave to localStorage.
2. Page → machine transform: if the page doesn't fit the model's X/Y travel but fits rotated, rotate
   (mx = y, my = W − x) and tell Alex to lay the page sideways with its top edge on the left (home) side.
   Refuse to plot anything outside the travel limits.
3. Optimize path order per layer before plotting (`optimize`), then `simplify`.

## Hardware notes
- Park the carriage at home (top-left) before connecting. There are no limit switches.
- Servo range assumes the standard pen-lift servo (9855–27831). Newer AxiDraws with the brushless
  pen-lift may need different values, so make this a setting if pen-up/down tests misbehave.
- Thick barrels (Pilot Gold, Chartpak AD, Prismacolor dual, Ohuhu) may not fit the stock pen clip.
  Plan a 3D-printed adapter.
- Alcohol markers (Ohuhu, Chartpak, Prismacolor) bleed on thin paper. Paint markers (Pilot Gold) need priming.

## Conventions
- American English in all UI copy.
- Commit messages end with the session's Co-Authored-By line.
