// Where the camera stands and what is there: the house, its floors, the rooms on them, one piece in the studio, and every way from one to the other.
// Nothing here knows words or prices; app.js tells it what to show and hears back where things are on the screen.
// Every way starts from what is on the screen at that moment (place, speed, light, what is still to be seen) and follows one point across it, so it can be broken off anywhere:
// the next way simply starts from there. Whoever waits for files asks afterwards whether his wish is still the latest one.
import { House, T, unpack } from "./engine.js";
const V3 = T.Vector3, { PI, sin, cos, tan, min, max, abs, hypot, exp, log, sqrt } = Math, rad = PI / 180;
export const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const ramp = (x) => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, glide = (t) => ramp(clamp(t) ** 0.82), near_ = (x, y) => { let d = (y - x) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return x + d; }; // glide: sets off briskly, arrives slowly
const GROUPS = ["H-BASE", "H-F3", "H-F4", "H-TOP"], FLOOR = { 3: 10.77, 4: 15.17 }, RISE = 5.2, TALL = 49; // height of the two floors above the ivory, how far a floor is lifted out, height of the house
const DAY = { page: 1, key: 1, lift: 1 }, DUSK = { page: 0.034, key: 0.62, lift: 0.46 }, LAMP = { page: 0.022, key: 0.36, lift: 0.42 }; // the studio by day, in the evening, and for a burning lamp
const plain = (id) => id.split(/[~^]/)[0], own = (id) => id.replace("^", ""); // a second chair of the same kind is "F3-021~2"; "F3-021~2^" is its lighter self for a look into a room

/** From where one looks at each kind of thing (turn, pitch in degrees), and the part of it that hands over to the next piece: middle and half size as shares of the whole, and its shape (2 an oval, more: squarer). */
export const KINDS = {
  chandelier: [-22, -10, [0.5, 0.45, 0.5, 0.5, 2]], ceiling: [-20, -13, [0.5, 0.5, 0.5, 0.5, 2]], candelabra: [-24, 6, [0.5, 0.6, 0.5, 0.4, 2]], candle: [-24, 8, [0.5, 0.5, 0.5, 0.5, 2.4]], lamp: [-24, 5, [0.5, 0.78, 0.5, 0.22, 3]], floorlamp: [-28, 5, [0.5, 0.86, 0.5, 0.14, 3]], sconce: [20, 3, [0.5, 0.5, 0.5, 0.5, 2]], picturelight: [24, 3, [0.5, 0.5, 0.5, 0.5, 3]],
  sofa: [-26, 8, [0.5, 0.5, 0.5, 0.5, 4]], armchair: [-32, 8, [0.5, 0.66, 0.42, 0.34, 2.2]], chair: [-34, 7, [0.5, 0.74, 0.44, 0.28, 2.4]], chaise: [-30, 10, [0.5, 0.5, 0.5, 0.5, 3]], pouf: [-28, 13, [0.5, 0.5, 0.5, 0.5, 2.6]],
  table: [-30, 11, [0.5, 0.9, 0.5, 0.16, 2.2]], side: [-32, 11, [0.5, 0.9, 0.5, 0.18, 2]], desk: [-30, 10, [0.5, 0.9, 0.5, 0.14, 4]], console: [-24, 7, [0.5, 0.9, 0.5, 0.14, 4]], cabinet: [-28, 6, [0.5, 0.5, 0.5, 0.5, 6]], wardrobe: [-28, 4, [0.5, 0.5, 0.5, 0.5, 6]], bookcase: [-22, 4, [0.5, 0.5, 0.5, 0.5, 6]], bed: [-32, 11, [0.5, 0.5, 0.5, 0.5, 4]], nightstand: [-30, 9, [0.5, 0.5, 0.5, 0.5, 5]],
  mirror: [16, 2, [0.5, 0.5, 0.46, 0.46, 2]], clock: [14, 2, [0.5, 0.5, 0.5, 0.5, 2]], art: [12, 1, [0.5, 0.5, 0.5, 0.5, 7]], niche: [22, 3, [0.5, 0.5, 0.5, 0.5, 5]], panel: [18, 4, [0.5, 0.5, 0.5, 0.5, 6]], vase: [-20, 6, [0.5, 0.5, 0.5, 0.5, 2]], object: [-28, 11, [0.5, 0.5, 0.5, 0.5, 2.6]], column: [-24, 4, [0.5, 0.5, 0.5, 0.5, 3]], basin: [-28, 12, [0.5, 0.8, 0.5, 0.2, 2]],
};

export class Stage {
  constructor(canvas, stock, base = "./") {
    this.stock = stock; this.canvas = canvas; this.base = base; this.e = new House(canvas, { shared: `${base}../residence/w/`, base }); this.e.free = true;
    this.cam = { c: [0, 0, 17], a: -16 * rad, e: 4 * rad, d: 120, fov: 24, shift: [0, 0] }; this.was = null; this.hand = { a: 0, e: 0 }; this.wish = 0;
    this.env = { ...DAY, arch: 0, ink: 0, rim: 0.45, big: 1, ground: 0, focus: 0, shape: [1, 1, 1], main: null, sun: -52 * rad, shade: 1, isle: [0, 0, 0, 99], isleK: 0, iris: [0.5, 0.5, 1, 1], irisK: [2, 5, 0], lens: 0 };
    this.on = new Map(); this.time = 0; this.speed = [0, 0]; this.zoom = 1; this.used = []; this.dusk = 0; this.places = {}; this.rooms = {}; this.trays = {}; this.fades = new Map(); this.glowK = {}; this.last = 0; this.moved = true; this.calm = false; this.left = null;
  }
  async open(progress = () => {}) {
    const { e } = this; await e.open(); let n = 0; const step_ = () => progress(++n / 5); step_();
    await Promise.all(GROUPS.map(async (g) => { e.piece(g, await unpack(`${this.base}p/${g}.bin`)); await e.dress(g, g === "H-BASE" ? `${this.base}p/H-BASE.webp` : null); step_(); }));
    for (const g of GROUPS) this.on.set(g, { hold: 1, lit: 1, bulb: 0 }); this.env.main = "H-BASE"; this.env.big = 20; this.env.shape = [21, 44, 26]; this.env.arch = 0.8;
    this.where = "house"; Object.assign(this.cam, this.houseCam()); return this; // the very view of the still picture (p/first.webp), so nothing jumps when the live house takes its place
  }
  /** The first seconds: the house turns its street side to the visitor and comes to rest. */
  arrive() { if (this.calm || this.where !== "house" || this.run) return Promise.resolve(); return this.play(3.6, this.way(this.houseCam(), () => [0, 0, 20], (t) => ramp(clamp(t) ** 0.7))); }

