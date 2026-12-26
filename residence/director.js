// Moves the camera, the pieces and the light. Every shot is a function of its own time from 0 to 1, so it can stop, run
// backwards or change its aim at any moment; where two shots meet, the difference between them melts away.
import { T } from "./engine.js";
const V3 = T.Vector3, { PI, min, max, abs, cos, sin, hypot, sqrt, exp, atan2, tan } = Math, rad = PI / 180;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI));
/** Rises from 0 to 1 between a and b, with no jolt at either end. */
export const ramp = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * k * (k * (k * 6 - 15) + 10); };
const dolly = (k) => ramp(0, 1, clamp(k) ** 0.8); // sets off briskly, arrives slowly
const v = (a) => new V3(...a);

/** Something that follows its goal like a well damped door. */
class Follow {
  constructor(x, time = 0.25) { this.x = this.goal = x; this.v = 0; this.time = time; }
  step(dt) { const w = 2 / this.time, d = this.x - this.goal, e = exp(-w * dt), q = (this.v + w * d) * dt; this.v = (this.v - w * q) * e; this.x = this.goal + (d + q) * e; if (abs(d) < 1e-5 && abs(this.v) < 1e-5) { this.x = this.goal; this.v = 0; } return this.x; }
  set(x) { this.x = this.goal = x; this.v = 0; }
  get busy() { return abs(this.x - this.goal) > 1e-4 || abs(this.v) > 1e-4; }
}

/* ---- the way there: a rubber band laid round the piece, pushed off the furniture and the walls ---- */
const ROOM = { lo: [6.75, 0.32, 0.34], hi: [15.05, 6.7, 3.5] };
function band(a, b, middle, boxes, rise, walls = ROOM) {
  const n = 34, A = a.clone().sub(middle), B = b.clone().sub(middle), ta = atan2(A.y, A.x), d = wrap(atan2(B.y, B.x) - ta), ra = hypot(A.x, A.y), rb = hypot(B.x, B.y), p = [];
  for (let i = 0; i < n; i++) { const k = i / (n - 1), t = ta + d * k, r = mix(ra, rb, k); p.push(new V3(middle.x + cos(t) * r, middle.y + sin(t) * r, mix(a.z, b.z, k) + rise * sin(PI * k))); }
  const goal = p.map((q) => q.clone()), last = n - 1;
  for (let round = 0; round < 70; round++) {
    for (let i = 1; i < last; i++) {
      const q = p[i], k = i / last, free = ramp(0.45, 0.7, k); // the room is gone in the second half, and with it whatever could be hit
      q.x += (p[i - 1].x + p[i + 1].x - 2 * q.x) * 0.36 + (goal[i].x - q.x) * 0.03; q.y += (p[i - 1].y + p[i + 1].y - 2 * q.y) * 0.36 + (goal[i].y - q.y) * 0.03; q.z += (p[i - 1].z + p[i + 1].z - 2 * q.z) * 0.36 + (goal[i].z - q.z) * 0.03;
      if (free >= 1) continue;
      for (const o of boxes) { // push out of a box by the shortest way: sideways or over it
        const c = cos(o.turn), s = sin(o.turn), dx = q.x - o.x, dy = q.y - o.y, lx = dx * c + dy * s, ly = -dx * s + dy * c, m = 0.34, ox = o.hx + m - abs(lx), oy = o.hy + m - abs(ly), oz = o.top + 0.28 - q.z;
        if (ox <= 0 || oy <= 0 || oz <= 0) continue; const w = (1 - free) * 0.5;
        if (oz < min(ox, oy) * 1.3) q.z += oz * w; else if (ox < oy) { const g = (lx < 0 ? -1 : 1) * ox * w; q.x += g * c; q.y += g * s; } else { const g = (ly < 0 ? -1 : 1) * oy * w; q.x -= g * s; q.y += g * c; }
      }
      const keep = 1 - free; for (const [ax, j] of [["x", 0], ["y", 1], ["z", 2]]) { const was = q[ax]; q[ax] = mix(was, clamp(was, walls.lo[j], walls.hi[j]), keep); }
    }
  }
  const at = [0]; for (let i = 1; i < n; i++) at.push(at[i - 1] + p[i].distanceTo(p[i - 1])); const len = at[last] || 1;
  return (k) => { const s = clamp(k) * len; let i = 1; while (i < last && at[i] < s) i++; const f = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1)), P = (j) => p[clamp(j, 0, last)], [a0, a1, a2, a3] = [P(i - 2), P(i - 1), P(i), P(i + 1)];
    const c = (x) => { const q0 = a0[x], q1 = a1[x], q2 = a2[x], q3 = a3[x]; return q1 + 0.5 * f * (q2 - q0 + f * (2 * q0 - 5 * q1 + 4 * q2 - q3 + f * (3 * (q1 - q2) + q3 - q0))); }; return new V3(c("x"), c("y"), c("z")); };
}
const spline = (list, s) => { const n = list.length - 1, i = clamp(Math.floor(s), 0, n - 1), f = s - i, P = (j) => list[clamp(j, 0, n)], [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; return a.map((_, x) => b[x] + 0.5 * f * (c[x] - a[x] + f * (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x] + f * (3 * (b[x] - c[x]) + d[x] - a[x])))); };

