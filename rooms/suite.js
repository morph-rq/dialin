// The rooms behind the living room, one after the other along the street. This file brings them in, hangs them into the same
// house, opens their doors, says which of them can be seen, and leads the camera from one to the next.
// The rooms themselves are made by residence/rooms/build.py.
import { T, get, unpack, picture } from "../residence/engine.js";
import { Lamp } from "../residence/lamps.js";
import { ramp } from "../residence/director.js";
const V3 = T.Vector3, { min, max, abs, sign, hypot, atan2, asin, cos, sin, PI, floor } = Math, clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
const AXIS = 1.75, HALF = 0.92, LEAF = 0.95, u = (value) => ({ value }), lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], v3 = (a) => new V3(...a);
const LIVING = { id: "living", ru: "Гостиная", en: "Living room", x0: 6.4, x1: 15.4, sides: { W: "open", E: "open" }, state: "ready", lines: [] };
const breath = () => new Promise((r) => (document.hidden ? setTimeout(r, 8) : requestAnimationFrame(() => r())));

/** The eye gets used to a dark room: its daylight is shown brighter. Only the baked light, never the patches of sun. */
const BRIGHT = { black: 1.2, study: 1.5, bedroom: 1.12, cherry: 1.45, teal: 1.2, sofas: 1.1, vases: 1.3 };
export class Suite {
  /** list: rooms.json; stations: those of the living room. */
  constructor(engine, director, list, { stations, base = new URL("./", import.meta.url).href, on = () => {} }) {
    this.e = engine; this.d = director; this.base = base; this.on = on; this.at = "living"; this.sight = new Set(["living"]); this.pictures = new Map(); this.gone = new Set();
    this.list = [{ ...LIVING, stations }, ...list.map((r) => ({ ...r, state: "far" }))]; this.by = new Map(this.list.map((r) => [r.id, r]));
    // between two rooms: an open arch, or a door with two leaves that slide into the wall
    this.gates = this.list.slice(1).map((b, i) => { const a = this.list[i], open = a.sides.E === "open" || b.sides.W === "open"; return { a, b, x: (a.x1 + b.x0) / 2, door: !open, k: open ? 1 : 0 }; });
    this.span = [0, 23.4]; this.lit = new Set(["living"]); this.walls = engine.here; engine.suite = this; const m = engine.back.material; m.uniforms = { ...engine.U }; this.part();
  }
  /** The floors and ceilings of the living room's two drawn neighbours are one body; the part behind the right arch must be able to go. */
  part(x = 15.6) {
    const e = this.e; for (const o of e.statics.slice()) { if (!/^sides/.test(o.userData.body) || o.userData.group === "hall" || o.userData.group === "dining") continue; const g = o.geometry, P = g.attributes.position, u = o.material.uniforms, X = (v) => P.getX(v) * u.uSpan.value.x + u.uLo.value.x, I = g.index.array, { start, count } = g.drawRange, w = [], q = [];
      for (let i = start; i < start + count; i += 3) ((X(I[i]) + X(I[i + 1]) + X(I[i + 2])) / 3 > x ? q : w).push(I[i], I[i + 1], I[i + 2]); if (!q.length) continue; if (!w.length) { o.userData.group = "dining"; o.userData.kind = "floor"; continue; }
      const cut = (list) => { const n = new T.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(new T.BufferAttribute(new I.constructor(list), 1)); n.boundingSphere = g.boundingSphere.clone(); return n; }, far = new T.Mesh(cut(q), o.material); o.geometry = cut(w); far.matrixAutoUpdate = false; far.userData = { ...o.userData, group: "dining" }; far.renderOrder = o.renderOrder; far.visible = false; e.statics.push(far); e.scene.add(far); }
  }
  get here() { return this.by.get(this.at); }
  index(id) { return this.list.indexOf(this.by.get(id)); }
  next(d) { return this.list[this.index(this.at) + d]; }
  gate(a, b) { return this.gates[min(this.index(a), this.index(b))]; }
  roomOf(line) { return this.list.find((r) => r.lines.includes(line)); }

