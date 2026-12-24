// Moves the Atelier room: where the camera stands, how a new cloth runs over the furniture, day and evening, hands on the picture.
// Everything can be interrupted: a new wish starts from where camera and cloth are at that moment.
import { Suite, SLOTS, T } from "./suite.js";
import { bitmap, texture, packed } from "./packs.js";
const V3 = T.Vector3, { min, max, abs, sin, cos, exp, PI, hypot, atan2, asin, tan, atan } = Math, rad = PI / 180, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** Several numbers on their way to a goal in a given time; keeps its speed when the goal changes. */
class Glide {
  constructor(v) { this.v = v.slice(); this.s = v.map(() => 0); this.t = 1; }
  to(goal, time) { this.a = this.v.slice(); this.b = this.s.slice(); this.c = goal.slice(); this.T = max(time, 1e-3); this.t = 0; return this; }
  jump(v) { this.v = v.slice(); this.s = v.map(() => 0); this.t = 1; }
  step(dt) { if (this.t >= 1) return false; const t = (this.t = min(1, this.t + dt / this.T)), t2 = t * t, t3 = t2 * t, h = t3 * (10 - 15 * t + 6 * t2), g = t - t3 * (6 - 8 * t + 3 * t2), dh = 30 * t2 * (1 - 2 * t + t2), dg = 1 - t2 * (18 - 32 * t + 15 * t2); for (let i = 0; i < this.v.length; i++) { const { a, b, c } = this; this.v[i] = a[i] + (c[i] - a[i]) * h + b[i] * this.T * g; this.s[i] = t < 1 ? ((c[i] - a[i]) * dh) / this.T + b[i] * dg : 0; } return true; }
}

/* Where one stands. wide: the whole room, tall: the same on an upright page; the rest: the point looked at, how much of the room it needs (metres across, metres high), how high one stands. */
export const VIEW = {
  wide: { from: [14.35, 0.15, 2.40], to: [10.15, 4.45, 0.72], across: 63 }, tall: { from: [14.35, 0.15, 2.40], to: [10.15, 4.62, 0.86], across: 54 },
  bed: { look: [11.10, 5.35, 0.62], size: [2.9, 1.7], up: 0.35, from: [13.3, 0.6, 0] }, pillows: { look: [11.10, 6.45, 0.82], size: [2.1, 1.0], up: 0.2, from: [11.9, 0.6, 0] }, curtains: { look: [6.75, 4.70, 1.75], size: [3.4, 3.6], up: 0 },
  table: { look: [7.66, 6.18, 0.52], size: [1.7, 1.35], up: 0.25 }, chair: { look: [8.84, 5.34, 0.48], size: [1.5, 1.2], up: 0.25, from: [11.6, 1.2, 0] }, sofa: { look: [7.78, 3.60, 0.45], size: [3.0, 1.4], up: 0.25, from: [14.0, 1.6, 0] }, cushions: { look: [7.52, 3.60, 0.66], size: [2.3, 0.9], up: 0.2, from: [14.0, 2.6, 0] },
};
const BOX = { lo: [6.95, 0.12, 0.45], hi: [15.25, 6.6, 2.9] };       // the camera never leaves the room

export class Room {
  /** tell(what, ...) reports to the page: picked(slot), hover(slot, x, y), dressed(), missing(), lost(). */
  constructor(canvas, fabrics, packs, tell, { quality = null, calm = false, still = false } = {}) {
    Object.assign(this, { canvas, fabrics, packs, tell, calm, still }); this.st = new Suite(canvas); this.st.onLost = () => tell("lost"); this.cache = new Map(); this.fines = new Map(); this.worn = {}; this.wave = null; this.focus = null; this.W = this.H = 100; this.cam = new Glide([...VIEW.wide.from, ...VIEW.wide.to, 40]);
    this.eve = new Glide([0]); this.hand = { yaw: 0, pitch: 0, zoom: 0, vy: 0, vp: 0 }; this.lean = [0, 0]; this.leanGoal = [0, 0]; this.lit = Object.fromEntries(SLOTS.map((s) => [s, 0])); this.time = 0;
    const c = this.st.chip, old = /HD Graphics|UHD|Mali-[4T]|Adreno \(TM\) [3-5]/i.test(c), built_in = /Intel|Radeon\(TM\) Graphics|Radeon Graphics|Vega/i.test(c) || matchMedia("(pointer:coarse)").matches; this.level = quality ?? (old ? 0 : built_in ? 1 : 2);
  }
  async load(progress) { await this.st.load(progress); this.light = this.st.info.sun; this.listen(); this.ready = true; }
  resize(w, h) { this.W = w; this.H = h; this.st.resize(w, h, this.level); const p = this.pose(); if (this.cam.t >= 1) this.cam.jump(p); else this.cam.c = p; this.force = true; }