/* ---- how each kind of piece is presented ---- */
// face: how far it turns away from the camera; pitch: how high the camera stands; swing: how far the camera walks round it; rise: height of the arc
export const KINDS = {
  chair: { face: -34, pitch: 9, swing: 34, rise: -0.25, fov: 24, arch: [0.54, 1.15], time: 3.4 },
  pouf: { face: 28, pitch: 17, swing: -30, rise: 0.1, fov: 23, arch: [0.42, 0.8], time: 3.1 },
  sofa: { face: -22, pitch: 10, swing: 42, rise: 0.1, fov: 22, arch: [1.3, 1.5], time: 3.8 },
  table: { face: 24, pitch: 24, swing: 48, rise: 0.75, fov: 24, arch: [0.6, 1.0], time: 3.4 },
  side: { face: 20, pitch: 15, swing: -36, rise: 0.3, fov: 23, arch: [0.27, 0.55], time: 3.2 },
  lamp: { face: 14, pitch: 3, swing: -28, rise: -0.2, fov: 23, arch: [0.56, 0.62], time: 3.6, dim: 0.42, page: 0.34 },
  carpet: { face: 8, pitch: 62, swing: 22, rise: 1.0, fov: 25, arch: [0, 3], time: 3.8 },
  picture: { face: 0, pitch: 0, swing: 0, rise: 0, fov: 21, arch: [0, 1], time: 3.2 },
  // the kinds of the other rooms
  wall: { face: 0, pitch: 2, swing: 12, rise: 0, fov: 21, arch: [0, 1], time: 3.2, fill: 0.7 }, // a clock, a bracket, a looking-glass
  chandelier: { face: 18, pitch: -7, swing: 26, rise: -0.3, fov: 25, arch: [0, 1], time: 3.6, dim: 0.42, page: 0.34, air: 0.9 }, // hangs in the studio as it hangs in the room
  sconce: { face: 0, pitch: 0, swing: 10, rise: 0, fov: 21, arch: [0, 1], time: 3.2, dim: 0.5, page: 0.4, fill: 0.7 },
  desk: { face: 26, pitch: 14, swing: 44, rise: 0.5, fov: 24, arch: [0.9, 1.1], time: 3.4 },
  cabinet: { face: 26, pitch: 6, swing: 30, rise: 0.1, fov: 24, arch: [0.9, 1.4], time: 3.4 },
  bed: { face: -26, pitch: 15, swing: 40, rise: 0.6, fov: 24, arch: [1.4, 1.5], time: 3.8 },
  object: { face: 22, pitch: 12, swing: -28, rise: 0.2, fov: 22, arch: [0.3, 0.4], time: 3.2 },
};
/* ---- three ways for the room to give way; the owner chooses ---- */
export const WAYS = {
  drawing: { width: 0.34, ink: 1, rim: 2.2, dim: 0 }, // the room turns back into the architect's drawing
  light: { width: 3.4, ink: 0, rim: 0, dim: 0 }, // daylight floods it until only ivory is left
  stage: { width: 1.1, ink: 0, rim: 0, dim: 1 }, // the house lights go down first
};

export class Director {
  constructor(engine, { stations, door, kinds, calm = false, on = () => {} }) {
    Object.assign(this, { e: engine, stations, door, kinds, calm, on, way: "drawing", mode: "wait", id: null, t: 0, dir: 0, speed: 0, clock: 0 });
    this.rail = new Follow(0, 0.7); this.yaw = new Follow(0, 0.22); this.tilt = new Follow(0, 0.22); this.px = new Follow(0, 0.5); this.py = new Follow(0, 0.5); this.eve = new Follow(0, 0.9);
    this.turn = new Follow(0, 0.24); this.pitch = new Follow(0, 0.24); this.zoom = new Follow(1, 0.3); this.near = new Follow(0, 0.62); this.spot = null; // `near` = how far the camera has gone from the whole piece to one detail
    this.hover = null; this.glow = {}; this.safe = { l: 0, t: 0, r: innerWidth, b: innerHeight }; this.frame = null; this.shift = 0; this.finish = {};
    this.need = true; this.melt = null; this.last = null; this.dusk = 0; this.veil = new Follow(0, 0.22); // for visitors who asked for less motion
  }
  get pieces() { return this.e.pieces; }