  /* ---- bringing a room in ---- */
  load(id) {
    const r = this.by.get(id); if (!r) return Promise.reject(new Error("no room " + id)); if (r.state === "ready") return Promise.resolve(r); if (r.coming) return r.coming; r.state = "coming"; r.done = 0;
    return (r.coming = this.bring(r).then(() => { r.state = "ready"; r.done = 1; this.on({ ready: r }); return r; }, (e) => { r.state = "far"; r.coming = null; r.done = 0; console.warn("room", id, e); throw e; }));
  }
  async bring(r) {
    const e = this.e, url = (n) => `${this.base}${r.id}/${n}`, info = (r.info = await get(url("room.json"), "json")), lines = Object.entries(info.place), total = lines.length + 6; let n = 0;
    const step = (p) => p.then((x) => { r.done = ++n / total; this.on({ progress: r }); return x; }), soft = (p) => p.catch((x) => console.warn("a picture did not arrive:", x));
    r.high = info.high; r.stations = info.stations; r.k ??= 1;
    const U = (r.U = { uMirDay: u(e.white), uMirEve: u(e.white), uBoxLo: u(new V3(r.x0, 0, 0)), uBoxHi: u(new V3(r.x1, 7, info.high)), uBoxAt: u(v3(info.eye)), uRoomLum: u(new T.Vector2(lum(info.room_day[0]) * 0.8, lum(info.room_eve[0]) * 0.8)),
      uLampAt: u([0, 1, 2].map(() => new T.Vector4(0, 0, 0, -99))), uLampNow: u([0, 1, 2].map(() => new V3())), uLampWas: u([0, 1, 2].map(() => new V3())), uDay: u(1), uEve: u(0), uSunCol: u(new V3()) }), w = { info: { mats: info.mats }, U };
    const map = (k) => picture(url(k + ".webp"), { max: 4 }).then((t) => { e.maps[`${r.id}-flat-${k}`] = t; return t; }), fresh = []; r.textures = [];
    const light = Promise.all([step(map("day")), step(e.mirror(url("mirror-day.bin"))).then((t) => { U.uMirDay.value = t; return t; })]);
    r.statics = [...e.build(await step(unpack(url("flat.bin"))), r.id + "-flat", null, undefined, w), ...e.build(await step(unpack(url("parts.bin"))), r.id + "-parts", null, undefined, w)];
    r.statics.push(this.shade(r));
    r.leaf = { E: { l: [], r: [] }, W: { l: [], r: [] } }; for (const o of r.statics) { o.userData.room = r.id; o.visible = false; fresh.push(o); const m = /^leaf-(E|W)-(l|r)$/.exec(o.userData.group); if (m) r.leaf[m[1]][m[2]].push(o); }
    r.ids = []; const queue = lines.slice(), work = async () => { for (let q; (q = queue.shift()); ) { const [line, p] = q, b = await step(unpack(url(line + ".bin"))), before = new Set(e.pieces.keys()), id = before.has(line) ? `${line}@${r.id}` : line;
      e.addPiece(line, b, p.at[0], { w: { info: { mats: b.head.mats }, U }, room: r.id, hang: b.head.stands === "wall", id, more: p.at.slice(1) }); for (const q of e.pieces.keys()) if (!before.has(q)) { const P = e.pieces.get(q); P.kind = p.kind; P.stuff = b.head.mats; r.ids.push(q); fresh.push(...P.meshes); } await breath(); } };
    await Promise.all([work(), work(), work()]);
    // lamps: at most three switches a room, each for one lamp or for a set of the same kind
    r.lamps = []; for (const g of [0, 1, 2]) { const mine = info.lamps.filter((l) => l.group === g); if (!mine.length) continue; const l = new Lamp({ id: mine[0].id, at: mine[0].at, k: 1 }, g, U); Object.assign(l, { room: r.id, kind: mine[0].kind, all: mine.map((m) => m.id) }); for (const m of mine) { const p = e.pieces.get(m.id); if (p) p.lamp = l; } r.lamps.push(l); }
    await light; e.bindMaps(); for (const g of this.gates) if (g.a === r || g.b === r) this.slide(g, g.k, true);
    await this.ready(r, fresh); this.d.ready(); r.fresh = fresh;
    // colours of stones, woods and cloths, and the evening: soon after
    r.later = (async () => { const mats = new Set(fresh.flatMap((o) => o.userData.mats || [])), jobs = [];
      for (const m of mats) { if (m.userData.tile) { const q = m.userData.tile, path = info.tiles[q]; e.tiles ??= {}; jobs.push(soft((e.tiles[q] ??= picture(`${this.base}../${path}`, { srgb: true, repeat: true, max: 16 })).then((t) => { m.uniforms.uTile.value = t; e.dirty = true; }))); } if (m.userData.photo) { const q = m.userData.photo; if (!this.pictures.has(q)) this.pictures.set(q, picture(`${this.base}a/${q}.webp`, { srgb: true, max: 16 })); jobs.push(soft(this.pictures.get(q).then((t) => { m.uniforms.uPhoto.value = t; e.dirty = true; }))); } }
      await Promise.all(jobs); step(Promise.resolve()); await Promise.all([map("eve"), map("lamps"), e.mirror(url("mirror-eve.bin")).then((t) => { U.uMirEve.value = t; })].map(soft)); e.bindMaps(); r.evening = true; e.dirty = true; })();
    if (this.eve) await r.later; r.lamps.forEach((l, i) => { e.lamps.push(l); if (this.d.dusk > 0.5) l.press(true, 0.2 + i * 0.3); });
  }
  /** Surfaces are translated and shapes handed to the graphics chip before anybody looks: a little in every frame, so that nothing stumbles. */
  async ready(r, objects) {
    const e = this.e, home = new Map(objects.map((o) => [o, o.parent])), g = new T.Group(); for (const o of objects) { o.visible = true; g.children.push(o); } // only looked through, never made a parent
    try { await e.gl.compileAsync(g, e.cam, e.scene); } catch (x) { console.warn(x); } g.children = []; for (const o of r.statics) { o.visible = false; e.statics.push(o); e.scene.add(o); } for (const [o, p] of home) if (p) o.visible = true;
  }