  /* ---- where the camera wants to be: the whole room, or one thing, always seen from about the same side ---- */
  pose() {
    const asp = this.W / this.H, w = VIEW.wide, l = VIEW.tall, P = VIEW[this.focus];
    if (!P) { const k = clamp((1.45 - asp) / 0.75), at = (a, b) => a.map((v, i) => mix(v, b[i], k)), across = mix(w.across, l.across, k); return [...at(w.from, l.from), ...at(w.to, l.to), (2 * atan(tan((across * rad) / 2) / asp)) / rad]; }
    const c = new V3(...P.look), d = new V3(...(P.from || w.from)).sub(c); d.z = 0; d.normalize(); const up = 34, h = tan((up * rad) / 2), dist = max(P.size[1] / (2 * h), P.size[0] / (2 * h * asp)), e = c.clone().addScaledVector(d, dist); e.z = c.z + P.up * dist + 0.12; return [...this.inside([e.x, e.y, e.z]), ...P.look, up];
  }
  inside(p) { return p.map((v, i) => clamp(v, BOX.lo[i], BOX.hi[i])); }
  /** Camera and point of view at this moment: the glide, turned by the hands. On an upright page one turns one's head, on a wide one one walks round. */
  view() {
    const v = this.cam.v, h = this.hand, p = new V3(v[0], v[1], v[2]), l = new V3(v[3], v[4], v[5]), d = p.clone().sub(l), r = d.length(), wide = this.focus ? 0 : 1, k = wide * clamp(1.3 - this.W / this.H, 0, 0.75), yaw = h.yaw + this.lean[0] * (wide ? 0.022 : 0.035), pitch = h.pitch + this.lean[1] * (wide ? 0.012 : 0.02), z = exp(h.zoom);
    if (k > 0) { const a = yaw * k * 1.7, c = cos(a), s = sin(a), b = d.clone().negate(); l.set(p.x + b.x * c - b.y * s, p.y + b.x * s + b.y * c, p.z + b.z); d.copy(p).sub(l); }
    const az = atan2(d.y, d.x) + yaw * (1 - k), el = clamp(asin(clamp(d.z / r, -1, 1)) + pitch, 0.02, 1.1), q = new V3(cos(az) * cos(el), sin(az) * cos(el), sin(el)).multiplyScalar(r * z).add(l); return { pos: new V3(...this.inside([q.x, q.y, q.z])), look: l, fov: v[6] };
  }
  /** Go to a thing, or back to the whole room (null). What the hands have turned becomes the start of the way. */
  go(slot, time = 1.5) { const same = this.focus === slot, h = this.hand; if (same && !h.yaw && !h.pitch && !h.zoom) return; const v = this.view(); this.focus = slot; this.cam.v = [...v.pos, ...v.look, v.fov]; Object.assign(h, { yaw: 0, pitch: 0, zoom: 0, vy: 0, vp: 0 }); if (this.calm) this.cam.jump(this.pose()); else this.cam.to(this.pose(), time); this.force = true; this.finer(); }