  /* ---- cameras ---- */
  lens(mm) { const a = innerWidth / innerHeight, wide = 2 * Math.atan(18 / mm / a) / rad; return a > 1 ? min(wide, 66) : clamp(wide, 46, 60); }
  roomCam(s = this.rail.x, free = 1, st = this.stations) {
    const p = v(spline(st.map((q) => q.p), s)), l = v(spline(st.map((q) => q.l), s)), f = spline(st.map((q) => [q.f]), s)[0], d = l.clone().sub(p), r = d.length(), yaw = atan2(d.y, d.x) + (this.yaw.x + this.px.x * 0.02) * free, el = clamp(Math.asin(d.z / r) + (this.tilt.x + this.py.x * 0.012) * free, -0.62, 0.62);
    const side = new V3(sin(yaw), -cos(yaw), 0); p.addScaledVector(side, this.px.x * 0.05 * free); p.z += this.py.x * 0.025 * free;
    return { p, l: new V3(p.x + cos(yaw) * cos(el) * r, p.y + sin(yaw) * cos(el) * r, p.z + sin(el) * r), f: this.lens(f), sx: 0, sy: this.frameShift() };
  }
  frameShift() { const F = this.room; return F ? 1 - (F.t + F.b) / innerHeight : 0; } // the picture's middle, not the window's
  /** Where the camera stands to show a piece, and how the piece is turned. `free` = with what the visitor changed by hand. */
  studioCam(id, heading, free = 1) {
    const P = this.pieces.get(id), K = KINDS[this.kinds[P.line].kind], own = this.kinds[P.line], S = this.safe, W = innerWidth, H = innerHeight, near = this.near.x * free, spot = this.spot;
    const base = P.hang ? P.home : heading / 1 - PI / 2 + (own.face ?? K.face) * rad, turn0 = P.hang ? P.homeTurn : base, narrow = W < 760;
    let yaw = this.turn.x * free, pitch = (own.pitch ?? K.pitch) * rad + this.pitch.x * free, turn = turn0 + (P.hang ? 0 : yaw), head = heading - (P.hang ? yaw : 0);
    if (near > 0 && spot) { turn = mix(turn, turn0 + (P.hang ? 0 : wrap(spot.turn * rad - (own.face ?? K.face) * rad) + yaw), near); pitch = mix(pitch, spot.pitch * rad + this.pitch.x * free, near); if (P.hang) head = heading - mix(yaw, yaw + (spot.turn || 0) * rad, near); }
    pitch = clamp(pitch, P.hang ? -0.5 : own.kind === "carpet" ? 0.3 : 0.015, 1.4);
    const at = P.hang ? v(this.home(id).at) : v([P.homeAt.x, P.homeAt.y, P.room ? P.homeAt.z : 0]), c = cos(turn), s = sin(turn), world = (q) => new V3(at.x + q[0] * c - q[1] * s, at.y + q[0] * s + q[1] * c, at.z + q[2]);
    const fov = K.fov * (narrow ? 1.25 : 1), th = tan((fov * rad) / 2), ta = (th * W) / H, dir = new V3(cos(pitch) * cos(head), cos(pitch) * sin(head), -sin(pitch)), right = new V3(sin(head), -cos(head), 0), up = right.clone().cross(dir);
    // far enough for the whole piece, seen at its first angle, to fit into the free part of the window
    const hw = ((S.r - S.l) / W) * ta * (own.fill ?? K.fill ?? 0.78), hh = ((S.b - S.t) / H) * th * (own.fill ?? K.fill ?? 0.78), mid = [0, 0, (P.lo[2] + P.hi[2]) / 2]; if (P.hang) mid[1] = 0;
    const c0 = cos(turn0), s0 = sin(turn0); let far = 0.5; const need = (x, y, z) => { const wx = x * c0 - y * s0, wy = x * s0 + y * c0, q = new V3(wx, wy, z - mid[2]), a = abs(q.dot(right)), b = abs(q.dot(up)), d = q.dot(dir); far = max(far, a / hw - d, b / hh - d); };
    for (const x of [P.lo[0], P.hi[0]]) for (const y of [P.lo[1], P.hi[1]]) for (const z of [P.lo[2], P.hi[2]]) need(x, y, z);
    let dist = far * (free ? this.zoom.x : 1), aim = world(mid); if (near > 0 && spot) { aim = aim.lerp(world(spot.at ?? mid), near); dist = mix(dist, (spot.dist ?? far) * (narrow && spot.dist ? 1.35 : 1) * (free ? this.zoom.x : 1), near); }
    const p = aim.clone().addScaledVector(dir, -dist); if (!P.hang && P.stands !== "ceiling") p.z = max(p.z, 0.06);
    const A = own.arch ?? K.arch, top = aim.z - A[1] * tan(pitch) + (dist + A[1]) * th * 0.8, R = min(A[0], top), shape = [A[0] ? R : 0, max(0, top - R), A[1]]; // the niche ends just below the header, whatever the window's shape
    return { shape, p, l: aim, f: fov, sx: (S.l + S.r) / W - 1, sy: 1 - (S.t + S.b) / H, turn, dist, far };
  }
  home(id) { const P = this.pieces.get(id); return { at: [P.homeAt.x, P.homeAt.y, P.homeAt.z], turn: P.homeTurn }; }
  /** What the camera must not walk through; rooms: only what stands in these. */
  boxes(but, rooms = [this.at]) { const out = []; for (const [id, P] of this.pieces) { if (id === but || P.hang || P.hi[2] < 0.1 || !rooms.includes(P.room || "living") || P.stands === "ceiling" || P.homeAt.z > 0.2) continue; out.push({ x: P.homeAt.x, y: P.homeAt.y, turn: P.homeTurn, hx: (P.hi[0] - P.lo[0]) / 2, hy: (P.hi[1] - P.lo[1]) / 2, top: P.hi[2] }); } return out; }