  /* ---- doors ---- */
  /** Walls and ceiling have no thickness here: seen from the sun, the last hand's breadth of the back wall would lie half outside the room and shine.
   *  A lid above the ceiling, screens beside the side walls (never in front of a door) and before the street wall between its windows take the sun off it;
   *  they also shut the gaps between two rooms, through which it fell past the doors. Drawn into the sun's shadow only. */
  shade(r) {
    const e = this.e, { x0, x1 } = r, h = r.high || 4.2, w = 0.12, P = [], I = [], quad = (...q) => { const n = P.length / 3; for (const p of q) P.push(...p); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
    quad([x0 - 0.4, -w, h + w], [x1 + 0.4, -w, h + w], [x1 + 0.4, 7.4, h + w], [x0 - 0.4, 7.4, h + w]);
    const street = (a, b, lo, hi) => quad([a, -w, lo], [b, -w, lo], [b, -w, hi], [a, -w, hi]); let from = x0 - 0.4;
    for (const c of (r.info.touch?.curtains || []).map((q) => (q.lo[0] + q.hi[0]) / 2).sort((a, b) => a - b)) { street(from, c - 0.72, 0, h + w); street(c - 0.72, c + 0.72, 0, 0.24); street(c - 0.72, c + 0.72, 3.38, h + w); from = c + 0.72; } // a window: 1.24 wide, from 0.32 to 3.24
    if (from > x0) street(from, x1 + 0.4, 0, h + w);
    for (const x of [x0 - w, x1 + w]) for (const [a, b] of [[-0.05, 0.55], [3, 7.4]]) quad([x, a, 0], [x, b, 0], [x, b, h + w], [x, a, h + w]);
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.boundingSphere = new T.Sphere(new V3((x0 + x1) / 2, 3.5, h / 2), 9);
    const d = e.depth(new V3(), new V3(1, 1, 1), false, false), o = new T.Mesh(g, d); o.matrixAutoUpdate = false; o.userData = { body: "shade", mat: "shade", group: "shade", mats: [], depth: d, ink: null, only: true }; return o;
  }
  /** k: 0 shut, 1 open. The leaves of both rooms move together into the wall. */
  slide(g, k, force) {
    if (!g.door || (!force && abs(g.k - k) < 1e-5)) return; g.k = k; const s = LEAF * k;
    for (const [r, side] of [[g.a, "E"], [g.b, "W"]]) for (const half of ["l", "r"]) for (const o of r.leaf?.[side][half] || []) { const to = (side === "E") === (half === "l") ? 1 : -1; o.matrix.makeTranslation(0, s * to, 0); o.matrixWorldNeedsUpdate = true; o.updateMatrixWorld(true); }
    for (const r of [g.a, g.b]) if (r.state === "ready" && r.id !== "living" && r.id !== this.at && !r.seen) { r.k = 0.16 + 0.84 * ramp(0.15, 0.95, k); if (k > 0.99) r.seen = true; } // the light comes up with the opening door, once; never goes down where one stands
  }

  /* ---- what can be seen ---- */
  /** The rooms in the picture: the one in which the camera stands, and through every open door that lies in view the next. Called by the engine for every picture. */
  see(v) {
    const e = this.e, S = this.sight, i = this.index(this.at), M = (this.M ??= new T.Matrix4()).multiplyMatrices(e.cam.projectionMatrix, e.cam.matrixWorldInverse).elements, cx = e.cam.matrixWorld.elements[12]; S.clear(); S.add(this.at);
    for (const d of [1, -1]) { let box = [-1, -1, 1, 1]; for (let j = i; ; j += d) { const g = this.gates[d > 0 ? j : j - 1], n = this.list[j + d]; if (!g || !n || n.state !== "ready" || n.hidden || g.k < 0.004) break;
      if (abs(cx - g.x) > 0.55) { const q = this.through(g, M); if (!q) break; box = [max(box[0], q[0]), max(box[1], q[1]), min(box[2], q[2]), min(box[3], q[3])]; if (box[0] >= box[2] || box[1] >= box[3]) break; } S.add(n.id); } }
    // the light of every room: all alike, except while a room is being shown for the first time
    const U = e.U; for (const r of this.list) { if (!r.U) continue; const k = r.k; r.U.uDay.value = U.uDay.value * k * (BRIGHT[r.id] || 1); r.U.uEve.value = U.uEve.value * k; r.U.uSunCol.value.copy(U.uSunCol.value).multiplyScalar(k); for (const id of r.ids || []) { const p = e.pieces.get(id); if (p) p.U.uBurn.value *= k; } }
    this.eve = v.eve > 0.02;
  }
  /** Where an opening lies in the picture: left, bottom, right, top; nothing if it lies behind the camera. */
  through(g, e) {
    let l = 9, b = 9, r = -9, t = -9, some = false; for (const x of [g.x - 0.2, g.x + 0.2]) for (const y of [AXIS - HALF, AXIS + HALF]) for (const z of [0, 3.28]) { const X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], W = e[3] * x + e[7] * y + e[11] * z + e[15]; if (W < 0.05) { l = min(l, X < 0 ? -9 : 9); r = max(r, X < 0 ? -9 : 9); b = -9; t = 9; l = X < 0 ? -9 : l; r = X >= 0 ? 9 : r; continue; } some = true; l = min(l, X / W); r = max(r, X / W); b = min(b, Y / W); t = max(t, Y / W); }
    return some ? [l, b, r, t] : null;
  }
  /** Is this fixed thing drawn? */
  shows(t) { return t.room ? this.sight.has(t.room) : this.sight.has("living") && !this.gone.has(t.group); }
  /** Does it stand in the sun's way, in the rooms that are in use? */
  sunny(t) { return this.lit.has(t.room || "living") && !(this.gone.has(t.group) && !t.room); }
  /** The sun looks at these rooms and at nothing else. */
  shine(...ids) {
    const there = (q) => this.by.get(q)?.state === "ready" && !this.by.get(q).hidden, all = new Set(ids.filter(there)); if (all.has("living") && there("black")) all.add("black"); if (all.size === this.lit.size && [...all].every((q) => this.lit.has(q))) return;
    const rs = [...all].map((q) => this.by.get(q)); this.lit = all; this.span = all.has("living") ? [0, max(23.4, ...rs.map((r) => r.x1))] : [min(...rs.map((r) => r.x0)) - 0.2, max(...rs.map((r) => r.x1)) + 0.2]; this.e.sunDirty = true;
  }

