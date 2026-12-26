// Fabrics of the stock, tried on in a room: on the curtains, the sofa, a chair. The new cloth runs over the old one from the place that was touched.
// Pictures and sizes are those of the Atelier (../atelier/fabrics.js); nothing here says that anything is sewn to order.
import { T } from "./engine.js";
import * as S from "./shaders.js";
import { packed, bitmap, texture } from "../atelier/packs.js";
const V4 = T.Vector4, { min, max } = Math, u = (value) => ({ value }), ease = (k) => k * k * (3 - 2 * k);

export class Cloth {
  constructor(engine) { this.e = engine; this.slots = new Map(); this.cache = new Map(); this.waves = []; this.empty = null; }
  /** A thing that can be dressed. meshes: its parts; at: its middle; flip: its cloth is measured upwards. */
  add(key, meshes, { at, flip = false, far = 3 }) {
    this.empty ??= texture(T, Object.assign(document.createElement("canvas"), { width: 1, height: 1 }), { mips: false });
    const U = { uDyeA: u(this.empty), uDyeB: u(this.empty), uFabA: u(new V4()), uFabB: u(new V4()), uSpill: u(new V4(0, 0, 0, -1)), uGlint: u(0) }; this.slots.set(key, { key, meshes, at, flip, far, U, worn: null, made: null });
  }
  /** The surfaces that can change, translated by the graphics driver beforehand; only then do they take the place of the old ones. */
  async ready(keys = [...this.slots.keys()]) {
    const { e } = this, made = []; for (const k of keys) { const s = this.slots.get(k); if (!s || s.made) continue; s.made = new Map();
      for (const o of s.meshes) { const was = o.material; let m = s.made.get(was); if (!m) { m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: { ...was.defines, CLOTH: 1, ...(o.geometry.attributes.uv ? { UV: 1 } : { UNCUT: 1 }) }, vertexShader: S.vertex, fragmentShader: S.fragment, uniforms: { ...was.uniforms, ...s.U, uWeave: e.U.uWeave }, side: was.side }); m.userData = was.userData; s.made.set(was, m); } made.push([o, m]); } }
    if (!made.length) return; const q = new T.Scene(); for (const [o, m] of made) q.add(new T.Mesh(o.geometry, m)); await e.gl.compileAsync(q, e.cam); for (const [o, m] of made) { o.material = m; o.userData.mats = [m]; } e.dirty = true;
  }
  /** The picture of a fabric; f: its line in fabrics.js, index: its number there. */
  picture(f, index, per) {
    let p = this.cache.get(f.id); if (!p) { p = packed("f", f.id, index, per).then((b) => bitmap(b, [0, 0, 512, 512])).then(([a]) => texture(T, a, { repeat: true, aniso: 8 })); p.catch(() => this.cache.delete(f.id)); this.cache.set(f.id, p); }
    if (this.cache.size > 24) for (const [k, old] of this.cache) if (k !== f.id && ![...this.slots.values()].some((s) => s.worn?.id === k)) { this.cache.delete(k); old.then((t) => t.dispose(), () => {}); break; } return p;
  }
  /** Dress some things in a fabric, or (f = null) in their own cloth again. from: where the hand was. */
  async wear(keys, f, index, per, from, calm) {
    const turn = (this.turn = (this.turn || 0) + 1), [tile] = await Promise.all([f ? this.picture(f, index, per) : null, this.ready(keys)]); if (turn !== this.turn) return false;
    const mine = []; for (const k of keys) { const s = this.slots.get(k); if (!s) continue; const w = this.waves.find((x) => x.s === s); if (w) this.end(w);
      const U = s.U, size = f?.t || [0.5, 0.5]; if (f) { U.uDyeB.value = tile; U.uFabB.value.set(size[0], size[1] * (s.flip ? -1 : 1), f.g ?? 0.3, f.y ? 1 : 0.5); } else U.uFabB.value.set(0, 1, 0, 0); s.next = f; const at = keys.length > 1 || !from ? from || s.at : from; U.uSpill.value.set(at.x, at.y, at.z, 0.0001); mine.push({ s, t: 0, far: s.far + (keys.length > 1 ? 6 : 0), time: calm ? 0.01 : keys.length > 1 ? 2.1 : 1.35 }); }
    this.waves.push(...mine); return true;
  }
  end(w) { const { U } = w.s; U.uDyeA.value = U.uDyeB.value; U.uFabA.value.copy(U.uFabB.value); U.uSpill.value.w = -1; U.uGlint.value = 0; w.s.worn = w.s.next; this.waves = this.waves.filter((x) => x !== w); }
  step(dt) { if (!this.waves.length) return false; for (const w of [...this.waves]) { w.t = min(1, w.t + dt / w.time); if (w.t >= 1) { this.end(w); continue; } const k = ease(w.t), { U } = w.s; U.uSpill.value.w = max(0.0001, k * w.far); U.uGlint.value = 1.1 * Math.sin(Math.PI * min(1, w.t * 1.05)); } return true; }
}