  /* ---- shots ---- */
  ready() { for (const P of this.pieces.values()) { if (P.homeAt) continue; P.homeAt = P.pos.clone(); P.homeTurn = P.turn; this.glow[P.id] = new Follow(0, 0.18); } this.need = true; }
  /** The room in which the camera stands. */
  at = "living"; walls = ROOM;
  /** Through the door into the next room: W.cam(t) gives the view, W.step(t) moves the door, W.end(on) puts the visitor into the room where the way ended. */
  walk(W) { this.keep(0.5); this.walking = W; this.mode = "walk"; this.id = null; this.t = 0; this.dir = 1; this.speed = 0; this.time = this.calm ? 0.7 : W.time; this.say(); }
  /** While walking: turn round, or go on after all. */
  turnRound() { if (this.mode !== "walk") return; this.dir = -this.dir || 1; this.need = true; }
  arrive(on) { const W = this.walking; this.walking = null; this.mode = "room"; this.t = 0; W.end(on); this.keep(0.45); }
  enter(quick) { this.mode = "enter"; this.t = 0; this.dir = 1; this.time = quick || this.calm ? 0.9 : 4.6; this.quick = quick || this.calm; this.speed = 0; this.say(); }
  /** Fly to a piece: from the room, or from another piece through the drawing. */
  select(id, spot = null) {
    const P = this.pieces.get(id); if (!P || (this.mode === "object" && this.id === id && this.dir >= 0)) return; const from = this.mode, was = this.id, K = KINDS[this.kinds[P.line].kind];
    const under = from === "cross" || this.dir < 0 || this.t < 0.97, lit = this.last?.heading ?? this.heading; this.keep(); if (from !== "object" && from !== "cross") this.start = this.roomCam();
    const c = new V3((P.lo[0] + P.hi[0]) / 2, (P.lo[1] + P.hi[1]) / 2, 0).applyAxisAngle(new V3(0, 0, 1), P.homeTurn).add(P.homeAt); c.z += (P.lo[2] + P.hi[2]) / 2;
    const now = this.last?.cam ?? this.start, a = this.start.p, side = this.kinds[P.line].swing ?? K.swing, head = P.hang ? P.homeTurn + PI / 2 : atan2(c.y - a.y, c.x - a.x) + side * rad;
    for (const f of [this.turn, this.pitch, this.near]) f.set(0); this.zoom.set(1); this.spot = null; this.id = id; this.heading = head; const b = this.studioCam(id, head, 0), boxes = this.boxes(id);
    this.path = band(a, b.p, c, boxes, K.rise, this.walls); this.middle = c; this.time = this.calm ? 0.7 : K.time; this.dir = 1; this.speed = 0;
    // from a piece that stands in its studio, or nearly so, straight to the next one; early in a flight the room is still there and the camera only changes its aim
    if ((from === "cross" || (from === "object" && this.t > 0.3)) && was && was !== id && !this.calm) { this.cross = { from: was, heading: lit, shape: this.last?.shape, path: band(now.p, b.p, c.clone().lerp(this.pieces.get(was).homeAt, 0.5), [], 0.5), look: now.l.clone(), f: now.f, sx: now.sx, sy: now.sy, turn: this.last.turn[was] ?? this.pieces.get(was).homeTurn, t: 0 }; this.mode = "cross"; this.t = 0; this.time = 3.2; if (!under) this.melt = null; } else { this.mode = "object"; if (from !== "object") this.t = 0; else if (this.calm) this.t = 0.5; }
    this.first = spot; this.say();
  }
  back() {
    if (this.mode === "cross") { this.keep(); this.mode = "object"; this.t = 0.62; this.cross = null; }
    if (this.mode !== "object") return; this.dir = -1; this.near.goal = 0; this.say();
  }
  /** The window has a new shape while a piece is open: the piece moves to its new place, and the way home ends where the room now stands. */
  reframe() {
    if ((this.mode !== "object" && this.mode !== "cross") || !this.start) return; const P = this.pieces.get(this.id); this.keep(0.5); this.start = this.roomCam();
    this.path = band(this.start.p, this.studioCam(this.id, this.heading, 0).p, this.middle, this.boxes(this.id), KINDS[this.kinds[P.line].kind].rise, this.walls);
  }
  /** Go to one detail of the piece, or back to the whole. */
  detail(spot) { if (spot) { this.spot = this.near.x > 0.02 && this.spot ? spot : spot; if (this.near.x > 0.4) this.keep(); this.near.goal = 1; } else this.near.goal = 0; this.turn.goal = 0; this.pitch.goal = 0; this.zoom.goal = 1; if (this.calm) { for (const f of [this.near, this.turn, this.pitch, this.zoom]) f.set(f.goal); this.blink(); } this.need = true; }
  blink() { this.veil.set(1); this.veil.goal = 0; }
  /** Remember the present picture; whatever comes next starts from it. */
  keep(time = 0.9) { if (this.last) { this.melt = { was: this.last, t: 0, time: this.calm ? 0.01 : time, d: null }; } this.need = true; }
  say() { this.need = true; if (this.mode === "wait" || this.warming) return; this.on({ mode: this.mode, id: this.id, t: this.t, dir: this.dir }); }
  go(s) { this.rail.goal = clamp(s, 0, this.stations.length - 1); this.yaw.goal = this.tilt.goal = 0; if (this.calm) { for (const f of [this.rail, this.yaw, this.tilt]) f.set(f.goal); this.blink(); } this.need = true; }