  /* ---- standing in a room ---- */
  stand(id) {
    if (this.at === id && this.set === id) return; const e = this.e, r = this.by.get(id), U = e.back.material.uniforms, W = r.U || e.U; this.at = this.set = id; for (const k of ["uMirDay", "uMirEve", "uBoxLo", "uBoxHi", "uBoxAt"]) U[k] = W[k];
    e.U.uOpenAir.value.set(r.x0 > 23.4 ? 1 : 0, r.x0 > 23.4 ? (r.x0 + r.x1) / 2 - 10.9 : 0); e.here = id === "living" ? this.walls : { lo: [r.x0, 0, 0], hi: [r.x1, 7, r.high || 4.2], eye: r.info.eye };
    this.d.at = id; this.d.walls = { lo: [r.x0 + 0.35, 0.32, 0.34], hi: [r.x1 - 0.35, 6.7, 3.5] };
  }
  /** Go there. Next door: through the door on foot; further away: `cover` hides the change. */
  async visit(id, { station = null, cover = null } = {}) {
    const d = this.d; for (let i = 0; i < 240 && /^(wait|enter)$/.test(d.mode); i++) await new Promise((r) => setTimeout(r, 50)); // a link may lead here before the first room has opened
    if (id === this.at && d.mode !== "walk") return false; if (d.mode === "walk") { const W = d.walking; if ((id === W.from) === d.dir > 0) d.turnRound(); return true; } if (d.mode !== "room" || !this.by.has(id)) return false;
    const n = (this.want = {}), far = abs(this.index(id) - this.index(this.at)) > 1; this.on({ going: this.by.get(id) }); try { await this.load(id); } finally { if (this.want === n) this.on({ going: null }); } if (this.want !== n || d.mode !== "room" || id === this.at) return false; this.want = null; if (this.by.get(id).hidden) await this.unveil(id);
    if (far) { await cover?.(true); this.put(id, station ?? 0); await cover?.(false); } else { this.shine(this.at, id); d.walk(this.way(id, station)); } this.on({ left: id }); return true;
  }
  /** At once, without a way: behind the closed cover, or when a link leads straight into a room. */
  put(id, station = 0) { const d = this.d, r = this.by.get(id); if (r.hidden || id === "black") { this.gone.add("dining"); r.hidden = false; } this.shine(id); for (const g of this.gates) if (g.door) this.slide(g, 0); r.k = 1; r.seen = true; this.stand(id); d.stations = r.stations; for (const f of [d.rail, d.yaw, d.tilt]) f.set(0); d.rail.set(station); d.mode = "room"; d.id = null; d.dir = 0; d.t = 0; d.melt = null; d.need = true; d.say(); this.on({ arrived: r }); }
  /** The way through the door: a line on the floor, bent round the furniture, and the head turning from what one leaves to what one meets. */
  way(id, station) {
    const d = this.d, A = this.here, B = this.by.get(id), g = this.gate(A.id, id), s = sign(this.index(id) - this.index(A.id)), start = d.roomCam(), from = d.rail.x;
    const ends = B.stations.map((_, i) => d.roomCam(i, 0, B.stations)), n = station ?? ends.reduce((m, c, i) => { const q = hypot(c.p.x - g.x, c.p.y - AXIS) - (s * (c.l.x - c.p.x) > 0 ? 3 : 0); return q < m[0] ? [q, i] : m; }, [1e9, 0])[1], end = ends[n];
    const P = [start.p, new V3(g.x - s * 1.15, AXIS, 1.56), new V3(g.x + s * 0.75, AXIS, 1.56), end.p]; if (s * (start.p.x - P[1].x) > 0) P.splice(1, 1); if (s * (P[P.length - 2].x - end.p.x) > 0) P[P.length - 2].x = mix(g.x, end.p.x, 0.5);
    const line = lane(P, d.boxes(null, [A.id, id]), g.x), long = line.length, mid = line.where(g.x), out = atan2(0, s), yaw = (c) => atan2(c.l.y - c.p.y, c.l.x - c.p.x), el = (c) => asin(clamp((c.l.z - c.p.z) / c.l.distanceTo(c.p), -1, 1)), y0 = yaw(start), y1 = y0 + wrap(out - y0), y2 = y1 + wrap(yaw(end) - y1), e0 = el(start), e2 = el(end), r0 = start.l.distanceTo(start.p), r2 = end.l.distanceTo(end.p);
    const pace = (t) => ramp(-0.08, 1.02, t), k0 = pace(0), k1 = pace(1), go = (t) => (pace(t) - k0) / (k1 - k0); let cut = 0.5; for (let i = 0; i <= 100; i++) if (go(i / 100) >= mid) { cut = i / 100; break; } // when the door is passed
    return { from: A.id, to: id, time: clamp(long / 2.35, 2.3, 4.4), cut, step: (t) => { if (g.door) this.slide(g, max(g.kept || 0, ramp(0.02, max(0.3, cut * 0.86), t))); const at = go(t) < mid ? A.id : id; if (at !== this.at) this.stand(at); },
      cam: (t) => { const k = go(t), p = line.at(k), q1 = ramp(0, min(0.62, mid * 0.9 + 0.05), k), q2 = ramp(max(0.3, mid * 0.86), 1, k), y = y0 + (y1 - y0) * q1 + (y2 - y1) * q2, h = mix(mix(e0, 0, q1), e2, q2), r = mix(r0, r2, k); return { p, l: new V3(p.x + cos(y) * cos(h) * r, p.y + sin(y) * cos(h) * r, p.z + sin(h) * r), f: mix(start.f, end.f, ramp(0.1, 0.9, t)), sx: 0, sy: mix(start.sy, end.sy, t) }; },
      end: (on) => { this.stand(on ? id : A.id); if (on) { B.k = 1; B.seen = true; g.kept = 1; if (g.door) this.slide(g, 1); d.stations = B.stations; d.rail.set(n); for (const f of [d.yaw, d.tilt]) f.set(0); this.on({ arrived: B }); } else { if (g.door) this.slide(g, g.kept || 0); d.rail.set(from); this.on({ arrived: A, back: true }); } } };
  }