  /* ---- cloth ---- */
  cloth(f) {
    let c = this.cache.get(f.id); if (c) { this.cache.delete(f.id); this.cache.set(f.id, c); return c; }
    c = packed("f", f.id, this.fabrics.indexOf(f), this.packs.f).then((b) => bitmap(b, [0, 0, 512, 512], [512, 0, 512, 512])).then(([a, b]) => ({ tile: texture(T, a, { repeat: true }), case: texture(T, b) })); c.catch(() => this.cache.delete(f.id)); this.cache.set(f.id, c);
    if (this.cache.size > 40) for (const [k, old] of this.cache) if (!this.used(k)) { this.cache.delete(k); old.then((t) => { t.tile.dispose(); t.case.dispose(); }, () => {}); break; } return c;
  }
  used(id) { return [this.worn, this.wave?.look, this.wish].some((l) => Object.values(l || {}).some((x) => x.id === id)); }
  /** What the shader wants to know of a cloth: pictures, size of the pattern in metres, sheen, relief, the photographed pillowcase, its other side. */
  about(f, t) { const cased = f.t && f.m && (f.k === "set" || f.k === "case"); return { tile: t.tile, case: t.case, size: f.t || [0.5, 0.5], gloss: f.g ?? 0.3, relief: f.y ? 1 : 0.5, cut: [f.b || 0, 0, cased ? (f.m[0] / f.m[1] > 1.14 ? 2 : 1) : 0], back: f.v ? f.v.map(linear) : null }; }
  /** Put cloth on things: look = { bed: fabric, sofa: fabric, … }. It runs out from one of them over the room. */
  async dress(look, { at = null, now = false } = {}) {
    this.wish = look; let pics; try { pics = new Map(await Promise.all([...new Set(Object.values(look))].map(async (f) => [f, await this.cloth(f)]))); } catch (e) { console.warn(e); if (this.wish === look) { this.wish = null; this.tell("missing"); } return false; } if (this.wish !== look) return false;
    if (this.wave) { this.wave.fast = 5; await this.wave.done; if (this.wish !== look) return false; } this.wish = null;
    const slots = Object.keys(look).filter((s) => now || this.worn[s] !== look[s]), info = Object.fromEntries(slots.map((s) => [s, this.about(look[s], pics.get(look[s]))])); if (!slots.length) { this.tell("dressed"); return true; }
    if (now || this.calm) { for (const s of slots) { this.st.wear(s, "A", info[s]); this.st.wear(s, "B", info[s]); this.worn[s] = look[s]; } this.force = true; this.finer(); this.tell("dressed"); return true; }
    const many = slots.length > 1, c = VIEW[at || (many ? "bed" : slots[0])].look; for (const s of slots) { this.st.wear(s, "B", info[s]); this.st.wears[s].uSpread.value.set(c[0], c[1], c[2], 0.0001); }
    let end; const done = new Promise((r) => (end = r)); this.wave = { slots, look, info, t: 0, T: many ? 1.75 : 1.05, far: many ? 8.2 : 3.6, fast: 1, done, end }; this.force = true; return done;
  }
  waving(dt) {
    const w = this.wave; if (!w) return; w.t += (dt * w.fast) / w.T; const k = min(1, w.t), r = w.far * (0.35 * k + 0.65 * k * k); this.force = true; for (const s of w.slots) { const q = this.st.wears[s]; q.uSpread.value.w = max(r, 0.0001); q.uGlint.value.x = 0.9 * max(0, sin(PI * min(1, k * 1.02))) ** 0.6; }
    if (k >= 1) { for (const s of w.slots) { this.st.wear(s, "A", w.info[s]); const q = this.st.wears[s]; q.uSpread.value.w = -1; q.uGlint.value.x = 0; this.worn[s] = w.look[s]; } this.wave = null; w.end(true); this.finer(); this.tell("dressed"); }
  }
  /** Close to a thing its cloth gets a picture four times as fine. */
  async finer() {
    const s = this.focus, f = this.worn[s]; if (!f?.d || this.wave) return; const key = f.id; let c = this.fines.get(key);
    if (!c) { c = packed("d", f.id, this.fabrics.indexOf(f), this.packs.d).then((b) => bitmap(b, [0, 0, 1024, 1024], [1024, 0, 1024, 1024])).then(([a, b]) => ({ tile: texture(T, a, { repeat: true, aniso: 16 }), case: texture(T, b, { aniso: 16 }) })); c.catch(() => this.fines.delete(key)); this.fines.set(key, c); if (this.fines.size > 4) for (const [k, old] of this.fines) if (!this.used(k)) { this.fines.delete(k); old.then((t) => { t.tile.dispose(); t.case.dispose(); }, () => {}); break; } }
    try { const t = await c; if (this.focus === s && this.worn[s] === f && !this.wave) { this.st.wear(s, "A", this.about(f, t)); this.force = true; } } catch { /* the coarser picture stays */ }
  }
  evening(on) { this.eve.to([on ? 1 : 0], this.calm ? 0.01 : 1.8); this.force = true; }