  /** Everything the picture needs, as numbers. */
  state() {
    const t = this.calm && this.mode !== "enter" ? (this.t < 0.5 ? 0 : 1) : this.t, W = WAYS[this.way], o = { cam: null, ink: 0, ivory: 0, arch: 0, open: 1, wave: -2, at: null, dim: 1, lens: 0, focus: 4, hold: {}, lit: {}, turn: {}, gone: false, frame: 1, side: 1, page: 1 };
    if (this.mode === "wait") { o.cam = { ...this.door }; o.frame = 0; o.open = 0; return o; }
    if (this.mode === "enter") {
      const a = this.door, b = this.roomCam(0, 0), k = this.quick ? 1 : ramp(0.06, 1, t ** 0.92), e = this.quick ? ramp(0, 1, t) : ramp(0.12, 0.62, t), p = this.quick ? b.p.clone() : new V3(mix(a.p.x, b.p.x, k), mix(a.p.y, b.p.y, k) + 0.12 * sin(PI * k), mix(a.p.z, b.p.z, k)), q = ramp(0.35, 1, t), dirA = a.l.clone().sub(a.p).normalize(), dirB = b.l.clone().sub(b.p).normalize();
      o.cam = { p, l: p.clone().addScaledVector(dirA.lerp(dirB, this.quick ? 1 : q).normalize(), 5), f: mix(a.f, b.f, this.quick ? 1 : ramp(0.2, 0.9, t)), sx: mix(a.sx, b.sx, this.quick ? 1 : e), sy: mix(a.sy, b.sy, this.quick ? 1 : e) }; o.frame = this.calm ? 1 : e; o.open = this.quick ? 1 : ramp(0, 0.16, t); return o;
    }
    if (this.mode === "room") { o.cam = this.roomCam(); return o; }
    if (this.mode === "walk") { this.walking.step(t); o.cam = this.walking.cam(t); return o; }
    const id = this.id, P = this.pieces.get(id), K = KINDS[this.kinds[P.line].kind], B = this.studioCam(id, this.heading, 1), C = this.studioCam(id, this.heading, 0);
    if (this.mode === "object") {
      const A = this.start, k = dolly(t / 0.96), hand = ramp(0.45, 1, t), p = this.path(k), la = A.l.clone().sub(A.p).setLength(A.p.distanceTo(this.middle)).add(A.p), l = la.lerp(this.middle, ramp(0, 0.4, t)).lerp(C.l, ramp(0.3, 0.92, t));
      p.add(B.p.clone().sub(C.p).multiplyScalar(hand)); l.add(B.l.clone().sub(C.l).multiplyScalar(hand));
      const f = exp(mix(Math.log(A.f), Math.log(B.f), ramp(0.12, 0.92, t))), s = ramp(0.3, 0.92, t); o.cam = { p, l, f, sx: mix(A.sx, B.sx, s), sy: mix(A.sy, B.sy, s) };
      const w = W.dim ? [0.3, 0.72] : W.ink ? [0.1, 0.6] : [0.12, 0.7], g = clamp((t - w[0]) / (w[1] - w[0]));
      o.wave = t <= w[0] ? -W.width * 1.2 - 0.6 : mix(-W.width * 1.2 - 0.6, 17 + W.width * 1.3, g ** (W.ink ? 1.7 : 1.3)); o.ivory = ramp(w[1] - 0.02, w[1] + 0.08, t); o.ink = W.ink * (1 - ramp(0.56, 0.86, t)); o.dim = W.dim ? mix(1, 0.03, ramp(0.04, 0.34, t)) : 1;
      o.hold[id] = 1; o.lit[id] = W.dim ? ramp(0.1, 0.42, t) : ramp(0.2, 0.64, t); o.turn[id] = P.homeTurn + wrap(C.turn - P.homeTurn) * ramp(0.26, 0.97, t) + wrap(B.turn - C.turn) * hand;
      o.page = mix(1, K.page ?? 1, ramp(0.56, 0.98, t)); o.arch = ramp(0.6, 1, t); o.gone = t > 0.87; o.lens = 0.5 * ramp(0.02, 0.24, t) * (1 - ramp(0.44, 0.7, t)); o.focus = p.distanceTo(this.middle); o.frame = 1 - ramp(0.02, 0.42, t); o.at = this.middle; o.key = o.lit[id]; o.heading = this.heading - (P.hang ? this.turn.x : 0); o.shape = C.shape;
      if (this.near.x > 0.01 && this.spot?.dist) { o.lens = max(o.lens, 0.26 * this.near.x * hand); o.focus = mix(o.focus, p.distanceTo(l), hand); }
      return o;
    }
    // from one piece to the next: the room is there again, but only as a drawing
    const X = this.cross, Q = this.pieces.get(X.from), k = dolly(t / 0.96), p = X.path(k), aim = this.middle, l = X.look.clone().lerp(aim, ramp(0.05, 0.55, t)).lerp(B.l, ramp(0.5, 0.95, t));
    o.cam = { p, l, f: mix(X.f, B.f, ramp(0, 1, t)) * (1 + 0.55 * sin(PI * ramp(0, 1, t))), sx: mix(X.sx, B.sx, ramp(0.2, 0.9, t)), sy: mix(X.sy, B.sy, ramp(0.2, 0.9, t)) };
    o.page = mix(1, KINDS[this.kinds[Q.line].kind].page ?? 1, 1 - ramp(0, 0.4, t)) * mix(1, K.page ?? 1, ramp(0.6, 0.98, t)); o.wave = 40; o.at = aim; o.ivory = 1; o.ink = ramp(0.02, 0.24, t) * (1 - ramp(0.66, 0.94, t)); o.gone = t > 0.95; o.frame = 0; o.arch = t < 0.3 ? 1 - ramp(0, 0.16, t) : ramp(0.72, 1, t); o.focus = 5;
    o.hold[X.from] = 1 - ramp(0.04, 0.36, t); o.lit[X.from] = t < 0.4 ? 1 : 0; o.turn[X.from] = X.turn + wrap(Q.homeTurn - X.turn) * ramp(0, 0.5, t); o.hold[id] = ramp(0.3, 0.62, t); o.lit[id] = t < 0.4 ? 0.001 : 1; o.turn[id] = P.homeTurn + wrap(B.turn - P.homeTurn) * ramp(0.34, 0.97, t); o.key = t < 0.4 ? o.hold[X.from] : o.hold[id]; const old = t < 0.33; o.heading = old ? X.heading : this.heading; o.shape = (old && X.shape) || C.shape; o.kind = old ? KINDS[this.kinds[Q.line].kind] : K; // lamps, their strength and the niche change while neither piece is to be seen
    return o;
  }