  /** The room behind the arch comes into view for the first time: where a drawn neighbour stood, the lights go down, and then up in the real one. */
  async unveil(id = "black") { const r = this.by.get(id); if (!r.hidden) return r.veil; return (r.veil ??= this.lift(id)); }
  async lift(id) {
    const e = this.e, r = this.by.get(id), old = e.statics.filter((o) => !o.userData.room && o.userData.group === "dining"), d = u(1), q = u(0), k = { v: 1 }; for (const o of old) for (const m of o.userData.mats) { m.uniforms.uDay = d; m.uniforms.uEve = q; }
    const swap = () => { this.gone.add("dining"); r.k = 0.05; r.hidden = false; if (this.at === "living" || this.at === id) { this.lit = new Set(); this.shine("living", id); } e.dirty = true; }; // who has gone on to a far room in the meantime keeps the sun there
    const calm = this.d.calm, run = (time, f) => new Promise((done) => { const t0 = performance.now(), go = () => { const t = calm ? 1 : clamp((performance.now() - t0) / time); f(t); this.d.need = true; t < 1 ? requestAnimationFrame(go) : done(); }; go(); });
    await run(480, (t) => { k.v = 1 - 0.97 * ramp(0, 1, t); d.value = e.U.uDay.value * k.v; q.value = e.U.uEve.value * k.v; }); swap(); await run(1500, (t) => { r.k = 0.05 + 0.95 * ramp(0, 1, t); }); r.k = 1; r.seen = true; for (const o of old) { e.scene.remove(o); o.geometry.dispose(); } e.statics = e.statics.filter((o) => !old.includes(o));
  }
}

