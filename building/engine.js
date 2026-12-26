// The whole house on one engine: the living room's (../residence/engine.js), fed with pieces that bring their own surfaces along.
import { Engine, T, get, unpack, picture, flat } from "../residence/engine.js";
export { T, get, unpack, picture };
const V3 = T.Vector3, { cos, sin, max, min, hypot, tan, PI, abs } = Math, rad = PI / 180;

export class House extends Engine {
  constructor(canvas, { shared = "../residence/w/", base = "./" } = {}) { super(canvas, shared, true); this.D.HOUSE = 1; this.shared = shared; this.own = base; this.statics = []; this.tiles = {}; this.photos = {}; this.maps = {}; }

  /** What every picture needs: the film curve, the studio that shiny things mirror, the threads of cloth. */
  async open() {
    const at = (n) => this.shared + n, s = await get(at("scene.json"), "json"), U = this.U; this.info = { ...s, mats: {}, place: {} };
    U.uCode.value.set(s.light.k, s.light.scale); U.uCodeMap.value = s.light.flat; U.uMirLevels.value = s.rough;
    await Promise.all([this.film(at("grade.bin")), this.mirror(at("mirror-studio.bin")).then((t) => { U.uMirStudio.value = t; if (U.uMirDay.value === this.white) U.uMirDay.value = t; if (U.uMirEve.value === this.white) U.uMirEve.value = t; })]);
    picture(at("weave.webp"), { repeat: true }).then((t) => { U.uWeave.value = t; this.dirty = true; }).catch(() => {}); return this;
  }

  /** A piece from its file (or from the workshop, which hands over the numbers themselves). */
  piece(id, b) {
    const h = b.head; for (const r of h.runs) { const n = `${id}/${r.m}`; this.info.mats[n] = h.mats[r.m]; r.m = n; }
    this.info.place[id] = { at: [0, 0, 0], turn: 0 }; this.addPiece(id, b); const p = this.pieces.get(id); p.stands = h.stands || "floor"; p.hang = p.stands === "wall"; p.homeAt = p.pos.clone(); p.homeTurn = 0;
    if (id.startsWith("H-")) {
      for (const mesh of p.meshes) for (const m of mesh.userData.mats) m.defines.DIALIN = 1;
    }
    if (p.stands === "wall" || p.stands === "ceiling") this.place(id, new V3(0, 0, p.stands === "wall" ? 1.6 : 1.25 - p.lo[2]));
    return p;
  }
  /** Its pictures: wood, stone, patterned cloth, the shade it throws on the floor. */
  async dress(id, under) {
    const p = this.pieces.get(id), jobs = [];
    for (const m of new Set(p.meshes.flatMap((o) => o.userData.mats))) { const { tile, photo } = m.userData;
      if (tile) jobs.push((this.tiles[tile] ??= picture(`${this.own}t/${tile}.webp`, { srgb: true, repeat: true, max: 16 })).then((t) => { m.uniforms.uTile.value = t; }));
      if (photo) jobs.push((this.photos[photo] ??= picture(`${this.own}a/${photo}.webp`, { srgb: true, max: 16 })).then((t) => { m.uniforms.uPhoto.value = t; })); }
    const lit = p.meshes.flatMap((o) => o.userData.mats).filter((m) => m.userData.spread); if (lit.length && id !== "it") for (const [k, u] of [["", "uSpread"], ["-own", "uSpreadOwn"]]) jobs.push(picture(`${this.own}r/${id}${k}.webp`, { mips: false }).then((t) => { for (const m of lit) m.uniforms[u].value = t; }));
    if (under) jobs.push((typeof under === "string" ? picture(under, { mips: false }) : Promise.resolve(under)).then((t) => { p.under = t; }));
    await Promise.all(jobs); this.dirty = true; return p;
  }
  /** Towards the dark the page turns from ivory to charcoal, a little cooler than the lamps, so that their light looks warm against it. */
  night(k) { const p = this.paper, d = max(0, min(1, -Math.log(max(k, 0.02)) / 3.9)); return [p[0] * (1 - 0.06 * d), p[1] * (1 - 0.02 * d), p[2] * (1 + 0.24 * d)]; }
  draw(v) { if (this.paper) this.U.uPaper.value.set(...this.night(v.page ?? 1)); return super.draw(v); }
  /** The colour of the page on the screen, as the words behind it need it. */
  pageColour(k) { const keep = this.paper; this.paper = this.night(k); const c = this.page(k); this.paper = keep; return c; }
  drop(id) { const p = this.pieces.get(id); if (!p) return; this.scene.remove(p.group); const seen = new Set(); for (const o of p.meshes) { o.geometry.dispose(); for (const m of [...o.userData.mats, o.userData.depth, o.userData.ink]) if (m && !seen.has(m)) { seen.add(m); m.dispose(); } } p.under?.dispose?.(); this.pieces.delete(id); this.dirty = true; }