  /** One step of the clock. Returns what the engine should draw, or null if nothing moves. */
  tick(dt) {
    const F = [this.rail, this.yaw, this.tilt, this.px, this.py, this.eve, this.turn, this.pitch, this.zoom, this.near, this.veil, ...Object.values(this.glow)]; let busy = this.need || !!this.melt || this.dir !== 0; this.need = false;
    for (const f of F) { if (f.busy) { f.step(dt); busy = true; } }
    if (this.eve.goal !== this.dusk) { const on = (this.dusk = this.eve.goal) > 0.5; this.e.lamps.forEach((l, i) => l.press(on, this.calm ? 0 : (on ? 0.55 : 0.1) + i * 0.42)); }
    if (this.e.cloth?.step(dt)) busy = true;
    for (const l of this.e.lamps) if (l.busy || l.eve !== this.eve.x) { l.eve = this.eve.x; l.step(this.calm ? 9 : dt, ramp(0, 1, this.eve.x)); busy = true; }
    if (this.dir) { // time itself starts and stops gently, also when it turns round in the middle of a shot
      const goal = this.dir / (this.time * (this.dir < 0 && this.mode === "object" ? 0.78 : 1)); this.speed += (goal - this.speed) * (1 - exp(-dt / 0.11)); this.t += this.speed * dt * (this.rush || 1);
      if (this.t >= 1 && this.dir > 0) { this.t = 1; this.dir = 0; this.speed = 0; this.rush = 1; if (this.mode === "enter") { this.mode = "room"; this.t = 0; } if (this.mode === "walk") this.arrive(true); if (this.mode === "cross") { this.mode = "object"; this.cross = null; } if (this.first) { this.detail(this.first); this.first = null; } this.say(); }
      else if (this.t <= 0 && this.dir < 0) { this.t = 0; this.dir = 0; this.speed = 0; if (this.mode === "walk") this.arrive(false); this.mode = "room"; this.id = null; for (const f of [this.turn, this.pitch, this.near]) f.set(0); this.zoom.set(1); this.say(); }
    }
    if (!busy) return null;
    const o = this.state(); if (this.melt) this.soften(o, dt); this.last = o;
    for (const [id, P] of this.pieces) { const a = o.turn[id] ?? P.homeTurn; if (abs(a - P.turn) > 1e-6) this.e.place(id, null, a); }
    return this.picture(o);
  }
  soften(o, dt) {
    const m = this.melt, w = m.was; m.t += dt; const k = 1 - ramp(0, 1, m.t / m.time); if (k <= 0) { this.melt = null; return; }
    if (!m.d) { const d = (a, b) => a - b; m.d = { p: w.cam.p.clone().sub(o.cam.p), l: w.cam.l.clone().sub(o.cam.l), f: d(w.cam.f, o.cam.f), sx: d(w.cam.sx, o.cam.sx), sy: d(w.cam.sy, o.cam.sy), n: {} }; for (const q of ["ink", "ivory", "arch", "dim", "lens", "frame", "focus", "page"]) m.d.n[q] = d(w[q], o[q]); m.d.turn = {}; for (const id of new Set([...Object.keys(w.turn), ...Object.keys(o.turn)])) { const h = this.pieces.get(id).homeTurn; m.d.turn[id] = wrap((w.turn[id] ?? h) - (o.turn[id] ?? h)); } m.d.hold = {}; for (const id of new Set([...Object.keys(w.hold), ...Object.keys(o.hold)])) m.d.hold[id] = (w.hold[id] ?? 0) - (o.hold[id] ?? 0); m.d.lit = {}; for (const id of new Set([...Object.keys(w.lit), ...Object.keys(o.lit)])) m.d.lit[id] = (w.lit[id] ?? 0) - (o.lit[id] ?? 0);
      m.d.key = (w.key ?? 1) - (o.key ?? 1); m.d.heading = w.heading != null && o.heading != null ? wrap(w.heading - o.heading) : 0; if (w.at && o.at) { m.d.at = w.at.clone().sub(o.at); m.d.wave = w.wave - o.wave; } }
    const d = m.d; o.cam.p.addScaledVector(d.p, k); o.cam.l.addScaledVector(d.l, k); o.cam.f += d.f * k; o.cam.sx += d.sx * k; o.cam.sy += d.sy * k; for (const q in d.n) o[q] += d.n[q] * k;
    for (const id in d.turn) o.turn[id] = (o.turn[id] ?? this.pieces.get(id).homeTurn) + d.turn[id] * k; for (const id in d.hold) o.hold[id] = clamp((o.hold[id] ?? 0) + d.hold[id] * k); for (const id in d.lit) if (d.lit[id]) o.lit[id] = clamp((o.lit[id] ?? 0) + d.lit[id] * k);
    if (o.key != null) o.key += d.key * k; if (o.heading != null) o.heading += d.heading * k; if (d.at && o.at) { o.at = o.at.clone().addScaledVector(d.at, k); o.wave += d.wave * k; }
    if (k > 0.02) o.gone = o.gone && w.gone;
  }
  picture(o) {
    const c = o.cam, W = WAYS[this.way], eve = ramp(0, 1, this.eve.x), id = this.id, P = id && this.pieces.get(id), K = P && (o.kind ?? KINDS[this.kinds[P.line].kind]), low = ramp(0, 0.55, this.eve.x), R = this.room, S = this.small, glow = {};
    for (const q in this.glow) glow[q] = this.glow[q].x * (1 - 0.9 * (o.lit[q] || 0));
    const show = {}; for (const [q] of this.pieces) show[q] = !(o.gone && (o.hold[q] || 0) <= 0.001);
    // the picture's edge: first an arched opening on the ivory page, then a frame, then nothing
    let frame = null; if (R && this.mode !== "object" && this.mode !== "cross") { const k = o.frame, f = (a) => mix(S[a], R[a], k), half = (S.r - S.l) / 2; frame = { l: f("l"), t: f("t"), r: f("r"), b: f("b"), round: mix(half, 0, ramp(0.1, 1, k)), k: 1 }; } else if (R) { const g = 1 - clamp(o.frame), far = 170 * g; frame = g < 0.99 ? { l: R.l - far, t: R.t - far, r: R.r + far, b: R.b + far, round: 0, k: 1 } : null; } // the frame opens beyond the window
    const fade = (1 - this.veil.x) * (!this.calm || !this.dir ? 1 : this.mode === "enter" ? this.t : abs(2 * this.t - 1));
    const ground = P?.room && !P.hang && o.ivory > 0.5 ? (P.stands === "ceiling" ? P.homeAt.z + P.lo[2] - (K.air || 0.9) : P.homeAt.z) : 0;
    return {
      ground, fade, pos: c.p, look: c.l, fov: c.f, shift: [c.sx, c.sy], moved: true, time: this.clock, day: 1 - eve, eve, sun: { k: 1 - low, el: mix(29, 7, low) * rad, az: mix(20, 34, low) * rad, color: [1, mix(0.89, 0.6, low), mix(0.74, 0.3, low)] },
      ivory: o.ivory, page: o.page, ink: o.ink, rim: W.rim, dim: o.dim, gone: o.gone, waves: o.at ? [{ at: o.at, r: o.wave, width: W.width, side: 1 }] : [], shown: (q) => show[q], lit: o.lit, hold: o.hold, glowing: glow, open: o.open,
      stage: P ? { heading: o.heading ?? this.heading, arch: o.arch * (K.arch[0] ? 1 : 0), shape: o.shape ?? this.studioCam(id, this.heading, 0).shape, key: (o.key ?? 1) * (K.dim ?? 1), lift: K.dim ?? 1, bulb: K.page ? ramp(0.66, 0.34, o.page) : 0 } : null, aperture: o.lens, focus: o.focus, gloss: mix(1, 0.7, o.ivory), frame,
    };
  }

