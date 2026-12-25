// Where the camera stands and what is there: the house, its floors, the rooms on them, one piece in the studio, and every way from one to the other.
// Nothing here knows words or prices; app.js tells it what to show and hears back where things are on the screen.
import { House, T, unpack } from "./engine.js";
const V3 = T.Vector3, { PI, sin, cos, tan, min, max, abs, hypot, exp, log } = Math, rad = PI / 180;
export const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2), out = (t) => 1 - (1 - t) ** 3;
const GROUPS = ["H-BASE", "H-F3", "H-F4", "H-TOP"], FLOOR = { 3: 10.77, 4: 15.17 }, RISE = 5.2; // height of the two floors above the ivory, and how far a floor is lifted out
const LAMP = { page: 0.022, key: 0.36, lift: 0.42 }, DAY = { page: 1, key: 1, lift: 1 }, plain = (id) => id.split("~")[0]; // the studio for a burning lamp; a second chair of the same kind is "F3-021~2"

/** How each kind of thing enters, and from where one looks at it: turn, pitch (degrees), the way it comes. */
export const KINDS = {
  chandelier: [-22, -10, "crystals"], ceiling: [-20, -13, "light"], candelabra: [-24, 6, "crystals"], candle: [-24, 8, "lathe"], lamp: [-24, 5, "light"], floorlamp: [-28, 5, "light"], sconce: [20, 3, "light"], picturelight: [24, 3, "light"],
  sofa: [-26, 9, "cushion"], armchair: [-32, 9, "cushion"], chair: [-34, 8, "drawing"], chaise: [-30, 11, "cushion"], pouf: [-28, 15, "cushion"],
  table: [-30, 13, "drawing"], side: [-32, 13, "dust"], desk: [-30, 12, "drawing"], console: [-24, 8, "leaf"], cabinet: [-28, 7, "drawing"], wardrobe: [-28, 5, "drawing"], bookcase: [-22, 5, "drawing"], bed: [-32, 12, "cushion"], nightstand: [-30, 10, "drawing"],
  mirror: [16, 2, "leaf"], clock: [14, 2, "leaf"], art: [12, 1, "drawing"], niche: [22, 3, "dust"], panel: [18, 4, "dust"], vase: [-20, 7, "lathe"], object: [-28, 13, "dust"], column: [-24, 4, "lathe"], basin: [-28, 14, "lathe"],
};

export class Stage {
  constructor(canvas, stock, base = "./") {
    this.stock = stock; this.canvas = canvas; this.base = base; this.e = new House(canvas, { shared: `${base}../residence/w/`, base }); this.e.free = true;
    this.cam = { c: [0, 0, 17], a: -34 * rad, e: 7 * rad, d: 120, fov: 22, safe: [0, 0, 1, 1] }; this.env = { page: 1, key: 1, bulb: 0, lift: 1, arch: 0, ink: 0, big: 1, ground: 0, focus: 0, shape: [1, 1, 1], main: null, heading: 0 };
    this.on = new Map(); this.time = 0; this.speed = [0, 0]; this.zoom = 1; this.used = []; this.idle = 0; this.dusk = 0; this.places = {}; this.rooms = {}; this.trays = {}; this.fades = new Map(); this.scale = 1; this.slow = 0; this.last = 0; this.moved = true;
  }
  async open(progress = () => {}) {
    const { e } = this; await e.open(); let n = 0; const step_ = () => progress(++n / 5); step_();
    await Promise.all(GROUPS.map(async (g) => { e.piece(g, await unpack(`${this.base}p/${g}.bin`)); await e.dress(g, g === "H-BASE" ? `${this.base}p/H-BASE.webp` : null); step_(); }));
    this.box = { lo: [-23.5, -14.2, 0], hi: [27.5, 11.4, 53] }; for (const g of GROUPS) this.on.set(g, { hold: 1, lit: 1, bulb: 0 }); this.env.main = "H-BASE"; this.env.big = 20; this.env.shape = [21, 44, 26]; this.env.arch = 0.8;
    this.where = "house"; Object.assign(this.cam, this.houseCam()); return this;
  }