  /** One piece in the ivory studio, seen from `turn` and `pitch` degrees; safe: the free part of the window (shares of it). */
  pose(id, { turn = -28, pitch = 9, fov = 24, zoom = 1, fill = 0.8, aim = null, dist = null, safe = [0, 0, 1, 1], arch = null, bulb = 0, page = 1, key = 1, ivory = 1, dx = 0 } = {}) {
    const p = this.pieces.get(id), hang = p.hang, h = PI / 2 - (hang ? turn * rad : 0), yaw = hang ? 0 : turn * rad; if (p.turn !== yaw) this.place(id, null, yaw);
    const asp = this.CW / this.CH, th = tan((fov * rad) / 2), ta = th * asp, e = pitch * rad, dir = new V3(cos(e) * cos(h), cos(e) * sin(h), -sin(e)), right = new V3(sin(h), -cos(h), 0), up = right.clone().cross(dir), c = cos(yaw), s = sin(yaw), M = p.group.matrixWorld;
    const mid = new V3((p.lo[0] + p.hi[0]) / 2, (p.lo[1] + p.hi[1]) / 2, (p.lo[2] + p.hi[2]) / 2), w = safe[2] - safe[0], g = safe[3] - safe[1]; let far = 0.2;
    for (const x of [p.lo[0], p.hi[0]]) for (const y of [p.lo[1], p.hi[1]]) for (const z of [p.lo[2], p.hi[2]]) { const X = x - mid.x, Y = y - mid.y, q = new V3(X * c - Y * s, X * s + Y * c, z - mid.z), d = q.dot(dir); far = max(far, abs(q.dot(right)) / (ta * fill * w) - d, abs(q.dot(up)) / (th * fill * g) - d); }
    const at = aim ? new V3(...aim).applyMatrix4(M) : mid.applyMatrix4(M), D = (dist ?? far) * zoom, pos = at.clone().addScaledVector(dir, -D); if (!hang) pos.z = max(pos.z, 0.05);
    const size = [p.hi[0] - p.lo[0], p.hi[1] - p.lo[1], p.hi[2] - p.lo[2]], r = hypot(size[0], size[1]) / 2, A = arch ?? [min(max(r * 0.86, 0.10), 1.5), max(size[2] * 1.16, r * 0.9), max(r * 1.6, 0.35)];
    return { pos, look: at, fov, shift: [safe[0] + safe[2] - 1 + dx, 1 - safe[1] - safe[3]], moved: true, time: 0, day: 1, eve: 0, sun: { k: 0 }, ivory, page, ink: 0, dim: 1, gone: true, waves: [], shown: (q) => q === id, lit: { [id]: 1 }, hold: { [id]: 1 }, glowing: {}, open: 1,
      stage: { heading: h, arch: hang || p.stands === "ceiling" ? 0 : 1, shape: A, key, lift: key, bulb }, aperture: 0, focus: D, gloss: 0.7, frame: null, dist: D };
  }
}