  /* ---- cameras: a point looked at, a turn, a pitch, a distance; shift moves the picture sideways without turning the camera ---- */
  dir(a, e) { const h = PI / 2 - a; return new V3(cos(e) * cos(h), cos(e) * sin(h), -sin(e)); }
  axes(a, e) { const h = PI / 2 - a, dir = this.dir(a, e), right = new V3(sin(h), -cos(h), 0); return { dir, right, up: right.clone().cross(dir) }; }
  /** The distance at which a box (eight corners in the world) just fills the free part of the window. */
  fit(corners, c, a, e, fov, safe, fill = 0.86) {
    const asp = this.e.CW / this.e.CH, th = tan((fov * rad) / 2), ta = th * asp, { dir, right, up } = this.axes(a, e), w = safe[2] - safe[0], g = safe[3] - safe[1]; let far = 0.2;
    for (const p of corners) { const q = p.clone().sub(c), d = q.dot(dir); far = max(far, abs(q.dot(right)) / (ta * fill * w) - d, abs(q.dot(up)) / (th * fill * g) - d); } return far;
  }
  corners(lo, hi, m) { const o = []; for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) { const p = new V3(x, y, z); o.push(m ? p.applyMatrix4(m) : p); } return o; }
  shift(safe) { return [safe[0] + safe[2] - 1, 1 - safe[1] - safe[3]]; }
  height(n) { return FLOOR[n] + RISE; }
  get tall() { return this.e.CH > this.e.CW * 1.05; }
  /** The free part of the window, in shares of it: where nothing is written. */
  safe(kind) {
    const f = this.free || { house: this.tall ? [0.03, 0.235, 0.97, 0.76] : [0.41, 0.1, 0.985, 0.925], top: 0.08, foot: 0.76, sheet: 0.57, room: 0.72 };
    return this.tall ? { room: [0, f.top + 0.03, 1, f.room], house: f.house, street: [0, f.top + 0.08, 1, f.foot], floor: [0.17, f.top + 0.015, 0.83, f.foot], piece: [0.05, f.top + 0.05, 0.95, f.sheet - 0.01], near: [0, f.top, 1, f.sheet + 0.01] }[kind] : { room: [0.27, 0.05, 1, 0.97], house: f.house, street: [0.33, 0.13, 1, 0.97], floor: [0.17, 0.155, 0.985, 0.875], piece: [0.48, 0.1, 0.96, f.cards || 0.93], near: [0.42, 0.05, 1, 1] }[kind];
  }
  /** The whole house. Its distance suits every side of it: the paving round it stays above the buttons however one turns it. */
  houseCam(a = (this.tall ? -19 : -17) * rad, e = 18 * rad) {
    const c = new V3(1.2, -0.8, 21.6), safe = this.safe("house"), fov = 23, box = this.corners([-21, -13, 0], [25, 10.2, TALL]), foot = this.corners([-23.4, -14.1, 0], [27.4, 11.3, 0.3]); let d = 0; for (let q = -180; q < 180; q += 15) d = max(d, this.fit(foot, c, q * rad, e, fov, safe, this.tall ? 1.0 : 1.02)); d = max(d, this.fit(box, c, a, e, fov, safe, 0.98));
    // Leave a strip of pavement and the garden visible around the front doors.
    return { c: c.toArray(), a, e, d: d * 1.17, fov, shift: this.shift(safe) };
  }
  /** The arcade on the street: the doors to the other rooms. */
  streetCam(a = (this.tall ? -5 : -10) * rad, e = 2.6 * rad) { const c = new V3(0, -8.4, this.tall ? 7.2 : 7.6), safe = this.safe("street"), fov = 24; return { c: c.toArray(), a, e, d: this.fit(this.corners([this.tall ? -17.4 : -15.2, -9, 0.4], [this.tall ? 17.4 : 15.2, -8, 15.2]), c, a, e, fov, safe, 0.98), fov, shift: this.shift(safe) }; }
  /** The whole floor; on a phone it lies along the screen, five rooms on either side. */
  floorCam(n, a = (this.tall ? -90 : -11) * rad, e = (this.tall ? 60 : 52) * rad) {
    const z = FLOOR[n] + RISE, c = new V3(-2, 0, z + 0.4), safe = this.safe("floor"), fov = this.tall ? 32 : 26;
    return { c: c.toArray(), a, e, d: this.fit(this.corners([-18.3, -7.8, z], [14.3, 7.8, z + 2.6]), c, a, e, fov, safe, 0.99), fov, shift: this.shift(safe) };
  }
  /** One room, low and from the side, as one sees a stage from the stalls. */
  roomCam(n, k, a = null, e = (this.tall ? 17 : 9.5) * rad) {
    const r = this.rooms[n][k - 1], s = r.turn ? 1 : -1, z = FLOOR[n] + RISE, c = new V3(r.mid[0], s * 2.5, z + (this.tall ? 1.05 : 1.3)), safe = this.safe("room"), fov = this.tall ? 40 : 34, w = r.wide / 2 - 0.12, y = [s * 0.13, s * (this.tall ? 4.6 : 3.9)].sort((p, q) => p - q);
    a ??= (r.turn ? PI : 0) - (this.tall ? 13 : 16) * rad; return { c: c.toArray(), a, e, d: this.fit(this.corners([r.mid[0] - w, y[0], z], [r.mid[0] + w, y[1], z + 3.25]), c, a, e, fov, safe, this.tall ? 1.12 : 1.02), fov, shift: this.shift(safe) };
  }
  look(id, o = {}) {
    const p = this.e.pieces.get(id), k = this.kind(id), hang = p.stands === "wall", s = p.scale || 1, a = (o.turn ?? k[0]) * rad - p.turn, e = (o.pitch ?? k[1]) * rad, fov = o.fov ?? 24, safe = o.safe || this.safe("piece"), m = p.group.matrixWorld;
    const c = o.at ? new V3(...o.at).applyMatrix4(m) : new V3(...p.lo.map((v, i) => (v + p.hi[i]) / 2)).applyMatrix4(m); return { c: c.toArray(), a, e, d: o.dist ? o.dist * s : this.fit(this.corners(p.lo, p.hi, m), c, a, e, fov, safe, 0.84), fov, shift: this.shift(safe), hang };
  }
  kind(id) { return KINDS[this.stock[plain(id)]?.k] || KINDS.object; }
  /** The version of a piece that stands on the stage: the full one, or its lighter self until that has come. */
  me(id = this.id) { return !id ? null : this.on.has(id) ? id : this.on.has(own(id) + "^") ? own(id) + "^" : this.e.pieces.has(id) ? id : this.e.pieces.has(own(id) + "^") ? own(id) + "^" : id; }
  light_(id) { return this.stock[plain(id)]?.g === "light"; }
  studio(id) { return this.light_(id) ? LAMP : (this.duskTo ?? this.dusk) > 0.5 ? DUSK : DAY; }
  shape(id) { const p = this.e.pieces.get(id), k = p.scale || 1, s = p.hi.map((v, i) => (v - p.lo[i]) * k), r = hypot(s[0], s[1]) / 2; return [min(max(r * 0.86, 0.1), 1.5), max(s[2] * 1.16, r * 0.9), max(r * 1.6, 0.35)]; }

  /* ---- things on the stage ---- */
  /** Bring a piece from its file. What nobody waits for any more is no longer fetched. */
  async bring(id, idle = false) {
    const { e } = this; this.used = [id, ...this.used.filter((x) => x !== id)];
    if (!e.pieces.has(id)) { this.coming ??= new Map(); let c = this.coming.get(id); if (!c || c.stop.signal.aborted) { const stop = new AbortController(), own_ = { stop, idle }; own_.p = this.fetch_(id, stop.signal).finally(() => { if (this.coming.get(id) === own_) this.coming.delete(id); }); this.coming.set(id, (c = own_)); } c.idle &&= idle; await c.p; }
    for (const old of this.used.filter((x) => x.endsWith("^") === id.endsWith("^")).slice(id.endsWith("^") ? 48 : 8)) if (!this.on.has(old) && old !== id && old !== this.id) { e.drop(old); this.used = this.used.filter((x) => x !== old); }
    return e.pieces.get(id);
  }
  forget(...keep) { for (const [id, c] of this.coming || []) if (!keep.includes(id) && !keep.includes(plain(id))) c.stop.abort(); }
  async fetch_(id, signal) {
    const { e } = this, file = plain(id), small = id.endsWith("^"), b = await unpack(`${this.base}${small ? "m" : "p"}/${file}.bin`, signal); if (e.pieces.has(id)) return; const p = e.piece(id, b), at = this.places[own(id)];
    if (at) { p.homeAt = new V3(at.at[0], at.at[1], at.at[2] + FLOOR[at.f] + RISE); p.homeTurn = at.turn * rad; p.ground = p.homeAt.z - (p.stands === "wall" ? 1.6 : p.stands === "ceiling" ? 2.6 : 0); e.place(id, p.homeAt, p.homeTurn); }
    p.homeTurn ??= 0; p.still = false; await e.dress(id, /floor|table/.test(p.stands) ? `${this.base}p/${file}.webp` : null); await e.gl.compileAsync(p.group, e.cam, e.scene).catch(() => {});
  }
  /** Walls and furniture of a floor, light enough to be seen at once. */
  trayIds(n) { return [`R${n}`, ...(this.rooms[n] || []).map((r) => `R${n}-${r.n}`)]; }
  tray(n) {
    return (this.trays[n] ??= (async () => { const { e } = this;
      await Promise.all(this.trayIds(n).map(async (id) => { const p = e.piece(id, await unpack(`${this.base}r/${id}.bin`)); p.still = true; e.place(id, new V3(0, 0, FLOOR[n])); await e.dress(id); await e.gl.compileAsync(p.group, e.cam, e.scene).catch(() => {}); }));
    })().catch((x) => { delete this.trays[n]; throw x; }));
  }
  set(id, o) { const x = this.on.get(id) || { hold: 0, lit: 1, bulb: 0 }; Object.assign(x, o); this.on.set(id, x); return x; }
  now() { return Object.fromEntries([...this.on].map(([id, x]) => [id, x.hold])); }
  tidy() { for (const [id, x] of [...this.on]) if (x.hold <= 0.001) { this.on.delete(id); const p = this.e.pieces.get(id); if (p && (p.scale || 1) !== 1) this.e.place(id, p.homeAt, p.homeTurn, 1); } }
  /** In which order a body comes and goes: from below upwards (up), or grain by grain. */
  order(id, up, z0 = 0, z1 = 1, soft = 0.1) { const U = this.e.pieces.get(id)?.U; if (!U) return; if (!up) { U.uOrderK.value.set(0.02, 0); return; } U.uOrderK.value.set(soft, 1); if (up > 0) U.uOrder.value.set(0, 0, -1 / (z1 - z0), z1 / (z1 - z0)); else U.uOrder.value.set(0, 0, 1 / (z1 - z0), -z0 / (z1 - z0)); }

  /** The parts of the house are gone from their lower edge upwards, and always in the same order, so that a way may be broken off at any moment. */
  shell(g) { const [a, b, s] = { "H-BASE": [0, 10.6, 0.3], "H-F3": [9.6, 15.6, 0.3], "H-F4": [14.2, 20.2, 0.16], "H-TOP": [18.6, TALL + 6, 0.12] }[g]; this.order(g, 1, a, b, s); }

  /* ---- time ---- */
  /** f(0..1) draws the way. In a page without motion everything is simply there. */
  play(dur, f, done, more) { this.cut(); this.speed = [0, 0]; const r = { t: 0, dur, f, way: 1, ...more }; r.over = new Promise((ok) => { r.ok = (all) => { if (all) (r.way < 0 ? r.undone : done)?.(); ok(all); }; this.run = r; this.hand = { a: 0, e: 0 }; if (this.calm) { this.run = null; f(1); r.ok(true); } else f(0); this.moved = true; }); return r.over; }
  /** Whatever was on its way stays where it is; the next way starts from there. */
  cut() { const r = this.run; this.run = null; r?.ok(false); }
  /** To its end at once; only for tests. */
  halt() { const r = this.run; if (!r) return; this.run = null; r.f(r.way < 0 ? 0 : 1); r.ok(true); this.moved = true; }
  /** One piece is just taking the place of another: two outlines at a time are enough, so this change is brought to its end in a moment before the next way begins. */
  async hurry(any) { const r = this.run; if (!r || !(any || r.pair)) return; const left = (r.way < 0 ? r.t : 1 - r.t) * r.dur; if (left > 0.2) r.quick = left / 0.2; await r.over; }
  /** What a camera shows of a point: its place on the screen, its size, from which side. */
  seen(c, p) {
    const asp = this.e.CW / this.e.CH, th = tan((c.fov * rad) / 2), { dir, right, up } = this.axes(c.a, c.e), q = new V3(...p).sub(new V3(...c.c)).addScaledVector(dir, c.d), z = max(0.05, q.dot(dir));
    return { x: q.dot(right) / (z * th * asp) + c.shift[0], y: q.dot(up) / (z * th) + c.shift[1], l: log(z * th), a: c.a, e: c.e, f: c.fov, sx: c.shift[0], sy: c.shift[1] };
  }
  /** The camera that shows a point at this place, this large, from this side. */
  aim(q, p) {
    const asp = this.e.CW / this.e.CH, th = tan((q.f * rad) / 2), z = exp(q.l) / th, { right, up } = this.axes(q.a, q.e);
    return { c: new V3(...p).addScaledVector(right, -(q.x - q.sx) * z * th * asp).addScaledVector(up, -(q.y - q.sy) * z * th).toArray(), a: q.a, e: q.e, d: z, fov: q.f, shift: [q.sx, q.sy] };
  }
  /** From what is on the screen now to another view: the point on(t) crosses the screen in one line and grows or shrinks evenly; the speed of a way that was broken off runs out softly.
      turnLate: hold the side from which one looks until then, and only afterwards walk round. */
  way(to, on, law = glide, { hump = 0, turnLate = 0 } = {}) {
    const now = { ...this.cam, d: this.cam.d * this.zoom }; this.zoom = 1; const A = this.seen(now, on(0)), B = this.seen(to, on(1)), keys = Object.keys(A), v = {}, w = this.was, dt = w ? (this.last - w.t) / 1000 : 0; B.a = near_(A.a, B.a);
    if (w && dt > 0.004 && dt < 0.12) { const W = this.seen(w.cam, on(0)); W.a = near_(A.a, W.a); for (const k of keys) v[k] = clamp((A[k] - W[k]) / dt, -9, 9); } this.cam = now;
    return (t, dur = this.run?.dur || 1) => {
      const q = law(t), s = clamp((t * dur) / min(0.65, dur)), h = s * (1 - s) ** 2 * min(0.65, dur), o = {}; for (const k of keys) o[k] = mix(A[k], B[k], turnLate && (k === "a" || k === "e") ? law(clamp((t - turnLate) / (1 - turnLate))) : q) + (v[k] || 0) * h;
      o.l += hump * sin(PI * clamp(t)) ** 2; o.a += this.hand.a; o.e = clamp(o.e + this.hand.e, -40 * rad, 80 * rad); this.cam = this.aim(o, on(t));
    };
  }
  frame(now) {
    const dt = min(0.05, (now - (this.last || now)) / 1000); this.was = { cam: structuredClone(this.cam), t: this.last || now }; this.was.cam.d *= this.zoom; this.last = now; if (this.e.lost || !this.where) return;
    for (const [id, f] of this.fades) { f.t = min(1, f.t + dt / 0.3); f.go(f.t); this.moved = true; if (f.t >= 1) this.fades.delete(id); }
    for (const [g, n] of [["H-BASE", "1"], ["H-F3", "3"], ["H-F4", "4"]]) { const k = this.glowK[g] || 0, to = this.where === "house" && String(this.glowTo) === n ? 1 : 0; if (k !== to) { this.glowK[g] = clamp(k + (to > k ? dt / 0.16 : -dt / 0.4)); this.moved = true; } }
    if (this.run) { const r = this.run; r.t = clamp(r.t + (r.way * (r.quick || 1) * dt) / r.dur); r.f(r.t); this.moved = true; if ((r.way > 0 ? r.t >= 1 : r.t <= 0) && this.run === r) { this.run = null; r.ok(true); } }
    else {
      const s = this.speed; if (!this.held && (abs(s[0]) > 2e-4 || abs(s[1]) > 2e-4)) { this.turn(s[0] * dt * 60, s[1] * dt * 60); const k = 0.93 ** (dt * 60); s[0] *= k; s[1] *= k; }
    }
    if (this.dusk !== this.duskTo && this.duskTo != null) { this.dusk = this.calm ? this.duskTo : this.dusk + clamp(this.duskTo - this.dusk, -dt / 2.2, dt / 2.2); if (this.where === "piece" && !this.run && this.id && !this.light_(this.id)) { const q = this.dusk; for (const k of ["page", "key", "lift"]) this.env[k] = exp(mix(log(DAY[k]), log(DUSK[k]), q)); } this.moved = true; }
    this.district?.update(dt);
    this.draw(now / 1000);
  }
  /** The hand turns what one sees, also while something is on its way. */
  turn(da, de) {
    this.moved = true; if (this.run) { this.hand.a += da; this.hand.e += de; return; }
    const c = this.cam, p = this.where === "piece" && this.e.pieces.get(this.me()), wall = p?.stands === "wall", up = p?.stands === "ceiling", [lo, hi] = this.where === "floor" ? [16, 72] : this.where === "room" ? [2, 48] : this.where === "house" ? (this.district?.active() ? [10, 75] : [1, 38]) : up ? [-38, 25] : wall ? [-14, 22] : [1, 52]; c.a += da;
    const bound = (base, w) => { let q = (c.a - base) % (2 * PI); if (q > PI) q -= 2 * PI; if (q < -PI) q += 2 * PI; c.a = base + clamp(q, -w * rad, w * rad); };
    if (wall) bound(-p.turn, 58); if (this.where === "room") bound(this.rooms[this.open_][this.room_ - 1].turn ? PI : 0, 62); if (this.where === "house" && this.street) bound(0, 56);
    c.e = clamp(c.e + de, lo * rad, hi * rad);
  }
  near(k) {
    if (this.district?.active()) return this.district.change(k);
    this.zoom = clamp(this.zoom * k, this.where === "piece" ? 0.28 : 0.42, 1.18); this.moved = true; }

  draw(time) {
    const { e, cam: c, env: v } = this, dir = this.dir(c.a, c.e), d = c.d * this.zoom, look = new V3(...c.c), pos = look.clone().addScaledVector(dir, -d), hold = {}, lit = {}, bulbs = {}, cast = [], warm = {}, p = v.main && e.pieces.get(v.main), hang = p?.stands === "wall";
    const room = v.big > 1, eve = room ? this.dusk : 0, crowd = this.where === "room" && !this.run;
    for (const [id, x] of this.on) { hold[id] = x.hold; lit[id] = x.lit; bulbs[id] = max(x.bulb, eve * (x.eve ?? 1), this.glowK[id] || 0); if (id[0] === "F" && eve) warm[id] = eve * 0.62; if (x.hold > 0.35 && x.shade !== false && !(crowd && id[0] === "R" && id !== `R${this.open_}-${this.room_}`)) cast.push(id); }
    if (pos.z < v.ground + 0.05 * v.big) pos.z = v.ground + 0.05 * v.big;
    // round the house the light stands still and only walks over when one looks from the other side; round a piece it goes along with whoever walks round it
    let walks = false; { const base = this.where === "room" && this.rooms[this.open_]?.[this.room_ - 1]?.turn ? PI : abs(cos(c.a)) > 0.45 ? (cos(c.a) > 0 ? 0 : PI) : (this.sunBase ?? 0); this.sunBase = base; const want = near_(v.sun, room ? base - (this.where === "house" ? 52 : 34) * rad : c.a - 8 * rad), gap = want - v.sun, k = room ? 0.1 : this.run ? 0.09 : 0.3; if (abs(gap) > 1e-3) { v.sun = abs(gap) < 0.012 || this.calm ? want : v.sun + gap * k; this.moved = walks = true; } }
    const cool = room ? eve : clamp(-log(v.page) / 3.4), U = e.U; U.uIsle.value.set(...v.isle); U.uIsleK.value = v.isleK; U.uIris.value.set(...v.iris); U.uIrisK.value.set(...v.irisK);
    const view = { pos, look, fov: c.fov, shift: c.shift, moved: this.moved, time, day: 1, eve: 0, sun: { k: 0 }, ivory: 1, page: v.page * exp(mix(0, log(0.026), eve)), ink: v.ink, dim: 1, gone: true, waves: [], rim: v.rim,
      shown: (id) => (hold[id] || 0) > 0.001, lit, hold, bulbs, come: {}, warm, glowing: this.glow || {}, open: 1, main: v.main, shades: v.shade, cast, ground: v.ground, big: v.big, near: max(0.03, d * 0.02), far: d * 4 + 60, lens: v.lens * d, focus: d, aperture: 0, gloss: v.irisK[2] || v.isleK ? 0 : 0.55, frame: null,
      stage: { heading: hang ? PI / 2 + p.turn : PI / 2 - v.sun, arch: hang || p?.stands === "ceiling" ? 0 : v.arch, shape: v.shape, key: v.key * mix(1, 0.2, eve), lift: mix(1, 0.3, eve) * v.lift, bulb: max(...Object.values(bulbs), 0), pool: 0.34, cool: [mix(1, 0.74, cool), mix(1, 0.92, cool), mix(1, 1.26, cool)], warm: [1, mix(1, 0.95, cool), mix(1, 0.84, cool)] } };
    if (this.district) view.surroundings = this.district.layer();
    const drawn = e.draw(view);
    this.district?.streetLife(time, drawn);
    this.moved = walks;
    if (drawn !== false) { this.after?.(); this.district?.labels(); }
    return drawn;
  }
  /** Where a point of the world lies on the screen, in points of the page; null when it is behind the camera. */
  project(p) { const { cam, css } = this.e, q = new V3(...p).applyMatrix4(cam.matrixWorldInverse); if (q.z > -0.01) return null; q.applyMatrix4(cam.projectionMatrix); return [(q.x * 0.5 + 0.5) * css[0], (0.5 - q.y * 0.5) * css[1]]; }
  spot(id, at) { return new V3(...at).applyMatrix4(this.e.pieces.get(id).group.matrixWorld).toArray(); }

  /* ---- the light and the ground ---- */
  lift(id, z) { this.e.place(id, new V3(0, 0, z)); }
  /** The light of the studio on its way from one state to another; brightness is felt in steps, so it changes by a factor. */
  shine(a, b, t) { for (const k of ["page", "key", "lift"]) this.env[k] = exp(mix(log(a[k]), log(b[k]), t)); }
  /** The full pieces of a room leave, and the light versions stand there again. */
  asModel(n) { this.filling = null; this.fades.clear(); for (const id of n ? this.trayIds(n) : [...this.on.keys()].filter((x) => x[0] === "R")) { const p = this.e.pieces.get(id); if (p) p.U.uAway.value = 0; } }
  /** The studio takes its size from what stands in it: from the house to a cup. Nobody sees it, because the page is the same everywhere. */
  backdrop(main) { if (this.env.main === main) return; const p = this.e.pieces.get(main), house = main[0] === "H", tray = main[0] === "R"; Object.assign(this.env, { main, big: house ? 20 : tray ? 2.5 : 1, shape: house ? [21, 44, 26] : tray ? [6, 6, 12] : this.shape(main), ground: house || tray ? 0 : p.ground || 0 }); }
  /** Everything that is to be seen goes from what it is now to what it shall be: goals { id: [hold, from, till, bulb] }. */
  change(goals) { const h0 = this.now(), b0 = Object.fromEntries([...this.on].map(([id, x]) => [id, x.bulb])), all = { ...Object.fromEntries([...this.on.keys()].map((id) => [id, [0, 0, 0.5]])), ...goals }; for (const id in all) this.set(id, {}); return (t) => { for (const [id, [h, a, b, lamp]] of Object.entries(all)) { const x = this.on.get(id), k = b > a ? step(a, b, t) : t >= a ? 1 : 0; if (!x) continue; x.hold = mix(h0[id] || 0, h, k); if (lamp != null) x.bulb = mix(b0[id] || 0, lamp, k); } }; }
  /** What was still coming in softly is simply there. */
  endFades() { const all = [...this.fades.values()]; this.fades.clear(); for (const f of all) f.go(1); }
  /** The room round a piece: radius of what is left of it. */
  isle(at, r, soft = 1.1) { this.env.isle = [...at, r]; this.env.isleK = soft; }
  whole() { this.env.isleK = 0; this.env.irisK = [2, 5, 0]; this.env.lens = 0; for (const id of this.on.keys()) { const U = this.e.pieces.get(id)?.U; if (U) U.uSide.value = 0; } }
  /** How far each group of the house still has to be lifted, wherever it hangs now. */
  heights() { return Object.fromEntries(GROUPS.map((g) => [g, this.e.pieces.get(g).pos.z])); }

  /* ---- the house and its floors ---- */
  /** Open a floor: its windows catch light, what lies above rises and is gone from its lower edge upwards, the floor itself is lifted out like the tray of a jewel box. */
  async floor(n, { start = () => {}, seen = () => {} } = {}) {
    const my = ++this.wish; this.forget(); if (this.where === "floor" && this.open_ === n) { start(); seen(); return true; } await this.tray(n); await this.hurry(); if (my !== this.wish) return false;
    const from = this.where, tray = this.trayIds(n), above = GROUPS.slice(n === 3 ? 2 : 3), z0 = this.heights(), t0 = this.e.pieces.get(tray[0]).pos.z, shown = (this.on.get(tray[0])?.hold || 0) > 0.02, house = from === "house" && !shown, E = this.env, E0 = { ...E }, isle0 = E.isleK ? E.isle[3] : 0, last = this.id && this.e.pieces.get(this.me()), W = this.studioNow();
    const dur = house ? 1.8 : from === "floor" || shown ? 1.35 : 1.5, late = house ? 0.14 : 0, goals = {}; this.where = "floor"; this.open_ = n; this.room_ = this.id = null; this.left = null; start(); if (from === "room" || from === "piece") this.asModel(n);
    for (const g of GROUPS) { const i = GROUPS.indexOf(g) - (n === 3 ? 1 : 2); goals[g] = i > 0 ? [0, late + 0.1, late + 0.5] : [0, house ? late + 0.2 : 0.05, house ? (i ? 0.72 : 0.9) : 0.6]; this.shell(g); } // in the end the floor stands alone on the page, like a model on a table
    for (const id of tray) { goals[id] = [1, shown ? 0 : late, shown ? 0.4 : late + 0.03]; this.order(id, 0); } for (const id of this.on.keys()) if (id[0] === "R" && !tray.includes(id)) { goals[id] = [0, 0.08, 0.5]; this.order(id, 1, FLOOR[7 - n] + RISE, FLOOR[7 - n] + RISE + 3.2, 0.16); }
    const go = this.change(goals), band = [0, -9, FLOOR[n] + 2.2], mid = [-2, 0, FLOOR[n] + RISE + 0.5], start_ = from === "floor" ? mid : last ? last.pos.toArray() : from === "room" ? this.cam.c : band, cam = this.way(this.floorCam(n), (t) => { const q = step(house ? 0.2 : 0, 0.9, t); return start_.map((x, i) => mix(x, mid[i], q)); }, house ? (t) => glide((t - 0.06) / 0.94) : glide); let told = false; this.env.isleK = isle0 ? 1.1 : 0; if (last || from === "piece") this.whole();
    return this.play(dur, (t) => {
      go(t); cam(t); if (t > 0.3) this.backdrop("H-BASE"); const rise = step(late + 0.12, late + 0.62, t), out = step(late + 0.18, 0.96, t);
      for (const g of GROUPS) this.lift(g, mix(z0[g], above.includes(g) ? (g === "H-TOP" ? 11 : 8) : 0, above.includes(g) ? rise * rise : out)); for (const id of tray) this.lift(id, mix(shown ? t0 : FLOOR[n], FLOOR[n] + RISE, out));
      if (house) this.set(`H-F${n}`, { bulb: step(0, 0.09, t) * (1 - step(0.55, 0.95, t)) }); for (const g of above) this.set(g, { shade: t < 0.4 });
      E.arch = E0.arch * (1 - step(0, 0.4, t)); E.shade = mix(E0.shade, 1, step(0.2, 0.8, t)); this.shine(W, DAY, step(0, 0.6, t)); if (!told && t > 0.5) { told = true; seen(); }
    }, () => { this.whole(); this.tidy(); });
  }
  /** The light round the camera at this moment, as one number for page, key and fill. */
  studioNow() { return { page: this.env.page, key: this.env.key, lift: this.env.lift }; }
  async home(street = false, { start = () => {}, seen = () => {} } = {}) {
    const my = ++this.wish; this.forget(); await this.hurry(); if (my !== this.wish) return false; start(); const to = () => (street ? this.streetCam() : this.houseCam());
    if (this.where === "house" && GROUPS.every((g) => (this.on.get(g)?.hold ?? 0) >= 0.999)) { seen(); if (!!this.street === street && !this.run) return true; this.street = street; const p = street ? [0, -9, 7] : [0, 0, 20]; return this.play(1.7, this.way(to(), () => p)); }
    this.street = street; const from = this.where, n = this.open_, z0 = this.heights(), trays = [...this.on.keys()].filter((id) => id[0] === "R"), t0 = trays.length ? this.e.pieces.get(trays[0]).pos.z : 0, last = this.id && this.e.pieces.get(this.me()), E = this.env, E0 = { ...E }, W = this.studioNow(), goals = {};
    if (from !== "piece") this.asModel(); this.where = "house"; this.open_ = this.room_ = this.id = null; this.left = null; for (const g of GROUPS) { goals[g] = [1, g === "H-BASE" ? 0 : 0.2, g === "H-BASE" ? 0.4 : 0.8]; this.shell(g); }
    for (const id of trays) { goals[id] = [0, 0.62, 0.8]; this.order(id, 0); } const go = this.change(goals), band = [0, -9, (FLOOR[n] || 12) + 2.2], p0 = last ? last.pos.toArray() : from === "room" ? this.cam.c : [-2, 0, (FLOOR[n] || 14) + RISE + 0.5], cam = this.way(to(), (t) => p0.map((x, i) => mix(x, band[i], step(0, 0.8, t)))); let told = false; if (from === "piece") this.whole();
    return this.play(1.7, (t) => {
      go(t); cam(t); if (t > 0.3) this.backdrop("H-BASE"); const down = step(0.05, 0.72, t); for (const g of GROUPS) this.lift(g, mix(z0[g], 0, step(0.2, 0.92, t))); for (const id of trays) this.lift(id, mix(t0, FLOOR[+id[1]], down));
      E.arch = mix(E0.arch, 0.8, step(0.5, 1, t)); E.shade = mix(E0.shade, 1, step(0.2, 0.8, t)); this.shine(W, DAY, step(0, 0.6, t)); if (!told && t > 0.45) { told = true; seen(); }
    }, () => { this.whole(); this.tidy(); });
  }

  /* ---- a room ---- */
  /** Step up to one room, or back out of the studio into the very view one had left. */
  async room(n, k, { start = () => {}, seen = () => {} } = {}) {
    const my = ++this.wish; this.forget(); if (this.where === "room" && this.open_ === n && this.room_ === k) { start(); seen(); return true; } await this.tray(n); await this.hurry(); if (my !== this.wish) return false;
    const from = this.where, tray = this.trayIds(n), r = this.rooms[n][k - 1], mid = [r.mid[0], r.mid[1] * 0.75, FLOOR[n] + RISE + 0.9], E = this.env, E0 = { ...E }, W = this.studioNow(), id = this.id && this.me(), p = id && this.e.pieces.get(id), at = id && this.places[own(id)], home = at?.f === n && at.r === k && p.pos.distanceTo(p.homeAt) < 0.01 && (p.scale || 1) === 1, goals = {}, z0 = this.e.pieces.get(tray[0]).pos.z, shown = (this.on.get(tray[0])?.hold || 0) > 0.02;
    const back = this.left && this.left.n === n && this.left.k === k ? this.left.cam : null, to = back ? { ...back } : this.roomCam(n, k), old = [...this.on.keys()]; this.where = "room"; this.open_ = n; this.room_ = k; this.id = null; this.left = null; start();
    for (const x of tray) { goals[x] = [0.9995, 0, 0.02]; this.order(x, 0); } for (const x of old) if (!tray.includes(x)) { const mine = this.places[own(x)]; goals[x] = home && x === id ? [1, 0, 0] : mine?.f === n && mine.r === k && x !== id ? [0.9995, 0, 0.02] : [0, 0.02, from === "floor" ? 0.55 : 0.4]; if (x[0] === "H") this.shell(x); }
    for (const x of tray) this.e.pieces.get(x).U.uAway.value = 0; for (const [x, q] of Object.entries(this.places)) if (q.f === n && q.r === k) { const y = home && own(id) === x ? id : this.on.has(x) && x !== own(id || "") ? x : this.e.pieces.has(x + "^") ? x + "^" : null; if (!y) continue; if (y !== id) { const w = this.e.pieces.get(y); this.e.place(y, w.homeAt, w.homeTurn, 1); this.order(y, 0); goals[y] = [0.9995, 0, 0.02]; } this.away(x); }
    const go = this.change(goals), a0 = from === "piece" && p ? p.pos.toArray() : from === "room" ? this.cam.c : mid, cam = this.way(to, (t) => a0.map((x, i) => mix(x, mid[i], from === "piece" && home ? 0 : step(0, 0.7, t))), glide, { hump: from === "room" ? 0.1 : 0 }), reach = 12, open = from === "piece" || !shown; let told = false; const r0 = E.isleK ? E.isle[3] : -1.3, s0 = E.isleK || 0.75, c0 = home ? p.pos.toArray() : mid; if (from === "piece") this.env.irisK = [2, 5, 0]; if (id && !home) this.order(id, 0);
    return this.play(from === "room" ? 1.15 : from === "piece" ? 1.25 : 1.6, (t) => {
      go(t); cam(t); for (const x of tray) this.lift(x, mix(shown ? z0 : FLOOR[n] + RISE, FLOOR[n] + RISE, step(0, 0.4, t))); if (open) { const g = step(0, 0.7, t); this.isle(c0, mix(r0, reach, g ** 1.5), mix(s0, 2.2, g)); } if (t > 0.12 || !open) this.backdrop(tray[0]);
      if (home) this.set(id, { bulb: this.on.get(id).bulb * (1 - step(0.2, 0.8, t)) }); E.arch = E0.arch * (1 - step(0, 0.3, t)); E.shade = mix(E0.shade, 1, step(0, 0.5, t)); E.lens = E0.lens * (1 - step(0, 0.3, t)); this.shine(W, DAY, step(0, 0.55, t)); if (!told && t > (from === "piece" ? 0.3 : 0.5)) { told = true; seen(); }
    }, () => { this.whole(); this.tidy(); this.fill(n, k); });
  }
  away(id) { const at = this.places[own(id)], tray = at && this.e.pieces.get(`R${at.f}-${at.r}`); if (tray) tray.U.uAway.value |= 1 << at.i; }
  /** In a room that one looks at, better versions of its pieces take the place of the light ones, unnoticed; then the full files are fetched for whoever steps up to one. */
  async fill(n, k) {
    const my = (this.filling = {}), all = Object.keys(this.places).filter((id) => this.places[id].f === n && this.places[id].r === k), left = [...all], still = () => this.filling === my && this.where === "room";
    const next = async () => { while (left.length && still()) { const one = left.shift(), id = one + "^"; if ((this.on.get(one)?.hold || 0) >= 0.99 || (this.on.get(id)?.hold || 0) >= 0.99) { this.away(one); continue; } let p; try { p = await this.bring(id, true); } catch { continue; } if (!still() || !p) return;
      this.e.place(id, p.homeAt, p.homeTurn, 1); this.order(id, 0); this.set(id, { hold: 0.002, lit: 1, bulb: 0 }); this.fades.set(id, { t: 0, go: (q) => { const x = this.on.get(id); if (x) x.hold = max(0.002, q * 0.9995); if (q > 0.6) this.away(id); } }); } };
    await Promise.all([next(), next(), next()]); if (navigator.connection?.saveData) return;
    for (const file of new Set(all.map(plain))) { if (!still()) return; if (!this.e.pieces.has(file)) await fetch(`${this.base}p/${file}.bin`, { priority: "low" }).then((q) => q.arrayBuffer()).catch(() => {}); }
  }

  /* ---- one piece ---- */
  /** The part of a piece that hands over to the next one: its middle in the world, its size, its shape. */
  part(id) { const p = this.e.pieces.get(id), a = this.kind(id)[2], s = p.scale || 1, w = p.hi.map((v, i) => v - p.lo[i]), at = [mix(p.lo[0], p.hi[0], a[0]), (p.lo[1] + p.hi[1]) / 2, mix(p.lo[2], p.hi[2], a[1])]; return { at: new V3(...at).applyMatrix4(p.group.matrixWorld), half: [max(w[0], w[1] * 0.6) * a[2] * s, w[2] * a[3] * s], power: a[4], r: sqrt(max(w[0], w[1] * 0.6) * a[2] * max(0.02, w[2] * a[3])) * s }; }
  /** Show a piece; from the house, a floor, a room or another piece. start: called when the way begins, seen: when the picture turns to it. */
  async show(id, { start = () => {}, seen = () => {}, quick = false } = {}) {
    const my = ++this.wish, small = own(id) + "^", inn = this.where === "room" || this.where === "floor", at0 = this.places[own(id)], here = inn && at0?.f === this.open_ && (this.where === "floor" || at0.r === this.room_), r = this.run; this.forget(id, small);
    if (this.where === "piece" && this.id === id) { start(); seen(); return true; }
    if (r?.pair && r.pair[r.way > 0 ? 0 : 1] === id) { r.way = -r.way; r.quick = 1; r.seen = seen; this.id = id; start(); await r.over; return my === this.wish; } // back to the piece one is just leaving: the change runs backwards
    // in a room its lighter self is there already: the way can begin at once, and the full piece takes its place as soon as it has come
    const full = this.bring(id); full.catch(() => {}); let me = id; if (here && !this.e.pieces.has(id) && this.on.has(small)) me = small; else await full; await this.hurry(); if (my !== this.wish) return false;
    const go = here ? this.fromRoom(id, me, { start, seen }) : this.where === "piece" && this.on.has(this.me()) ? this.fromPiece(id, { start, seen, quick }) : this.fromAfar(id, { start, seen, quick });
    if (me !== id) full.then((p) => { if (!p || this.id !== id || !this.on.has(small)) return; this.e.place(id, p.homeAt, p.homeTurn, 1); this.order(id, 0); this.set(id, { hold: 0.002, bulb: this.on.get(small).bulb, lit: 1, shade: false }); this.fades.set(id, { t: 0, go: (q) => { const x = this.on.get(id), y = this.on.get(small); if (!x) return; if (y) x.bulb = y.bulb; x.hold = max(0.002, q); if (q >= 1) { x.shade = true; this.on.delete(small); if (this.env.main === small) { this.env.main = null; this.backdrop(id); } } } }); }).catch(() => {});
    return go;
  }
  /** It stands before our eyes: the room draws back from its far end until only the floor round the piece is left, then that goes too. Nobody turns the piece; only afterwards one walks round to its better side. */
  fromRoom(id, me, { start, seen }) {
    const from = this.where, e = this.e, p = e.pieces.get(me), E = this.env, E0 = { ...E }, W = this.studioNow(), L = this.studio(id), light = this.light_(id), rest = [...this.on.keys()].filter((x) => x !== me), goals = Object.fromEntries(rest.map((x) => [x, [own(x) === own(id) ? 0 : 0.9995, 0, 0]])); if (from === "room") this.left = { n: this.open_, k: this.room_, cam: { ...structuredClone(this.cam), d: this.cam.d * this.zoom } };
    e.place(me, p.homeAt, p.homeTurn, 1); this.away(id); this.asIs(rest); this.filling = null; this.endFades(); for (const x of rest) this.order(x, 0); this.order(me, 0); goals[me] = [1, 0, 0]; const go = this.change(goals);
    // the side from which it is seen in the room stays, unless that is its back
    const k = this.kind(id)[0], hang = p.stands === "wall", seenFrom = near_(0, this.cam.a + p.turn) / rad, side = hang ? clamp(seenFrom, -24, 24) : abs(seenFrom) < 62 ? (seenFrom < 0 ? -1 : 1) * clamp(abs(seenFrom), 20, 46) : (seenFrom < 0 ? -1 : 1) * abs(k), to = this.look(me, { turn: side }), far = abs(near_(this.cam.a, to.a) - this.cam.a) / rad, mid = to.c, cam = this.way(to, () => mid, glide, { turnLate: far > 50 ? 0.22 : 0.3 });
    this.where = "piece"; this.id = id; start(); const back = this.backdropOf(me); let told = false, turned = false; const reach = from === "floor" ? 26 : 10.5;
    return this.play(far > 90 ? 1.9 : 1.55, (t) => {
      go(t); cam(t); const g = step(0.02, 0.62, t); this.isle(p.pos.toArray(), mix(reach, -1.3, g), mix(2.2, 0.75, g)); if (!turned && t > 0.04) { turned = true; back(); }
      if (t >= 0.62) for (const x of rest) this.set(x, { hold: 0 }); if (light) this.set(this.on.has(id) ? id : me, { bulb: step(0.45, 0.85, t) }); E.arch = mix(turned ? 0 : E0.arch, 1, step(0.55, 1, t)); E.shade = 1; this.shine(W, L, step(0.12, 0.85, t)); if (!told && t > 0.38) { told = true; seen(); }
    }, () => this.settle(id));
  }
  asIs(ids) { for (const id of ids) { const U = this.e.pieces.get(id)?.U; if (U) U.uSide.value = 0; } }
  backdropOf(id) { return () => this.backdrop(id); }
  /** From piece to piece: the next one stands, made larger or smaller, where the old one stands, so that the part that hands over is the same for both: the back of a chair becomes the oval of a mirror.
      A line of light runs out from there; inside it the new piece is seen, in front of the old one; only when it stands there whole does the old one go, from the same point outwards. Then the world gets its true measure back, which nobody can see. */
  fromPiece(id, { start, seen, quick }) {
    this.endFades(); const e = this.e, old = this.me(), before = this.id, had = [...this.on.keys()], q = e.pieces.get(old), p = e.pieces.get(id), E = this.env, E0 = { ...E }, W = this.studioNow(), L = this.studio(id), light = this.light_(id), hang = p.stands === "wall", b0 = this.on.get(old).bulb, seen0 = this.cam.a;
    e.place(id, p.homeAt, p.homeTurn, 1); const sweep = 0.16, kind = this.kind(id), a1 = seen0 - sweep, turn = kind[0] * rad - a1; // it stands so that one sees its better side almost from where one stands now
    const A = this.part(old); e.place(id, new V3(0, 0, 0), turn, 1); const one = this.part(id), k = clamp(A.r / one.r, 0.04, 25); e.place(id, new V3(0, 0, 0), turn, k); const B = this.part(id), pos = A.at.clone().sub(B.at); e.place(id, pos, turn, k); const at_ = this.dir(this.cam.a, this.cam.e), eye = new V3(...this.cam.c).addScaledVector(at_, -this.cam.d * this.zoom), deep = (x) => this.corners(x.lo, x.hi, x.group.matrixWorld).map((v) => v.sub(eye).dot(at_));
    const s_ = clamp((0.98 * max(0.1, min(...deep(q)))) / max(...deep(p)), 0.2, 1), k1 = k * s_; pos.sub(eye).multiplyScalar(s_).add(eye); e.place(id, pos, turn, k1); const g1 = pos.z + k1 * min(0, p.lo[2]); // a little smaller and so much nearer: the eye sees the same, and it stands before the old piece
    const to = this.look(id), mid = this.part(id), C = mid.at.toArray(), cam = this.way(to, () => C, glide), others = Object.fromEntries(had.filter((x) => x !== old).map((x) => [x, [0, 0, 0.3]])); this.set(id, { hold: 1, lit: 1, bulb: 0 }); this.on.get(id).shade = false; const go = this.change({ ...others, [old]: [1, 0, 0], [id]: [1, 0, 0] }), qU = q.U, pU = p.U; qU.uSide.value = -0.001; pU.uSide.value = 0.001;
    this.id = id; start(); let turned = null, told = false; const asp = () => e.CW / e.CH, line = [0.18, 0.74], front = (now) => { if (turned === now) return; turned = now; this.on.get(id).shade = now; this.on.get(old).shade = !now; this.backdrop(now ? id : old); if (now && !hang && p.stands !== "ceiling") E.ground = g1; };
    return this.play(quick ? 0.8 : 1.05, (t) => {
      go(t); cam(t); const s = this.seen(this.cam, C), z = exp(s.l), g = clamp((t - line[0]) / (line[1] - line[0])), wide = (x) => (x <= 0 ? 0.001 : x < 0.45 ? max(0.001, step(0, 0.45, x)) : 1 + ((x - 0.45) / 0.55) ** 1.7 * 5.2), m = step(0, 0.6, g), hx = mix(A.half[0], mid.half[0], m) / (z * asp()) / 2, hy = mix(A.half[1], mid.half[1], m) / z / 2, back = this.run?.way < 0;
      E.iris = [s.x / 2 + 0.5, s.y / 2 + 0.5, max(1e-3, hx), max(1e-3, hy)]; pU.uSide.value = wide(g * 1.25); qU.uSide.value = -wide((g - 0.3) / 0.7); E.irisK = [mix(A.power, mid.power, m), mix(3, 16, step(0.4, 1, g)) * (e.fine || 1), g > 0 && g < 1 ? 0.9 * (1 - step(0.45, 0.95, g)) : 0.001];
      front(g > 0.5); E.shade = turned ? step(0.5, 0.92, t) : E0.shade * (1 - step(0.1, 0.42, t)); E.arch = turned ? step(0.6, 1, t) : E0.arch * (1 - step(0.05, 0.4, t)); E.lens = E0.lens * (1 - step(0, 0.3, t));
      this.set(old, { hold: g >= 1 ? 0 : 1 - 0.98 * step(0.62, 0.96, g), bulb: b0 * (1 - step(0, 0.45, t)) }); if (light) this.set(id, { bulb: step(0.35, 0.8, t) }); this.shine(W, L, step(0.1, 0.8, t)); if (!told && g > 0.32) { told = true; seen(); } if (back && g < 0.6 && this.run.seen) { this.run.seen(); this.run.seen = null; }
    }, () => this.settle(id), { pair: [before, id], undone: () => this.settle(before) });
  }
  /** Out of the house or the list: everything else is gone from the bottom upwards, and the piece comes into the light from its middle outwards. */
  fromAfar(id, { start, seen, quick }) {
    const e = this.e, p = e.pieces.get(id), from = this.where, rest = [...this.on.keys()].filter((x) => x !== id), E = this.env, W = this.studioNow(), L = this.studio(id), light = this.light_(id), house = rest.some((x) => (this.on.get(x)?.hold || 0) > 0.02) && !quick; e.place(id, p.homeAt, p.homeTurn, 1); this.asIs([...rest, id]); this.env.isleK = 0; for (const x of rest) x[0] === "H" ? this.shell(x) : this.order(x, 0);
    const to = this.look(id), first = structuredClone(to), goals = Object.fromEntries(rest.map((x) => [x, [0, 0, house ? 0.45 : 0.01]])); this.set(id, { hold: 0, lit: 1, bulb: 0 }); this.order(id, -1, p.pos.z + p.lo[2] - 0.02, p.pos.z + p.hi[2] + 0.02, 0.35); const cut = house ? 0.42 : 0, go = this.change({ ...goals, [id]: [1, cut + 0.02, cut + (1 - cut) * 0.5] }), E0 = { ...E }; this.where = "piece"; this.id = id; this.left = null; start();
    const leave = house ? this.way({ ...this.cam, d: this.cam.d * 1.12 }, () => this.cam.c) : null; let turned = false; first.a += 0.3; first.d *= 1.07; let come = null;
    return this.play(house ? 1.5 : 1.0, (t) => {
      go(t); if (t < cut) { leave(t / cut); E.arch = E0.arch * (1 - t / cut); this.shine(W, L, (t / cut) * 0.5); return; } if (!turned) { turned = true; for (const x of rest) this.set(x, { hold: 0 }); this.cam = first; this.was = null; come = this.way(to, () => to.c, (x) => 1 - (1 - clamp(x)) ** 3); this.backdrop(id); E.sun = to.a - 8 * rad; seen(); }
      const q = (t - cut) / (1 - cut); come(q); E.arch = step(0.1, 0.9, q); E.shade = step(0, 0.5, q); this.shine(W, L, house ? 0.5 + 0.5 * step(0, 0.7, q) : 1); if (light) this.set(id, { bulb: step(0.25, 0.75, q) });
    }, () => this.settle(id));
  }
  /** Arrived. If the piece still has a borrowed measure, the whole world is given its true one: the picture stays the same. */
  settle(id) {
    const E = this.env, e = this.e, me = this.me(id), p = e.pieces.get(me), k = p.scale || 1, light = this.light_(id); this.whole(); for (const x of [...this.on.keys()]) if (x !== me) { this.on.delete(x); const q = e.pieces.get(x); if (q && x[0] === "F") e.place(x, q.homeAt, q.homeTurn, 1); }
    if (k !== 1 || p.pos.distanceTo(p.homeAt) > 1e-4) { const c = new V3(...this.cam.c).sub(p.pos).multiplyScalar(1 / k), a = p.homeTurn - p.turn; c.applyAxisAngle(new V3(0, 0, 1), a).add(p.homeAt); Object.assign(this.cam, { c: c.toArray(), d: this.cam.d / k, a: this.cam.a - a }); E.sun -= a; e.place(me, p.homeAt, p.homeTurn, 1); this.was = null; }
    this.on.set(me, { hold: 1, lit: 1, bulb: light ? 1 : 0 }); E.main = null; this.backdrop(me); Object.assign(E, { ink: 0, arch: 1, shade: 1 }, this.studio(id)); this.moved = true;
  }
  /** A detail: closer, from its own side. With `whole` the whole piece from a given side. Without a spot: back to the whole piece. */
  async detail(s) {
    if (this.where !== "piece" || !this.id) return false; const my = this.wish, want = (this.close = (this.close || 0) + 1); await this.hurry(true); if (my !== this.wish || want !== this.close || !this.id) return false; const id = this.me(), hang = this.e.pieces.get(id).stands === "wall", E = this.env, l0 = E.lens, a0 = E.arch, far = !s || s.whole, to = !far ? this.look(id, { at: s.at, dist: s.dist, turn: s.turn, pitch: s.pitch, fov: 26, safe: this.safe("near") }) : this.look(id, s ? { turn: hang ? clamp(s.turn, -50, 50) : s.turn, pitch: s.pitch } : hang ? {} : { turn: this.side }), p = s ? to.c : this.spotAt || to.c; if (s) { this.side ??= clamp(near_(0, this.cam.a + this.e.pieces.get(id).turn) / rad, -62, 62); this.spotAt = to.c; } else this.side = undefined;
    const cam = this.way(to, () => p); return this.play(0.65, (t) => { cam(t); E.lens = mix(l0, far ? 0 : 0.021, t); E.arch = mix(a0, far ? 1 : 0.4, t); });
  }
  async lamp(on) { const my = this.wish; await this.hurry(true); const x = my === this.wish && this.on.get(this.me()); if (!x) return false; const b = x.bulb, W = this.studioNow(), L = on ? LAMP : this.dusk > 0.5 ? DUSK : DAY; return this.play(0.7, (t) => { x.bulb = mix(b, on ? 1 : 0, step(0, 0.7, t)); this.shine(W, L, step(0, 1, t)); }); }

  /* ---- what lies under the finger ---- */
  ray(x, y) { const { cam, css } = this.e, a = new V3((x / css[0]) * 2 - 1, 1 - (y / css[1]) * 2, 0.5).applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld), o = new V3().setFromMatrixPosition(cam.matrixWorld); return [o, a.sub(o).normalize()]; }
  /** A piece in a room, or a room on a floor: { id } or { room }. */
  pick(x, y) {
    if (!this.open_ || !/room|floor/.test(this.where) || (this.run && this.run.t < 0.6)) return null; const [o, d] = this.ray(x, y), z = FLOOR[this.open_] + RISE;
    if (this.where === "room") { let best = null, near = 1e9; for (const [id, p] of Object.entries(this.places)) { if (p.f !== this.open_ || p.r !== this.room_) continue; const a = -p.turn * rad, c = cos(a), s = sin(a), q = [o.x - p.at[0], o.y - p.at[1], o.z - p.at[2] - z], v = [d.x * c - d.y * s, d.x * s + d.y * c, d.z], u = [q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2]]; let t0 = 0, t1 = 1e9;
        for (let i = 0; i < 3; i++) { const g = max(0, 0.05 - (p.hi[i] - p.lo[i]) / 2), k = 1 / (abs(v[i]) < 1e-9 ? 1e-9 : v[i]); let m = (p.lo[i] - g - u[i]) * k, n = (p.hi[i] + g - u[i]) * k; if (m > n) [m, n] = [n, m]; t0 = max(t0, m); t1 = min(t1, n); } if (t0 < t1 && t0 < near) { near = t0; best = id; } } if (best) return { id: best }; }
    const t = (z + (this.where === "floor" ? 0.6 : 0) - o.z) / d.z; if (t < 0) return null; const X = o.x + d.x * t, Y = o.y + d.y * t; if (abs(Y) > 8) return null; const r = this.rooms[this.open_].find((q) => abs(X - q.mid[0]) < q.wide / 2 && Y * q.mid[1] > 0); return r ? { room: r.n } : null;
  }
  resize(w, h, level) {
    this.e.resize(w, h, level); this.halt(); const c = this.cam; this.was = this.left = null;
    if (this.where === "house") this.cam = this.street ? this.streetCam(c.a, c.e) : this.houseCam(c.a, c.e); else if (this.where === "floor") this.cam = this.floorCam(this.open_, undefined, undefined); else if (this.where === "room") this.cam = this.roomCam(this.open_, this.room_, c.a, c.e); else if (this.where === "piece" && this.id) { const { c: at, d, fov, shift } = this.look(this.me()); Object.assign(c, { c: at, d, fov, shift }); } this.moved = true;
  }
}