  /* ---- cameras: a point looked at, a turn, a pitch, a distance ---- */
  dir(a, e) { const h = PI / 2 - a; return new V3(cos(e) * cos(h), cos(e) * sin(h), -sin(e)); }
  /** The distance at which a box (eight corners in the world) just fills the free part of the window. */
  fit(corners, c, a, e, fov, safe, fill = 0.86) {
    const asp = this.e.CW / this.e.CH, th = tan((fov * rad) / 2), ta = th * asp, dir = this.dir(a, e), h = PI / 2 - a, right = new V3(sin(h), -cos(h), 0), up = right.clone().cross(dir), w = safe[2] - safe[0], g = safe[3] - safe[1]; let far = 0.2;
    for (const p of corners) { const q = p.clone().sub(c), d = q.dot(dir); far = max(far, abs(q.dot(right)) / (ta * fill * w) - d, abs(q.dot(up)) / (th * fill * g) - d); } return far;
  }
  corners(lo, hi, m) { const o = []; for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) { const p = new V3(x, y, z); o.push(m ? p.applyMatrix4(m) : p); } return o; }
  height(n) { return FLOOR[n] + RISE; }
  get tall() { return this.e.CH > this.e.CW * 1.05; }
  safe(kind) { return this.tall ? { room: [0, 0.10, 1, 0.70], house: [0.02, 0.27, 0.98, 0.86], street: [0, 0.2, 1, 0.82], floor: [0, 0.13, 1, 0.84], piece: [0.05, 0.1, 0.95, 0.56], free: [0.05, 0.1, 0.95, 0.92] }[kind] : { room: [0.27, 0.05, 1, 0.97], house: [0.4, 0.105, 1, 0.925], street: [0.33, 0.13, 1, 0.97], floor: [0.13, 0.07, 1, 0.84], piece: [0.46, 0.09, 0.97, 0.93], free: [0.06, 0.09, 0.94, 0.93] }[kind]; }
  houseCam(a = this.cam.a, e = 7 * rad) { const c = new V3(1.4, -0.6, 22.5), safe = this.safe("house"), fov = 21; return { c: c.toArray(), a, e, d: this.fit(this.corners([-20, -11, 0], [24, 9, 49]), c, a, e, fov, safe, 0.96), fov, safe }; }
  /** The arcade on the street: the doors to the other rooms. */
  streetCam(a = (this.tall ? -5 : -10) * rad, e = 2.6 * rad) { const c = new V3(0, -8.4, this.tall ? 7.2 : 7.6), safe = this.safe("street"), fov = 24; return { c: c.toArray(), a, e, d: this.fit(this.corners([this.tall ? -17.4 : -15.2, -9, 0.4], [this.tall ? 17.4 : 15.2, -8, 15.2]), c, a, e, fov, safe, 0.98), fov, safe }; }
  /** The whole floor; on a phone it lies along the screen, five rooms on either side. */
  floorCam(n, a = this.tall ? 90 * rad : -14 * rad, e = (this.tall ? 54 : 34) * rad) {
    const z = FLOOR[n] + RISE, c = new V3(-2, 0, z + 0.4), safe = this.safe("floor"), fov = this.tall ? 34 : 26;
    return { c: c.toArray(), a, e, d: this.fit(this.corners([-18.3, -7.8, z], [14.3, 7.8, z + 2.6]), c, a, e, fov, safe, 0.97), fov, safe };
  }
  /** One room, as one sees a stage from the stalls. */
  roomCam(n, k, a = null, e = (this.tall ? 25 : 13) * rad) {
    const r = this.rooms[n][k - 1], s = r.turn ? 1 : -1, z = FLOOR[n] + RISE, c = new V3(r.mid[0], s * 2.3, z + (this.tall ? 1.0 : 1.28)), safe = this.safe("room"), fov = this.tall ? 40 : 34, w = r.wide / 2 - 0.12, y = [s * 0.13, s * (this.tall ? 4.6 : 3.9)].sort((p, q) => p - q);
    a ??= (r.turn ? PI : 0) - 11 * rad; return { c: c.toArray(), a, e, d: this.fit(this.corners([r.mid[0] - w, y[0], z], [r.mid[0] + w, y[1], z + 3.25]), c, a, e, fov, safe, this.tall ? 1.12 : 1.0), fov, safe };
  }
  look(id, o = {}) {
    const p = this.e.pieces.get(id), k = this.kind(id), hang = p.stands === "wall", a = (o.turn ?? k[0]) * rad - p.turn, e = (o.pitch ?? k[1]) * rad, fov = o.fov ?? 24, safe = o.safe || this.safe("piece"), m = p.group.matrixWorld;
    const c = o.at ? new V3(...o.at).applyMatrix4(m) : new V3(...p.lo.map((v, i) => (v + p.hi[i]) / 2)).applyMatrix4(m); return { c: c.toArray(), a, e, d: o.dist ?? this.fit(this.corners(p.lo, p.hi, m), c, a, e, fov, safe, 0.84), fov, safe, hang };
  }
  kind(id) { return KINDS[this.stock[plain(id)]?.k] || KINDS.object; }
  shape(id) { const p = this.e.pieces.get(id), s = p.hi.map((v, i) => v - p.lo[i]), r = hypot(s[0], s[1]) / 2; return [min(max(r * 0.86, 0.1), 1.5), max(s[2] * 1.16, r * 0.9), max(r * 1.6, 0.35)]; }

  /* ---- things on the stage ---- */
  async bring(id) {
    const { e } = this; this.used = [id, ...this.used.filter((x) => x !== id)];
    if (!e.pieces.has(id)) { this.coming ??= {}; await (this.coming[id] ??= this.fetch_(id).finally(() => { delete this.coming[id]; })); }
    for (const old of this.used.slice(this.where === "room" ? 24 : 8)) if (!this.on.has(old) && old !== id) { e.drop(old); this.used = this.used.filter((x) => x !== old); }
    return e.pieces.get(id);
  }
  async fetch_(id) {
    const { e } = this, file = plain(id), b = await unpack(`${this.base}p/${file}.bin`); if (e.pieces.has(id)) return; const p = e.piece(id, b), at = this.places[id];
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
  set(id, o) { const x = this.on.get(id) || { hold: 0, lit: 1, bulb: 0 }; Object.assign(x, o); this.on.set(id, x); if (x.hold <= 0 && o.keep !== true) x.gone = true; else x.gone = false; return x; }
  tidy() { for (const [id, x] of [...this.on]) if (x.hold <= 0) this.on.delete(id); }

  /* ---- time ---- */
  play(dur, f, done) { this.halt(); this.speed = [0, 0]; return new Promise((ok) => { this.run = { t: 0, dur, f, done: () => { done?.(); ok(true); }, stop: () => ok(false) }; f(0); this.moved = true; }); }
  halt() { const r = this.run; if (!r) return; this.run = null; r.f(1); r.done(); }
  /** From where the camera is to another place: turn, pitch and distance each in their own time. */
  path(to, { turn = 0, hump = 0 } = {}) {
    const f = structuredClone(this.cam), near = (x, y) => { let d = (y - x) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return x + d; }, A = near(f.a, to.a) + turn;
    return (t) => { const q = ease(t), s = step(0, 1, t); this.cam.c = f.c.map((v, i) => mix(v, to.c[i], q)); this.cam.a = mix(f.a, A, s); this.cam.e = mix(f.e, to.e, q); this.cam.d = exp(mix(log(f.d), log(to.d), q) + hump * sin(PI * t)); this.cam.fov = mix(f.fov, to.fov, q); this.cam.safe = f.safe.map((v, i) => mix(v, to.safe[i], q)); };
  }
  frame(now) {
    const dt = min(0.05, (now - (this.last || now)) / 1000); this.last = now; if (this.e.lost || !this.where) return;
    for (const [id, f] of this.fades) { f.t = min(1, f.t + dt / 0.7); f.go(step(0, 1, f.t)); this.moved = true; if (f.t >= 1) this.fades.delete(id); }
    for (const n of [3, 4]) { const g = `H-F${n}`, k = (this.glowK ??= {})[g] || 0, to = this.where === "house" && String(this.glowTo) === String(n) ? 1 : 0; if (k !== to) { this.glowK[g] = clamp(k + (to > k ? 1 : -1) * dt / 0.8); this.moved = true; } }
    if (this.run) { const r = this.run; r.t = min(1, r.t + dt / r.dur); r.f(r.t); this.moved = true; if (r.t >= 1 && this.run === r) { this.run = null; r.done(); } }
    else {
      const s = this.speed; if (!this.held && (abs(s[0]) > 2e-4 || abs(s[1]) > 2e-4)) { this.turn(s[0] * dt * 60, s[1] * dt * 60); const k = 0.93 ** (dt * 60); s[0] *= k; s[1] *= k; }
      if (this.drift && !this.held) { this.cam.a -= dt * this.drift; this.moved = true; }
      if (this.dusk !== this.duskTo && this.duskTo != null) { this.dusk += clamp(this.duskTo - this.dusk, -dt / 2.6, dt / 2.6); this.moved = true; }
    }
    this.draw(now / 1000);
  }
  turn(da, de) {
    const c = this.cam, wall = this.where === "piece" && this.e.pieces.get(this.id)?.stands === "wall", up = this.where === "piece" && this.e.pieces.get(this.id)?.stands === "ceiling", [lo, hi] = this.where === "floor" ? [16, 72] : this.where === "room" ? [2, 48] : this.where === "house" ? [1, 38] : up ? [-38, 25] : wall ? [-14, 22] : [1, 52]; c.a += da;
    if (wall) { const base = -this.e.pieces.get(this.id).turn; c.a = base + clamp(c.a - base, -58 * rad, 58 * rad); } if (this.where === "room") { const r = this.rooms[this.open_][this.room_ - 1], base = r.turn ? PI : 0; let q = (c.a - base) % (2 * PI); if (q > PI) q -= 2 * PI; if (q < -PI) q += 2 * PI; c.a = base + clamp(q, -62 * rad, 62 * rad); }
    if (this.where === "house" && this.street) { let q = c.a % (2 * PI); if (q > PI) q -= 2 * PI; if (q < -PI) q += 2 * PI; c.a = clamp(q, -56 * rad, 56 * rad); }
    c.e = clamp(c.e + de, lo * rad, hi * rad); this.moved = true;
  }
  near(k) { this.zoom = clamp(this.zoom * k, this.where === "piece" ? 0.28 : 0.42, 1.18); this.moved = true; }

  draw(time) {
    const { e, cam: c, env: v } = this, dir = this.dir(c.a, c.e), d = c.d * this.zoom, look = new V3(...c.c), pos = look.clone().addScaledVector(dir, -d), hold = {}, lit = {}, bulbs = {}, come = {}, cast = [], warm = {}, g = c.safe, p = v.main && e.pieces.get(v.main), hang = p?.stands === "wall";
    const eve = this.where !== "piece" || v.big > 1 ? this.dusk : 0, crowd = this.where === "room" && !this.run; for (const [id, x] of this.on) { hold[id] = x.hold; lit[id] = x.lit; bulbs[id] = max(x.bulb, eve * (x.eve ?? 1), this.glowK?.[id] || 0); if (x.come) come[id] = x.come; if (id[0] === "F" && eve) warm[id] = eve * 0.62; if (x.hold > 0.35 && x.shade !== false && !(crowd && id[0] === "R" && id !== `R${this.open_}-${this.room_}`)) cast.push(id); }
    if (pos.z < v.ground + 0.05 * v.big) pos.z = v.ground + 0.05 * v.big;
    // round the house the light stands still and only walks over when one looks from the other side; round a piece it turns with the camera
    let walks = false; if (v.big > 1) { const base = this.where === "room" && this.rooms[this.open_]?.[this.room_ - 1]?.turn ? PI : this.where === "room" ? 0 : abs(cos(c.a)) > 0.45 ? (cos(c.a) > 0 ? 0 : PI) : (this.sunTo ?? 0); this.sunTo = base; const want = base - 26 * rad; this.sunAt ??= want; const gap = want - this.sunAt; if (abs(gap) > 1e-3) { this.sunAt = abs(gap) < 0.02 ? want : this.sunAt + gap * 0.12; this.moved = walks = true; } }
    const heading = hang ? PI / 2 + p.turn : v.big > 1 ? PI / 2 - this.sunAt : PI / 2 - c.a, drawn = e.draw({ pos, look, fov: c.fov, shift: [g[0] + g[2] - 1, 1 - g[1] - g[3]], moved: this.moved, time, day: 1, eve: 0, sun: { k: 0 }, ivory: 1, page: v.page * exp(mix(0, log(0.022), eve)), ink: v.ink, dim: 1, gone: true, waves: [{ at: { x: 0, y: 0, z: 0 }, r: 1e6, width: 0.3, side: 1 }], rim: v.rim ?? 2.2,
      shown: (id) => (hold[id] || 0) > 0.001, lit, hold, bulbs, come, warm, glowing: this.glow || {}, open: 1, main: v.main, cast, ground: v.ground, big: v.big, near: max(0.03, d * 0.02), far: d * 4 + 60,
      stage: { heading, arch: hang || p?.stands === "ceiling" ? 0 : v.arch, shape: v.shape, key: v.key * mix(1, 0.16, eve), lift: mix(1, 0.26, eve) * v.lift, bulb: max(...Object.values(bulbs), 0), pool: 0.34 }, aperture: 0, focus: d, gloss: 0.55, frame: null });
    this.moved = walks; if (drawn !== false) this.after?.(); return drawn;
  }
  /** Where a point of the world lies on the screen, in points of the page; null when it is behind the camera. */
  project(p) { const { cam, css } = this.e, q = new V3(...p).applyMatrix4(cam.matrixWorldInverse); if (q.z > -0.01) return null; q.applyMatrix4(cam.projectionMatrix); return [(q.x * 0.5 + 0.5) * css[0], (0.5 - q.y * 0.5) * css[1]]; }
  spot(id, at) { return new V3(...at).applyMatrix4(this.e.pieces.get(id).group.matrixWorld).toArray(); }

  /* ---- the house ---- */
  lift(id, z) { this.e.place(id, new V3(0, 0, z)); }
  now() { return Object.fromEntries([...this.on].map(([id, x]) => [id, x.hold])); }
  /** The light of the studio on its way from one state to another; brightness is felt in steps, so it changes by a factor. */
  shine(a, b, t) { for (const k of ["page", "key", "lift"]) this.env[k] = exp(mix(log(a[k]), log(b[k]), t)); }
  /** The full pieces of a room leave, and the light versions stand there again. */
  asModel(n) { this.filling = null; this.fades.clear(); for (const id of this.trayIds(n || this.open_)) { const p = this.e.pieces.get(id); if (p) p.U.uAway.value = 0; } }

  /** Open a floor: what lies above rises and goes up in gold, the floor itself is lifted out like the tray of a jewel box. */
  async floor(n) {
    if (this.where === "floor" && this.open_ === n) return; await this.tray(n); this.halt(); const from = this.where; this.asModel();
    const h0 = this.now(), tray = this.trayIds(n), risen = (h0[tray[0]] || 0) > 0.5 || from === "piece" || from === "room", above = GROUPS.slice(n === 3 ? 2 : 3), z0 = Object.fromEntries(GROUPS.map((g) => [g, this.e.pieces.get(g).pos.z])), others = [...this.on.keys()].filter((id) => !GROUPS.includes(id) && !tray.includes(id)), E = this.env, E0 = { ...E };
    this.where = "floor"; this.open_ = n; this.room_ = this.id = null; this.zoom = 1; this.drift = 0; const go = this.path(this.floorCam(n), { hump: from === "floor" ? 0.12 : 0 });
    return this.play(risen ? 2.0 : 2.7, (t) => {
      go(risen ? t : step(0.08, 1, t)); if (t > 0.35) this.backdrop("H-BASE"); const up = step(0.1, 0.72, t), rise = out(clamp((t - 0.42) / 0.58));
      for (const g of GROUPS) { const a = above.includes(g); this.set(g, { hold: a ? min(h0[g] || 0, 1 - step(0.34, 0.7, t)) : max(h0[g] || 0, step(0.25, 0.75, t)), keep: true }); this.lift(g, mix(z0[g], a ? 16 + (g === "H-TOP" ? 4 : 0) : 0, up * up)); }
      for (const id of tray) { this.set(id, { hold: max(h0[id] || 0, risen ? step(0.1, 0.6, t) : step(0.28, 0.4, t)), keep: true }); this.lift(id, FLOOR[n] + RISE * (risen ? 1 : rise)); }
      for (const id of others) this.set(id, { hold: min(h0[id], 1 - step(0.08, 0.5, t)) }); E.arch = E0.arch * (1 - step(0, 0.4, t)); this.shine(E0, DAY, step(0, 0.6, t));
    }, () => this.tidy());
  }
  /** Step up to one room; there the light versions turn into the full pieces, one after the other. */
  async room(n, k) {
    if (this.where === "room" && this.open_ === n && this.room_ === k) return; await this.tray(n); this.halt(); const from = this.where, stay = this.id && this.places[this.id]?.f === n && this.places[this.id].r === k && this.e.pieces.get(this.id).pos.distanceTo(this.e.pieces.get(this.id).homeAt) < 0.01 ? this.id : null; this.asModel();
    const h0 = this.now(), tray = this.trayIds(n), others = [...this.on.keys()].filter((id) => !tray.includes(id) && id !== stay), E = this.env, E0 = { ...E }, b0 = stay && this.on.get(stay).bulb; this.where = "room"; this.open_ = n; this.room_ = k; this.id = null; this.zoom = 1; this.drift = 0;
    for (const id of tray) this.lift(id, FLOOR[n] + RISE); const go = this.path(this.roomCam(n, k), { hump: from === "room" ? 0.14 : 0 }); if (stay) this.away(stay);
    return this.play(from === "room" ? 1.7 : 2.1, (t) => {
      go(t); if (t > 0.35 || from !== "piece") this.backdrop(tray[0]); for (const id of tray) this.set(id, { hold: max(h0[id] || 0, step(0.1, 0.6, t)), keep: true });
      for (const id of others) this.set(id, { hold: min(h0[id], 1 - step(0.05, 0.45, t)) }); if (stay) this.set(stay, { hold: 1, bulb: b0 * (1 - step(0.2, 0.8, t)) }); E.arch = E0.arch * (1 - step(0, 0.4, t)); this.shine(E0, DAY, step(0, 0.7, t));
    }, () => { this.tidy(); this.fill(n, k); });
  }
  away(id) { const at = this.places[id], tray = at && this.e.pieces.get(`R${at.f}-${at.r}`); if (tray) tray.U.uAway.value |= 1 << at.i; }
  async fill(n, k) {
    const my = (this.filling = {}), left = Object.keys(this.places).filter((id) => this.places[id].f === n && this.places[id].r === k), still = () => this.filling === my && this.where === "room";
    const next = async () => { while (left.length && still()) { const id = left.shift(); if ((this.on.get(id)?.hold || 0) >= 1) { this.away(id); continue; } let p; try { p = await this.bring(id); } catch { continue; } if (!still() || !p) return;
      this.e.place(id, p.homeAt, p.homeTurn); this.set(id, { hold: 0.002, lit: 1, bulb: 0, come: null, keep: true }); this.fades.set(id, { t: 0, go: (q) => { const x = this.on.get(id); if (x) x.hold = max(0.002, q); if (q > 0.5) this.away(id); } }); } };
    await Promise.all([next(), next(), next()]);
  }
  async home(street = false) {
    if (this.where === "house") { if (!!this.street === street) return; this.halt(); this.street = street; this.zoom = 1; this.drift = 0; return this.play(2.2, this.path(street ? this.streetCam() : this.houseCam(-34 * rad))); }
    this.halt(); this.street = street; const from = this.where, n = this.open_; this.asModel(); const h0 = this.now(), z0 = Object.fromEntries(GROUPS.map((g) => [g, this.e.pieces.get(g).pos.z])), trays = [...this.on.keys()].filter((id) => id[0] === "R"), others = [...this.on.keys()].filter((id) => id[0] === "F"), E = this.env, E0 = { ...E }, sink = from === "floor";
    this.where = "house"; this.open_ = this.room_ = this.id = null; this.zoom = 1; const go = this.path(street ? this.streetCam() : this.houseCam(-34 * rad));
    return this.play(2.4, (t) => {
      go(t); if (t > 0.35 || from !== "piece") this.backdrop("H-BASE"); for (const g of GROUPS) { this.set(g, { hold: max(h0[g] || 0, step(0.25, 0.62, t)), keep: true }); this.lift(g, mix(sink ? z0[g] : 0, 0, out(clamp((t - 0.2) / 0.8)))); }
      for (const id of trays) { if (sink) this.lift(id, FLOOR[n] + RISE * (1 - step(0, 0.55, t))); this.set(id, { hold: min(h0[id], sink ? (t < 0.8 ? 1 : 0) : 1 - step(0.15, 0.55, t)) }); } for (const id of others) this.set(id, { hold: min(h0[id], 1 - step(0.1, 0.5, t)) });
      E.arch = mix(E0.arch, 0.8, step(0.4, 1, t)); this.shine(E0, DAY, step(0, 0.6, t));
    }, () => this.tidy());
  }
  /** The studio changes its size with what stands in it: from the house to a cup. Nobody sees it, because the page is the same everywhere. */
  backdrop(main) { if (this.env.main === main) return; const p = this.e.pieces.get(main), house = main[0] === "H", tray = main[0] === "R"; Object.assign(this.env, { main, big: house ? 20 : tray ? 2.5 : 1, shape: house ? [21, 44, 26] : tray ? [6, 6, 12] : this.shape(main), ground: house || tray ? 0 : p.ground || 0 }); }

  /* ---- one piece ---- */
  /** Show a piece; from the house, a floor, a room or another piece. way: how it comes (default: its kind's own); seen: called when the picture turns to it. */
  async show(id, { way, turn, quick, seen = () => {} } = {}) {
    const p = await this.bring(id); this.halt(); const from = this.where, old = this.id !== id && this.id && this.on.has(this.id) ? this.id : null, kind = this.kind(id), w = way || kind[2], light = this.stock[plain(id)]?.g === "light", L = light ? LAMP : DAY, E = this.env, E0 = { ...E }, h0 = this.now(), at0 = this.places[id];
    this.filling = null; this.fades.clear(); this.where = "piece"; this.id = id; this.zoom = 1; this.drift = 0; let turned = false; const turn_ = () => { if (!turned) { turned = true; this.backdrop(id); seen(); } };
    if ((from === "room" || from === "floor") && at0?.f === this.open_) { // it stands before our eyes: everything else goes up in gold, the camera walks up to it
      this.e.place(id, p.homeAt, p.homeTurn); if (from === "room") this.away(id); const to = this.look(id), go = this.path(to), rest = [...this.on.keys()].filter((x) => x !== id);
      return this.play(2.1, (t) => { go(t); for (const x of rest) this.set(x, { hold: min(h0[x], 1 - step(0.12, 0.56, t)) }); this.set(id, { hold: max(h0[id] || 0, step(0.05, 0.3, t)), bulb: light ? step(0.5, 0.9, t) : 0, come: null, keep: true }); if (t > 0.5) turn_(); E.arch = turned ? step(0.55, 1, t) : E0.arch * (1 - step(0, 0.4, t)); this.shine(E0, L, step(0.3, 0.95, t)); }, () => this.settle(id, to, light));
    }
    if (from !== "piece" || !old) { // out of the house: it goes up in gold, and the one thing gathers in the studio
      this.e.place(id, p.homeAt, p.homeTurn); const to = this.look(id), rest = [...this.on.keys()].filter((x) => x !== id), c0 = structuredClone(this.cam), first = this.where === "piece" && !rest.length, mid = w === "light" ? LAMP : DAY;
      return this.play(quick ? 1.0 : 2.0, (t) => { for (const x of rest) this.set(x, { hold: min(h0[x], 1 - step(0, 0.42, t)) }); if (t < 0.44 && !first) { this.cam.d = c0.d * (1 - 0.35 * ease(t / 0.44)); this.cam.a = c0.a + 0.5 * ease(t / 0.44); E.arch = E0.arch * (1 - t / 0.44); this.shine(E0, mid, t / 0.44); } else { if (!turned) { turn_(); this.tidy(); } this.enter(id, w, (t - 0.44) / 0.56, to, light); } }, () => this.settle(id, to, light));
    }
    // from piece to piece: the old one leaves while the new one gathers at the same place
    const q = this.e.pieces.get(old), same = q.stands === p.stands && p.stands !== "wall" && p.stands !== "ceiling"; this.e.place(id, same ? q.pos.clone() : p.homeAt, p.homeTurn); if (same) p.ground = q.ground; const to = this.look(id, turn != null ? { turn } : {}), f = structuredClone(this.cam), b0 = this.on.get(old).bulb, dim = E0.page < 0.4, mid = light && (dim || w === "light") ? LAMP : DAY;
    return this.play(quick ? 1.1 : 1.9, (t) => {
      const a = step(0, 0.5, t); if (w === "drawing") E.ink = step(0.02, 0.3, t) * (1 - step(0.55, 0.95, t));
      if (t < 0.42) { this.cam.a = f.a + 0.72 * ease(t / 0.42); this.cam.d = f.d * (1 + 0.06 * a); this.set(old, { hold: 1 - step(0.06, 0.4, t), bulb: b0 * (1 - step(0, 0.3, t)), come: w === "crystals" ? { how: 1, t: 1 - step(0, 0.42, t) * 0.55, down: 1 } : null }); E.arch = E0.arch * (1 - step(0.1, 0.42, t)); this.shine(E0, mid, step(0, 0.4, t)); }
      else { if (!turned) { turn_(); this.set(old, { hold: 0 }); this.tidy(); } this.enter(id, w, (t - 0.42) / 0.58, to, light, 0.72, mid); }
    }, () => this.settle(id, to, light));
  }
  /** The last part of every arrival, q from 0 to 1. */
  enter(id, way, q, to, light, spin = 0.55, from = way === "light" ? LAMP : DAY) {
    const E = this.env, o = out(q), c = this.cam; c.c = to.c; c.e = mix(to.e + 0.10, to.e, o); c.a = to.a - spin * (1 - o); c.fov = to.fov; c.safe = to.safe; c.d = to.d * mix(1.16, 1, o); const s = { hold: step(0, 0.5, q), bulb: 0, come: null };
    if (way === "crystals") Object.assign(s, { hold: step(0, 0.25, q), come: { how: 1, t: out(q) } }); else if (way === "lathe") { Object.assign(s, { hold: step(0, 0.12, q), come: { how: 2, t: step(0, 0.95, q) } }); c.a = to.a - 1.6 * (1 - o); } else if (way === "cushion") Object.assign(s, { hold: step(0, 0.14, q), come: { how: 3, t: step(0, 0.86, q) } });
    else if (way === "leaf") { s.hold = step(0, 0.9, q); E.rim = mix(5, 2.2, q); } else if (way === "drawing" || way === "light") s.hold = step(0, 0.2, q);
    this.shine(from, light ? LAMP : DAY, step(0.1, 0.8, q)); E.arch = step(0.2, 1, q); if (light) s.bulb = step(way === "light" ? 0.22 : 0.5, way === "light" ? 0.7 : 0.95, q); this.set(id, s);
  }
  settle(id, to, light) { const E = this.env; for (const k of [...this.on.keys()]) if (k !== id) this.on.delete(k); this.on.set(id, { hold: 1, lit: 1, bulb: light ? 1 : 0, come: null }); this.backdrop(id); Object.assign(E, { ink: 0, rim: 2.2, arch: 1 }, light ? LAMP : DAY); Object.assign(this.cam, { c: to.c, e: to.e, d: to.d, fov: to.fov, safe: to.safe }); this.moved = true; }
  /** A detail: closer, from its own side. Without a spot: back to the whole piece. */
  detail(s) { const to = s ? this.look(this.id, { at: s.at, dist: s.dist, turn: s.turn, pitch: s.pitch, fov: 26 }) : this.look(this.id); this.zoom = 1; const go = this.path(to); return this.play(1.25, go); }
  lamp(on) { const x = this.on.get(this.id), b = x.bulb, E0 = { ...this.env }; return this.play(0.9, (t) => { x.bulb = mix(b, on ? 1 : 0, step(0, 0.7, t)); this.shine(E0, on ? LAMP : DAY, step(0, 1, t)); }); }

  /* ---- what lies under the finger ---- */
  ray(x, y) { const { cam, css } = this.e, a = new V3((x / css[0]) * 2 - 1, 1 - (y / css[1]) * 2, 0.5).applyMatrix4(cam.projectionMatrixInverse).applyMatrix4(cam.matrixWorld), o = new V3().setFromMatrixPosition(cam.matrixWorld); return [o, a.sub(o).normalize()]; }
  /** A piece in a room, or a room on a floor: { id } or { room }. */
  pick(x, y) {
    if (!this.open_ || !/room|floor/.test(this.where) || this.run) return null; const [o, d] = this.ray(x, y), z = FLOOR[this.open_] + RISE;
    if (this.where === "room") { let best = null, near = 1e9; for (const [id, p] of Object.entries(this.places)) { if (p.f !== this.open_ || p.r !== this.room_) continue; const a = -p.turn * rad, c = cos(a), s = sin(a), q = [o.x - p.at[0], o.y - p.at[1], o.z - p.at[2] - z], v = [d.x * c - d.y * s, d.x * s + d.y * c, d.z], u = [q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2]]; let t0 = 0, t1 = 1e9;
        for (let i = 0; i < 3; i++) { const g = max(0, 0.05 - (p.hi[i] - p.lo[i]) / 2), k = 1 / (abs(v[i]) < 1e-9 ? 1e-9 : v[i]); let m = (p.lo[i] - g - u[i]) * k, n = (p.hi[i] + g - u[i]) * k; if (m > n) [m, n] = [n, m]; t0 = max(t0, m); t1 = min(t1, n); } if (t0 < t1 && t0 < near) { near = t0; best = id; } } if (best) return { id: best }; }
    const t = (z + (this.where === "floor" ? 0.6 : 0) - o.z) / d.z; if (t < 0) return null; const X = o.x + d.x * t, Y = o.y + d.y * t; if (abs(Y) > 8) return null; const r = this.rooms[this.open_].find((q) => abs(X - q.mid[0]) < q.wide / 2 && Y * q.mid[1] > 0); return r ? { room: r.n } : null;
  }
  resize(w, h, level) {
    this.e.resize(w, h, level); const c = this.cam; if (this.run) this.halt();
    if (this.where === "house") Object.assign(c, this.street ? this.streetCam(c.a, c.e) : this.houseCam(c.a, c.e)); else if (this.where === "floor") Object.assign(c, this.floorCam(this.open_)); else if (this.where === "room") Object.assign(c, this.roomCam(this.open_, this.room_, c.a)); else if (this.where === "piece" && this.id) { const { c: at, d, fov, safe } = this.look(this.id); Object.assign(c, { c: at, d, fov, safe }); } this.moved = true;
  }
}