  /* ---- hands ---- */
  listen() {
    const c = this.canvas, P = new Map(), h = this.hand, at = (e) => { const b = c.getBoundingClientRect(); return [(e.clientX - b.x) / b.width, (e.clientY - b.y) / b.height]; }; let moved = 0, start = 0, gap = 0, seen = 0;
    const drag = (dx, dy) => { const k = (this.focus ? 0.0052 : 0.0021) * (this.W < 820 ? 1.9 : 1); h.vy = dx * k * 60; h.vp = dy * k * 40; h.yaw -= dx * k; h.pitch += dy * k * 0.6; this.hold(); };
    c.addEventListener("pointerdown", (e) => { if (e.button) return; try { c.setPointerCapture(e.pointerId); } catch { /* a made-up pointer */ } P.set(e.pointerId, [e.clientX, e.clientY]); h.vy = h.vp = 0; if (P.size === 1) { moved = 0; start = performance.now(); } else { const [a, b] = [...P.values()]; gap = hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } });
    c.addEventListener("pointermove", (e) => {
      const p = P.get(e.pointerId); if (!p) { if (e.pointerType !== "mouse") return; const [x, y] = at(e); this.leanGoal = [x * 2 - 1, y * 2 - 1]; const n = performance.now(); if (n - seen > 90 && !this.wave && this.cam.t >= 1) { seen = n; this.st.at(x, y, true).then((s) => { if (seen === n) this.above(s, e); }); } return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += abs(dx) + abs(dy); if (moved > 6) c.classList.add("held");
      if (P.size === 1) { if (moved > 6) drag(dx, dy); } else { const [a, b] = [...P.values()], g = hypot(a[0] - b[0], a[1] - b[1]); if (gap) { h.zoom -= Math.log(g / gap); this.hold(); } gap = g; drag(dx / 2, dy / 2); } this.force = true;
    });
    const up = (e) => { if (!P.delete(e.pointerId)) return; gap = 0; if (!P.size) c.classList.remove("held"); if (!P.size && moved < 7 && performance.now() - start < 600 && e.type === "pointerup") { const s = this.st.at(...at(e)); this.above(null); this.tell("picked", s); } };
    c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up); c.addEventListener("pointerleave", () => { this.leanGoal = [0, 0]; seen = performance.now(); this.above(null); });
    c.addEventListener("wheel", (e) => { e.preventDefault(); h.zoom += clamp(e.deltaY, -90, 90) * 0.0011; this.hold(); this.force = true; }, { passive: false });
  }
  above(slot, e) { if (slot !== this.over) { this.over = slot; this.force = true; this.canvas.classList.toggle("over", !!slot); } this.tell("hover", slot, e?.clientX, e?.clientY); }
  hold() { const h = this.hand, wide = !this.focus, a = this.W / this.H, Y = wide ? (a < 1.2 ? 0.62 : 0.34) : 0.75; h.yaw = clamp(h.yaw, -Y, Y); h.pitch = clamp(h.pitch, wide ? -0.09 : -0.25, wide ? 0.22 : 0.5); h.zoom = clamp(h.zoom, wide ? -0.95 : -0.85, wide ? 0.12 : 0.5); }
  turn(a, b) { const h = this.hand; h.vy = -a; h.vp = b; this.force = true; }

  /* ---- time ---- */
  tick(dt) {
    if (!this.ready) return false; this.time += dt; const h = this.hand; let moved = this.force || false; this.force = false; if (this.cam.step(dt)) moved = true; if (this.eve.step(dt)) moved = true; this.waving(dt); if (this.wave) moved = true;
    if (abs(h.vy) + abs(h.vp) > 0.002) { h.yaw -= h.vy * dt * 0.55; h.pitch += h.vp * dt * 0.25; const f = exp(-dt * 5.5); h.vy *= f; h.vp *= f; this.hold(); moved = true; }
    for (let i = 0; i < 2; i++) { const d = this.leanGoal[i] - this.lean[i]; if (abs(d) > 0.002 && !this.calm) { this.lean[i] += d * (1 - exp(-dt * 3.2)); moved = true; } }
    for (const s of SLOTS) { const goal = this.over === s && !this.wave ? 1 : 0, d = goal - this.lit[s]; if (d) { this.lit[s] = abs(d) > 0.004 ? this.lit[s] + d * (1 - exp(-dt * 9)) : goal; this.st.wears[s].uLit.value = this.lit[s]; moved = true; } }
    const e = this.eve.v[0], v = this.view(), L = this.light; return this.st.draw({ ...v, moved, time: this.time, day: 1.4 * (1 - e), eve: e / 1.75, sun: { az: L.az, el: L.el, k: 1, color: L.color.map((c) => (c * L.power * (1 - e)) / 11) }, gloss: 1, exposure: 1, glow: mix(0.03, 0.07, e), aperture: 0, page: 1 });
  }
}
export { SLOTS };