/** A way through given points, smooth, pushed off the furniture; at(k): the place after that share of its length, where(x): the share at which it crosses x. */
function lane(points, boxes, door) {
  const n = 64, seg = [0]; for (let i = 1; i < points.length; i++) seg.push(seg[i - 1] + points[i].distanceTo(points[i - 1])); const total = seg[seg.length - 1], raw = Array.from({ length: n }, (_, i) => { const s = (i / (n - 1)) * total; let j = 1; while (j < points.length - 1 && seg[j] < s) j++; return points[j - 1].clone().lerp(points[j], clamp((s - seg[j - 1]) / (seg[j] - seg[j - 1] || 1))); }), p = raw.map((q) => q.clone());
  for (let round = 0; round < 160; round++) for (let i = 1; i < n - 1; i++) {
    const q = p[i], near = abs(q.x - door) < 0.7; for (const a of ["x", "y", "z"]) q[a] += (p[i - 1][a] + p[i + 1][a] - 2 * q[a]) * 0.42 + (raw[i][a] - q[a]) * 0.012; if (near) { q.y = mix(q.y, AXIS, 0.5); continue; } // in the doorway one keeps to its middle
    for (const o of boxes) { if (o.top < 0.3) continue; const c = cos(o.turn), s = sin(o.turn), dx = q.x - o.x, dy = q.y - o.y, lx = dx * c + dy * s, ly = -dx * s + dy * c, m = 0.3, ox = o.hx + m - abs(lx), oy = o.hy + m - abs(ly); if (ox <= 0 || oy <= 0 || q.z > o.top + 0.9) continue;
      if (ox < oy) { const h = (lx < 0 ? -1 : 1) * ox * 0.35; q.x += h * c; q.y += h * s; } else { const h = (ly < 0 ? -1 : 1) * oy * 0.35; q.x -= h * s; q.y += h * c; } }
    q.y = clamp(q.y, 0.55, 6.5);
  }
  const at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + p[i].distanceTo(p[i - 1])); const length = at[n - 1] || 1;
  return { length, at: (k) => { const s = clamp(k) * length; let i = 1; while (i < n - 1 && at[i] < s) i++; const f = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1)), g = (j) => p[clamp(j, 0, n - 1)], [a, b, c, d] = [g(i - 2), g(i - 1), g(i), g(i + 1)], h = (x) => b[x] + 0.5 * f * (c[x] - a[x] + f * (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x] + f * (3 * (b[x] - c[x]) + d[x] - a[x]))); return new V3(h("x"), h("y"), h("z")); },
    where: (x) => { for (let i = 1; i < n; i++) if ((p[i - 1].x - x) * (p[i].x - x) <= 0) return (at[i - 1] + (at[i] - at[i - 1]) * clamp((x - p[i - 1].x) / (p[i].x - p[i - 1].x || 1))) / length; return 0.5; } };
}