  /* ---- the visitor's hand ---- */
  drag(dx, dy) {
    if (this.mode === "room" || this.mode === "enter") { const k = (this.last?.cam.f || 40) * rad / innerHeight; this.yaw.goal = clamp(this.yaw.goal + dx * k * 1.25, -1.5, 1.5); this.tilt.goal = clamp(this.tilt.goal + dy * k * 1.25, -0.4, 0.42); }
    else { const P = this.pieces.get(this.id); if (!P) return; const c = this.kinds[P.line].kind === "carpet"; this.turn.goal += dx * 0.0062; if (P.hang) this.turn.goal = clamp(this.turn.goal, -0.75, 0.75); this.pitch.goal = clamp(this.pitch.goal + dy * 0.0034, c ? -0.75 : -0.6, c ? 0.4 : 0.95); }
    this.need = true;
  }
  wheel(d) { if (this.mode === "room") this.rail.goal = clamp(this.rail.goal + d * 0.0016, 0, this.stations.length - 1); else if (this.mode === "object") this.zoom.goal = clamp(this.zoom.goal * exp(d * 0.0011), 0.42, 1.3); this.need = true; }
  pointer(x, y) { if (this.calm) return; this.px.goal = clamp((x / innerWidth) * 2 - 1, -1, 1); this.py.goal = clamp(1 - (y / innerHeight) * 2, -1, 1); this.need = this.need || this.mode === "room"; }
  /** Which piece lies under a point of the window. */
  pick(x, y) {
    const c = this.e.cam, o = c.matrixWorld, q = new V3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).applyMatrix4(c.projectionMatrixInverse).applyMatrix4(o), from = new V3().setFromMatrixPosition(o), d = q.sub(from).normalize(); let best = null, near = 1e9;
    for (const [id, P] of this.pieces) { if ((P.room || "living") !== this.at) continue; const m = P.group.matrixWorld.clone().invert(), a = from.clone().applyMatrix4(m), b = d.clone().transformDirection(m); let t0 = 0, t1 = 1e9; for (const [k, i] of [["x", 0], ["y", 1], ["z", 2]]) { const pad = 0.015, lo = P.lo[i] - pad, hi = P.hi[i] + pad, u = (lo - a[k]) / b[k], w = (hi - a[k]) / b[k]; t0 = max(t0, min(u, w)); t1 = min(t1, max(u, w)); } if (t0 < t1 && t0 < near && t0 > 0.05) { near = t0; best = id; } }
    return best;
  }
  /** Is this the shade of a lamp? Then a touch means the light, not the piece. */
  shade(x, y) { const id = this.pick(x, y), P = id && this.pieces.get(id); if (!P?.lamp) return null; const q = this.project(v(P.lamp.at)); return abs(q.y - y) < 0.24 * innerHeight / (q.z * tan((this.last?.cam.f || 40) * rad / 2)) / 2 + 10 ? P.lamp : null; }
  /** The nearest thing under a point of the window: one of the boxes, unless a piece stands before it. */
  hit(x, y, boxes) {
    const c = this.e.cam, o = c.matrixWorld, q = new V3((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5).applyMatrix4(c.projectionMatrixInverse).applyMatrix4(o), a = new V3().setFromMatrixPosition(o), b = q.sub(a).normalize(); let best = null, near = 1e9;
    const slab = (lo, hi, A, B) => { let t0 = 0.05, t1 = 1e9; for (const [k, i] of [["x", 0], ["y", 1], ["z", 2]]) { const u = (lo[i] - A[k]) / B[k], w = (hi[i] - A[k]) / B[k]; t0 = max(t0, min(u, w)); t1 = min(t1, max(u, w)); } return t0 < t1 ? t0 : 1e9; };
    for (const z of boxes) { const t = slab(z.lo, z.hi, a, b); if (t < near) { near = t; best = z; } } if (!best) return null; const id = this.pick(x, y); if (id) { const P = this.pieces.get(id), m = P.group.matrixWorld.clone().invert(); if (slab(P.lo, P.hi, a.clone().applyMatrix4(m), b.clone().transformDirection(m)) < near) return null; }
    return { ...best, p: a.addScaledVector(b, near) };
  }
  touch(id) { if (this.hover === id) return; this.hover = id; for (const q in this.glow) this.glow[q].goal = q === id ? 1 : 0; this.need = true; }
  /** A place in the room as a place in the window; z < 0 lies behind the camera. */
  project(p) { const q = p.clone().applyMatrix4(this.e.cam.matrixWorldInverse), z = -q.z; q.applyMatrix4(this.e.cam.projectionMatrix); return { x: (q.x * 0.5 + 0.5) * innerWidth, y: (0.5 - q.y * 0.5) * innerHeight, z }; }
  on3d(id, a) { return v(a).applyMatrix4(this.pieces.get(id).group.matrixWorld); }
}
