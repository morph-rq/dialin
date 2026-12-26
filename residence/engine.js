// Draws the residence: loads the baked room and pieces, lights them, and turns the room into a drawing and into the ivory studio.
// It knows nothing of clicks or prices; director.js tells it where the camera stands and what the light does.
import * as T from "../demo/lib/three.module.min.js";
import * as S from "./shaders.js";
import { Lamp } from "./lamps.js";
export { T };
const V3 = T.Vector3, V4 = T.Vector4, { cos, sin, max, min, round, PI, hypot } = Math, rad = PI / 180;

/* ---- files: small headers, deflated streams, differences instead of numbers (the other half is residence/web_pack.py) ---- */
/** A file. When the line drops it is asked for again: one lost file must not cost the whole room. */
export async function get(url, as, signal) { for (let n = 0; ; n++) try { const r = await fetch(url, { signal }); if (!r.ok) throw Object.assign(new Error(url + " " + r.status), { final: r.status < 500 && r.status !== 429 }); return await r[as](); } catch (e) { if (n > 3 || e.final || signal?.aborted) throw Object.assign(e, { lost: !e.final }); await new Promise((go) => { setTimeout(go, 500 * 2 ** n); addEventListener("online", go, { once: true }); }); } }
const inflate = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
export async function unpack(url, signal) {
  const b = await get(url, "arrayBuffer", signal), n = new DataView(b).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), out = {};
  await Promise.all(Object.entries(head.streams).map(async ([k, s]) => { out[k] = decode(await inflate(new Uint8Array(b, 4 + n + s.at, s.len)), s, head); }));
  return { head, ...out };
}
function decode(q, s, head) {
  const c = s.size;
  if (s.kind === "u16") { const n = q.length / c / 2, w = c === 3 ? 4 : c, o = new Uint16Array(n * w); for (let k = 0; k < c; k++) { let a = 0; for (let i = 0, l = k * n, h = (c + k) * n, j = k; i < n; i++, j += w) { const z = q[l + i] | (q[h + i] << 8); a = (a + ((z >>> 1) ^ -(z & 1))) & 65535; o[j] = a; } } return o; }
  if (s.kind === "u8") { const n = q.length / c, w = c === 3 ? 4 : c, o = new Uint8Array(n * w); for (let k = 0; k < c; k++) { let a = 0; for (let i = 0, l = k * n, j = k; i < n; i++, j += w) o[j] = a = (a + q[l + i]) & 255; } return o; }
  if (s.kind === "index") { const n = q.length / 3, o = head.points > 65535 ? new Uint32Array(n) : new Uint16Array(n); let top = 0; for (let i = 0; i < n; i++) { const v = top - (q[i] | (q[n + i] << 8) | (q[2 * n + i] << 16)); o[i] = v; if (v >= top) top = v + 1; } return o; }
  if (s.kind === "mirror") { const n = q.length / 4, o = new Uint32Array(n); for (let i = 0; i < n; i++) o[i] = q[i] | (q[n + i] << 8) | (q[2 * n + i] << 16) | (q[3 * n + i] << 24); return o; }
  return q;
}
export async function picture(url, { srgb = false, repeat = false, mips = true, max: aniso = 8 } = {}) {
  const t = new T.Texture(await createImageBitmap(await get(url, "blob"), { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" }));
  t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.wrapS = t.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  t.generateMipmaps = mips; t.minFilter = mips ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
export const flat = (r, g, b, srgb) => { const t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.needsUpdate = true; return t; };

export const QUALITY = [ // weak chip, normal, strong; face: points of the canvas per point of the page, dpr: points the room itself is drawn with while something moves, most: and never more than this many in all; still, calm: the same as soon as it stands still
  { name: "light", face: 2, dpr: 1, most: 2.1e6, still: 1.5, calm: 2.6e6, samples: 2, sun: 2048, key: 768, taps: 7, bloom: 3, glass: 0, lens: 5, step: 1.6, rest: 12 },
  { name: "normal", face: 2, dpr: 1.5, most: 4.5e6, still: 2, calm: 5.5e6, samples: 4, sun: 3072, key: 1024, taps: 10, bloom: 4, glass: 0.35, lens: 9, step: 1.3, rest: 24 },
  { name: "full", face: 2, dpr: 2, most: 8.5e6, still: 2, calm: 8.5e6, samples: 4, sun: 4096, key: 1536, taps: 14, bloom: 5, glass: 0.5, lens: 12, step: 1.0, rest: 40 },
];
const SUN = { az: 20 * rad, el: 29 * rad, power: 11, color: [1, 0.89, 0.74] };
const DOORS = { hall: { x: 6.4, side: -1 }, dining: { x: 15.4, side: 1 } }; // the arches to the neighbouring rooms: at y 0.8 to 2.7, up to 4 m high
const ROOM = { lo: [6.4, 0, 0], hi: [15.4, 7, 4.2], eye: [10.9, 3.3, 1.35] };

export class Engine {
  constructor(canvas, base = "w/", screenDepth = false) {
    this.canvas = canvas; this.base = base; this.pieces = new Map(); this.statics = []; this.level = 1; this.turned = new Set(); this.apart = new Set(); this.lamps = []; this.here = ROOM; // here: the walls between which the camera stands
    const gl = this.gl = new T.WebGLRenderer({ canvas, antialias: screenDepth && devicePixelRatio < 1.5, alpha: false, depth: screenDepth, stencil: false, powerPreference: "high-performance" });
    if (!gl.capabilities.isWebGL2 || !gl.extensions.has("EXT_color_buffer_float")) throw new Error("no float targets");
    gl.outputColorSpace = T.LinearSRGBColorSpace; gl.toneMapping = T.NoToneMapping; gl.autoClear = false; gl.info.autoReset = false; gl.debug.checkShaderErrors = !!new URLSearchParams(location.search).get("debug");
    const who = gl.getContext().getExtension("WEBGL_debug_renderer_info"), chip = who ? String(gl.getContext().getParameter(who.UNMASKED_RENDERER_WEBGL)) : ""; this.chip = chip; this.D = /Direct3D|D3D/.test(chip) ? { D3D: 1 } : {};
    this.scene = new T.Scene(); this.scene.matrixAutoUpdate = this.scene.matrixWorldAutoUpdate = false;
    this.cam = new T.PerspectiveCamera(45, 1, 0.06, 90); this.cam.up.set(0, 0, 1); this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false;
    const white = flat(255, 255, 255), grey = flat(128, 128, 200), one = new T.DataTexture(new Uint8Array(4 * 1).fill(255), 1, 1, T.RGBAFormat); one.needsUpdate = true;
    const u = (v) => ({ value: v });
    this.U = {
      uRes: u(new T.Vector2(1, 1)), uTime: u(0), uSeed: u(0), uPaper: u(new V3(0.8, 0.76, 0.68)), uGround: u(0), uBig: u(1), uCode: u(new T.Vector2(24, 9.9)), uCodeMap: u(5.9), uPixel: u(0.001),
      uMirDay: u(white), uMirEve: u(white), uMirStudio: u(white), uMirLevels: u([0, 0.12, 0.25, 0.42, 0.62, 0.85]),
      uSunDepth: u(white), uSunTest: u(null), uSunMat: u(new T.Matrix4()), uSunDir: u(new V3()), uSunCol: u(new V3()), uSunK: u(new V4(24, 20, 0.0157, 0.012)),
      uKeyDepth: u(white), uKeyTest: u(null), uKeyMat: u(new T.Matrix4()), uKeyDir: u(new V3(0, 0, -1)), uKeyCol: u(new V3()), uKeyK: u(new V4(4, 8, 0.34, 0.012)), uTaps: u(10),
      uStage: u(new V4()), uStageDir: u(new V4(0, 1, 1, 0)), uUnder: u(white), uUnderK: u(new V4(1, 1, 0, 0)), uGlass: u(one), uGlossy: u(0),
      uDay: u(1), uEve: u(0), uBoxLo: u(new V3(...ROOM.lo)), uBoxHi: u(new V3(...ROOM.hi)), uBoxAt: u(new V3(...ROOM.eye)), uRoomLum: u(new T.Vector2(0.4, 0.15)),
      uWave: u([new V4(0, 0, 0, 0), new V4(0, 0, 0, 0)]), uWaveK: u([new V3(0.3, 0, 1), new V3(0.3, 0, 1)]), uGold: u(new V3(0.86, 0.6, 0.27)), uInk: u(0), uFlip: u(0), uRim: u(2.2), uDim: u(1), uHold: u(0), uHero: u(new V4()), uHang: u(new V4()), uArch: u(new V3(0.66, 1.08, 1.25)), uPage: u(1), uLamp: u(new V4()),
      uWeave: u(grey), uParquet: u(grey), uViewDay: u(white), uViewEve: u(white), uIvory: u(0), uCut: u(new V4(0, 0, 0, -1)), uNear: u(0), uBound: u(new V4(-1e3, 1e3, -1e3, 1e3)), uUnproject: u(new T.Matrix4()),
      uLampAt: u([0, 1, 2].map(() => new V4(0, 0, 0, -99))), uLampNow: u([0, 1, 2].map(() => new V3())), uLampWas: u([0, 1, 2].map(() => new V3())), uOpenAir: u(new T.Vector2(0, 0)),
      uOrder: u(new V4()), uOrderK: u(new T.Vector2(0.1, 0)), uSide: u(0), uIsle: u(new V4()), uIsleK: u(0), uIris: u(new V4(0.5, 0.5, 1, 1)), uIrisK: u(new V3(2, 4, 0)),
    };
    this.white = white; this.black = flat(0, 0, 0); this.clear = one; this.dirty = true; this.rested = 0; this.frames = 0;
    this.quadScene = new T.Scene(); this.quadCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad = new T.Mesh(g); this.quad.frustumCulled = false; this.quadScene.add(this.quad);
    const pass = (f, uniforms, extra = {}) => new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S.quadVertex, fragmentShader: f, uniforms, depthTest: false, depthWrite: false, ...extra });
    const blend = { transparent: true, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor };
    this.P = {
      copy: pass(S.copyFragment, { uA: u(null), uMix: u(1) }, blend), bright: pass(S.brightFragment, { uA: u(null), uPx: u(new T.Vector2()), uK: u(new T.Vector2(1.5, 0)) }),
      down: pass(S.downFragment, { uA: u(null), uPx: u(new T.Vector2()) }), up: pass(S.upFragment, { uA: u(null), uPx: u(new T.Vector2()), uMix: u(0.6) }, blend),
      lens: pass(S.lensFragment, { uA: u(null), uPx: u(new T.Vector2()), uLens: u(new V4(3, 0, 10, 1.2)) }),
      final: pass(S.finalFragment, { uA: u(null), uB: u(null), uBloom: u(white), uLensed: u(white), uGrade: u(null), uPx: u(new T.Vector2()), uRes: u(new T.Vector2(1, 1)), uJit: u(new V3()), uCrisp: u(0), uGlow: u(0.06), uExposure: u(1), uPen: u(0), uInk: u(0), uUseLens: u(0), uSeed: this.U.uSeed, uDust: u(0),
        uInkCol: u(new V3(0.05, 0.043, 0.035)), uPaper: u(new V3()), uFrame: u(new V4(0, 0, 1e4, 1e4)), uFrameK: u(0), uFrameR: u(0), uOpen: u(1) }),
    };
    this.back = new T.Mesh(g, new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: this.D, vertexShader: S.backVertex, fragmentShader: S.backFragment, uniforms: this.U, depthWrite: false, depthFunc: T.LessEqualDepth }));
    this.back.frustumCulled = false; this.back.renderOrder = 8; this.back.matrixAutoUpdate = false; this.scene.add(this.back);
    const plain = () => { const u = new URL(location.href); u.searchParams.set("flat", ""); location.replace(u); }, hope = () => { this.patience = setTimeout(() => (document.hidden ? document.addEventListener("visibilitychange", hope, { once: true }) : plain()), 6000); };
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.lost = true; hope(); }); // the browser usually gives it back; if not, the room as a picture
    canvas.addEventListener("webglcontextrestored", () => { clearTimeout(this.patience); location.reload(); });
  }

  /* ---- loading ---- */
  async load(progress = () => {}) {
    const url = (n) => this.base + n, bodies = ["living-flat", "living-parts", "sides-flat", "sides-parts", "blockers"], done = { n: 0 };
    const info = this.info = await get(url("scene.json"), "json"), U = this.U, lines = Object.keys(info.place), total = bodies.length + lines.length + 7;
    const step = (p) => p.then((x) => { progress(++done.n / total); return x; });
    U.uCode.value.set(info.light.k, info.light.scale); U.uCodeMap.value = info.light.flat; U.uMirLevels.value = info.rough;
    const lumOf = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; U.uRoomLum.value.set(lumOf(info.room_day[0]) * 0.8, lumOf(info.room_eve[0]) * 0.8);
    const mirror = (k) => this.mirror(url(`mirror-${k}.bin`));
    this.photos = {}; this.maps = {};
    const grade = step(this.film(url("grade.bin")));
    // the maps of the day come with the room; tiles, pictures and the evening follow while people already look
    const lm = (n, k) => picture(url(`${n}-${k}.webp`), { max: 4 }).then((t) => { this.maps[`${n}-${k}`] = t; });
    const first = [grade, step(mirror("day")).then((t) => { U.uMirDay.value = t; }), step(mirror("studio")).then((t) => { U.uMirStudio.value = t; }), step(lm("living-flat", "day")), step(lm("sides-flat", "day")), step(lm("piece-L1295", "day")), step(picture(url("view-day.webp"))).then((t) => { U.uViewDay.value = t; })];
    const made = [...bodies.map((n) => step(unpack(url(n + ".bin"))).then((b) => this.addStatic(n, b))), ...lines.map((l) => step(unpack(url(`piece-${l}.bin`))).then((b) => this.addPiece(l, b)))];
    const small = get(url("small.json"), "json").then((o) => Promise.all(Object.entries(o).map(async ([n, data]) => [n, await picture(data, { srgb: true, max: 4 })]))).then(Object.fromEntries).catch(() => ({})); // carpet and paintings, small: something true to look at until the photographs arrive
    await Promise.all(first); await Promise.all(made); const soon = await small; for (const m of new Set(this.all().flatMap((o) => o.userData.mats || []))) if (soon[m.userData.photo]) m.uniforms.uPhoto.value = soon[m.userData.photo]; this.bindMaps(); const t0 = performance.now(); await this.prepare(); this.compiled = performance.now() - t0; this.dirty = this.sunDirty = true;
    this.lamps = ["F3-010", "F3-010-2"].filter((id) => this.pieces.has(id)).map((id, n) => { const p = this.pieces.get(id).pos, l = new Lamp({ id, at: [p.x, p.y, 1.675], k: 0.32 }, n, U); this.pieces.get(id).lamp = l; return l; });
    this.later = this.loadRest(url, mirror, lm).catch((e) => console.warn("later files:", e));
    return this;
  }
  /** What shiny things reflect: a view all round, blurred in steps. */
  async mirror(file) {
    const m = await unpack(file), s = m.head.streams, l0 = s.l0, t = new T.DataTexture(m.l0, l0.w, l0.h, T.RGBFormat, T.UnsignedInt101111Type); t.mipmaps = Object.keys(s).sort().map((k) => ({ data: m[k], width: s[k].w, height: s[k].h }));
    t.generateMipmaps = false; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t;
  }
  /** Blender's film curve as a table of colours. */
  async film(file) { const b = await get(file, "arrayBuffer"), t = new T.Data3DTexture(new Uint8Array(b), 32, 32, 32); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; this.P.final.uniforms.uGrade.value = t; this.gradeData = new Uint8Array(b); this.setPaper(); }
  async loadRest(url, mirror, lm) {
    const U = this.U, jobs = [], soft = (p) => p.catch((e) => console.warn("a picture did not arrive:", e));
    for (const m of new Set(this.all().flatMap((o) => o.userData.mats || []))) {
      if (m.userData.tile) jobs.push(soft(this.tile(url, m.userData.tile).then((t) => { m.uniforms.uTile.value = t; this.dirty = true; })));
      if (m.userData.photo) jobs.push(soft(this.photo(url, m.userData.photo).then((t) => { m.uniforms.uPhoto.value = t; this.dirty = true; })));
    }
    jobs.push(soft(picture(url("weave.webp"), { repeat: true }).then((t) => { U.uWeave.value = t; this.dirty = true; })), soft(picture(url("parquet.webp"), { repeat: true }).then((t) => { U.uParquet.value = t; this.dirty = true; })));
    await Promise.all(jobs); this.pictured = true;
    try { await Promise.all([lm("living-flat", "eve"), lm("sides-flat", "eve"), lm("piece-L1295", "eve"), lm("living-flat", "lamps"), lm("piece-L1295", "lamps"), mirror("eve").then((t) => { U.uMirEve.value = t; }), picture(url("view-eve.webp")).then((t) => { U.uViewEve.value = t; })]);
    this.bindMaps(); this.evening = true; this.dirty = true; this.onEvening?.(); } catch (e) { console.warn("no evening:", e); }
    await Promise.all([...this.pieces].map(([l, p]) => soft((async () => { if (!p.twin) { p.under = await picture(url(`piece-${l}-floor.webp`), { mips: false }); for (const q of this.pieces.values()) if (q.twin === l) q.under = p.under; } })())));
  }
  /** Let the graphics driver translate every surface before the first picture, on its own threads where the browser can. */
  async prepare() {
    const hidden = this.all().filter((o) => !o.visible); for (const o of hidden) o.visible = true;
    const jobs = [this.gl.compileAsync(this.scene, this.cam)], q = new T.Scene(), keep = this.quad.material; for (const m of Object.values(this.P)) { const o = new T.Mesh(this.quad.geometry, m); q.add(o); }
    for (const m of [this.statics[0].userData.depth, this.statics[0].userData.ink]) q.add(new T.Mesh(this.quad.geometry, m)); jobs.push(this.gl.compileAsync(q, this.quadCam)); for (const o of hidden) o.visible = false; this.quad.material = keep; await Promise.all(jobs);
  }
  tile(url, n) { this.tiles ??= {}; return (this.tiles[n] ??= picture(url(n + ".webp"), { srgb: true, repeat: true, max: 16 })); }
  photo(url, n) { return (this.photos[n] ??= picture(url(n + ".webp"), { srgb: true, max: 16 })); }
  /** What a target holds at a place (0..1 from the lower left); for tests. */
  probe(target, x, y, i = 0) { const f = target.textures[i].type === T.FloatType, b = f ? new Float32Array(4) : new Uint16Array(4); this.gl.readRenderTargetPixels(target, Math.floor(x * target.width), Math.floor(y * target.height), 1, 1, b, undefined, i); return [...b].map((v) => +(f ? v : T.DataUtils.fromHalfFloat(v)).toFixed(3)); }
  async sharpen(line) { // the carpet's full photograph, only when somebody looks at it
    if (line !== "L1295" || this.sharp) return; this.sharp = true; let t; try { t = await picture(this.base + "rug9-big.webp", { srgb: true, max: 16 }); } catch { this.sharp = false; return; }
    for (const o of this.pieces.get(line).meshes) if (o.material.userData.photo) { o.material.uniforms.uPhoto.value = t; this.dirty = true; }
  }
  all() { return [...this.statics, ...[...this.pieces.values()].flatMap((p) => p.meshes)]; }
  bindMaps() { for (const o of this.all()) { const n = o.userData.body, u = o.material.uniforms; if (u.uLDay) { u.uLDay.value = this.maps[n + "-day"] || this.white; u.uLEve.value = this.maps[n + "-eve"] || this.white; if (u.uLLamps) u.uLLamps.value = this.maps[n + "-lamps"] || this.black; } } }

  geometry(b, names) {
    const A = (d, n, norm = true, k = n) => { const a = new T.InterleavedBuffer(d, k); return new T.InterleavedBufferAttribute(a, n, 0, norm); }, g = {};
    g.position = A(b.pos, 3, true, 4); if (b.nor) g.nor = A(b.nor, 2); if (b.uv) g.uv = A(b.uv, 2); if (b.luv) g.luv = A(b.luv, 2);
    if (b[names[0]]) { g.day = A(b[names[0]], 3, true, 4); g.eve = A(b[names[1]], 3, true, 4); } if (names[2] && b[names[2]]) g.lamps = A(b[names[2]], 3, true, 4); if (b.open) g.open = A(b.open, 4); if (b.unit) g.unit = A(b.unit, 1); if (b.own) g.own = A(b.own, 3, true, 4); if (b.tint) g.tint = A(b.tint, 4);
    return { g, index: new T.BufferAttribute(b.index, 1) };
  }
  /** w: the room to which this belongs, with its own surfaces (w.info.mats) and its own light (w.U); nothing: the living room. */
  build(b, body, piece, names = ["day", "eve", "lamps"], w = this) {
    const { g, index } = this.geometry(b, names), h = b.head, lo = new V3(...h.streams.pos.lo), span = new V3(...h.streams.pos.span), out = [];
    const uvs = h.streams.uv && [...h.streams.uv.lo, ...h.streams.uv.span];
    const runs = []; for (const r of h.runs) { const l = runs[runs.length - 1]; if (l && l.m === r.m && l.g !== "floor" && r.g !== "floor" && (l.g === r.g || !(l.g.startsWith("leaf") || r.g.startsWith("leaf"))) && l.at + l.n === r.at) { l.n += r.n; l.lo = l.lo.map((v, i) => min(v, r.lo[i])); l.hi = l.hi.map((v, i) => max(v, r.hi[i])); } else runs.push({ ...r }); }
    for (const run of runs) { let first = null; for (const r of piece || body === "blockers" ? [run] : this.parts(b, run, lo, span)) {
      const geo = new T.BufferGeometry(); for (const k in g) geo.setAttribute(k, g[k]); geo.setIndex(index); geo.setDrawRange(r.at, r.n);
      const c = r.lo.map((v, i) => (v + r.hi[i]) / 2); geo.boundingSphere = new T.Sphere(new V3(...c), hypot(...r.lo.map((v, i) => r.hi[i] - v)) / 2 + 0.02);
      const m = first ? first.material : body === "blockers" ? this.plain() : this.surface(r.m, { lmap: !!g.luv, own: !!g.own, tint: !!g.tint, lamps: !!g.lamps || (!!g.luv && (w !== this || body === "living-flat" || body === "piece-L1295") && !this.info.nolamps), uv: !!g.uv && !(w.info.mats[r.m]?.t && !w.info.mats[r.m].u), piece, floor: r.g === "floor" }, w);
      if (!first) { m.uniforms.uLo = { value: lo }; m.uniforms.uSpan = { value: span }; if (uvs && m.uniforms.uUv) m.uniforms.uUv.value.set(...uvs); if (h.spread && m.uniforms.uSpreadAt) { const [x0, y0, x1, y1] = h.spread; m.uniforms.uSpreadAt.value.set(x0, y0, 1 / (x1 - x0), 1 / (y1 - y0)); } }
      const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; o.userData = { body, mat: r.m, group: r.g, mats: [m], depth: first?.userData.depth || this.depth(lo, span, piece, !!g.tint), ink: body === "blockers" ? null : first?.userData.ink || this.pen(lo, span, piece, !!g.tint) }; o.renderOrder = m.transparent ? 9 : (piece ? 0 : /^(wall|ceiling)$/.test(r.g) ? 2 : r.g === "floor" ? 3 : 1) + (body.startsWith("sides") ? 4 : 0); // near things first, the neighbouring rooms last: what is hidden is not worked out
      out.push(o); first ??= o;
    } }
    return out;
  }
  /** A long run of triangles falls into parts by place, about three metres each, so that what stands outside the picture need not be drawn. */
  parts(b, r, lo, span) {
    const L = [r.hi[0] - r.lo[0], r.hi[1] - r.lo[1]], nx = max(1, round(L[0] / 3)), ny = max(1, round(L[1] / 3)), N = nx * ny; if (r.n < 15000 || N < 2) return [r];
    const I = b.index.slice(r.at, r.at + r.n), P = b.pos, n = r.n / 3, cell = new Uint8Array(n), start = new Uint32Array(N + 1), at = (v, o, i) => min(o - 1, max(0, Math.floor(((P[4 * v + i] / 65535) * span.getComponent(i) + lo.getComponent(i) - r.lo[i]) / L[i] * o)));
    for (let t = 0; t < n; t++) { cell[t] = at(I[3 * t], nx, 0) + nx * at(I[3 * t], ny, 1); start[cell[t] + 1] += 3; }
    for (let c = 0; c < N; c++) start[c + 1] += start[c];
    const put = start.slice(), out = Array.from({ length: N }, (_, c) => ({ ...r, at: r.at + start[c], n: start[c + 1] - start[c], lo: [65535, 65535, 65535], hi: [0, 0, 0] }));
    for (let t = 0; t < n; t++) { const c = cell[t], o = out[c]; for (let k = 0; k < 3; k++) { const v = I[3 * t + k]; b.index[r.at + put[c]++] = v; for (let i = 0; i < 3; i++) { const x = P[4 * v + i]; if (x < o.lo[i]) o.lo[i] = x; if (x > o.hi[i]) o.hi[i] = x; } } }
    for (const o of out) for (const s of ["lo", "hi"]) o[s] = o[s].map((x, i) => (x / 65535) * span.getComponent(i) + lo.getComponent(i));
    return out.filter((o) => o.n);
  }
  addStatic(body, b) { for (const o of this.build(b, body)) { if (body === "blockers") { o.userData.only = "shadow"; o.visible = false; } this.statics.push(o); this.scene.add(o); } }
  /** w: the room it stands in, as in build(); room: that room's name; hang: it hangs on a wall. */
  addPiece(line, b, at = this.info.place[line], { w = this, room = null, hang = line.startsWith("L13"), id: own = line, more = [] } = {}) {
    const make = (id, names, m, twin) => {
      const group = new T.Group(); group.matrixAutoUpdate = false; const piece = { uIn: { value: 0 }, uGlow: { value: 0 }, uHold: { value: 0 }, uBulb: { value: 0 }, uBurn: { value: 0 }, uWarm: { value: 0 }, uCome: { value: new V4(0, 1, 1, 0) }, uAway: { value: 0 }, uOrder: { value: new V4() }, uOrderK: { value: new T.Vector2(0.1, 0) }, uSide: { value: 0 }, uRigObj: { value: new T.Matrix4() }, uStageRot: { value: new T.Matrix3() } };
      const meshes = this.build(b, "piece-" + line, piece, names, w); for (const o of meshes) { group.add(o); o.userData.id = id; o.userData.room = room; } group.visible = !room; this.scene.add(group);
      const lo = b.head.runs.reduce((a, r) => a.map((v, i) => min(v, r.lo[i])), [1e4, 1e4, 1e4]), hi = b.head.runs.reduce((a, r) => a.map((v, i) => max(v, r.hi[i])), [-1e4, -1e4, -1e4]);
      this.pieces.set(id, { id, line, twin, group, meshes, U: piece, home: m, turn: m.turn, pos: new V3(...m.at), lo, hi, floor: b.head.floor, hang, room, stands: b.head.stands || "floor", rot: 0, under: null }); this.place(id);
    };
    make(own, ["day", "eve", "lamps"], { at: at.at, turn: at.turn * rad }); more.forEach((m, i) => make(`${own}-${i + 2}`, ["day", "eve", "lamps"].map((k) => `${k}-${i + 1}`), { at: m.at, turn: m.turn * rad }, own));
    if (at.second) make(line + "-2", ["day-second", "eve-second", "lamps-second"], { at: at.second.at, turn: at.second.turn * rad }, line);
  }
  /** Put a piece somewhere: turned by `turn` radians at `pos`; scale: larger or smaller than it is, only on the way from one piece to the next. */
  place(id, pos, turn, scale) {
    const p = this.pieces.get(id); if (pos) p.pos.copy(pos); if (turn != null) p.turn = turn; const k = (p.scale = scale ?? p.scale ?? 1); this.turned.add(id);
    p.group.matrix.makeRotationZ(p.turn); if (k !== 1) p.group.matrix.multiply(new T.Matrix4().makeScale(k, k, k)); p.group.matrix.setPosition(p.pos); p.group.matrixWorldNeedsUpdate = true; p.group.updateMatrixWorld(true);
    const c = cos(p.turn), s = sin(p.turn); p.U.uStageRot.value.set(c, s, 0, -s, c, 0, 0, 0, 1);
  }

  /* ---- surfaces ---- */
  plain() { return new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S.depthVertex, fragmentShader: S.depthFragment, uniforms: {} }); }
  depth(lo, span, piece, away) { return new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: piece ? { PIECE: 1, ...(away ? { AWAY: 1 } : {}) } : {}, vertexShader: S.depthVertex, fragmentShader: S.depthFragment, uniforms: { uLo: { value: lo }, uSpan: { value: span }, ...(piece ? { uCome: piece.uCome, uAway: piece.uAway } : {}) }, side: T.DoubleSide }); }
  pen(lo, span, piece, away) { return new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: away ? { ...this.D, AWAY: 1 } : this.D, vertexShader: S.inkVertex, fragmentShader: S.inkFragment, uniforms: { ...this.U, ...piece, uLo: { value: lo }, uSpan: { value: span } }, side: T.DoubleSide }); }
  surface(name, { lmap, uv, piece, floor, own, tint, lamps }, w = this) {
    const m = w.info.mats[name] || { c: [0.8, 0.8, 0.8], r: 0.6 }, D = { ...this.D }, u = { ...this.U, ...(w === this ? null : w.U), uColor: { value: new V3(...m.c) }, uRough: { value: m.r }, uMetal: { value: m.m || 0 }, uCoat: { value: m.k || 0 }, uSheen: { value: m.s || 0 }, uSpec: { value: m.q ?? 0.5 }, uBias: { value: 0 } }, tag = {};
    if (lmap) { D.LMAP = 1; u.uLDay = { value: this.white }; u.uLEve = { value: this.white }; if (lamps) u.uLLamps = { value: this.black }; } if (lamps) D.LAMPS = 1;
    if (uv) { D.UV = 1; u.uUv = { value: new V4(0, 0, 1, 1) }; }
    if (piece) { D.PIECE = 1; Object.assign(u, piece); if (own) D.OWN = 1; if (tint) D.TINT = 1; if (m.l) { D.SPREAD = 1; u.uSpread = { value: flat(120, 120, 176, false) }; u.uSpreadOwn = { value: flat(0, 0, 0, false) }; u.uSpreadAt = { value: new V4(0, 0, 1, 1) }; tag.spread = true; } }
    if (m.t) { D.TILE = 1; u.uTile = { value: flat(...m.c.map((c) => round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))), true) }; u.uTileSize = { value: m.ts }; tag.tile = m.t; }
    if (m.u) D.LAID = 1;
    if (m.p) { D.PHOTO = 1; u.uPhoto = { value: flat(120, 104, 84, true) }; tag.photo = m.p; if (m.p.startsWith("L13")) u.uColor.value.multiplyScalar(1.15); }
    if (m.w || m.x === "sheer") { D.WEAVE = 1; u.uWeaveSize = { value: /kalos/.test(name) ? 0.106 : 0.064 }; u.uWeaveK = { value: m.x === "sheer" ? 0.05 : 0.34 }; if (/kalos/.test(name)) { D.LINEN = 1; u.uLinen = { value: 0.8 }; } }
    if (m.f === "parquet") { D.PARQUET = 1; } if (floor) D.MIRRORFLOOR = 1;
    if (m.x) D[m.x.toUpperCase()] = 1;
    const o = new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: D, vertexShader: S.vertex, fragmentShader: S.fragment, uniforms: u, side: T.DoubleSide, transparent: m.x === "sheer" || m.x === "glass", depthWrite: m.x !== "sheer" && m.x !== "glass" });
    if (o.transparent) Object.assign(o, { blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor });
    o.userData = tag; return o;
  }

  /* ---- paper: the light that Blender's film curve turns into the page colour ---- */
  setPaper(hex = "#f1ece2") {
    const want = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), d = this.gradeData, at = (c) => { const x = c.map((v) => min(31, max(0, ((Math.log2(max(v, 1e-6)) + 9) / 15) * 31))), i = x.map((v) => min(30, Math.floor(v))), f = x.map((v, k) => v - i[k]), o = [0, 0, 0];
      for (let b = 0; b < 2; b++) for (let g = 0; g < 2; g++) for (let r = 0; r < 2; r++) { const w = (r ? f[0] : 1 - f[0]) * (g ? f[1] : 1 - f[1]) * (b ? f[2] : 1 - f[2]), j = 4 * (i[0] + r + 32 * (i[1] + g + 32 * (i[2] + b))); for (let k = 0; k < 3; k++) o[k] += w * d[j + k]; } return o; };
    let c = [1.6, 1.5, 1.3]; for (let n = 0; n < 400; n++) { const o = at(c); c = c.map((v, k) => max(1e-3, v * Math.exp((want[k] - o[k]) * 0.012))); }
    this.paper = c; this.U.uPaper.value.set(...c); this.P.final.uniforms.uPaper.value.set(...want.map((v) => v / 255)); return at(c);
  }

  /** The colour on the screen of the page at a given brightness. */
  page(k) { const c = this.paper.map((x) => x * k), x = c.map((q) => min(31, max(0, ((Math.log2(q) + 9) / 15) * 31))), o = x.map((q, i) => { const a = min(30, Math.floor(q)), f = q - a, at = (n) => this.gradeData[4 * (i === 0 ? n + 32 * (round(x[1]) + 32 * round(x[2])) : i === 1 ? round(x[0]) + 32 * (n + 32 * round(x[2])) : round(x[0]) + 32 * (round(x[1]) + 32 * n)) + i]; return at(a) * (1 - f) + at(a + 1) * f; }); return `rgb(${o.map(round).join(" ")})`; }

  /* ---- targets ---- */
  resize(w, h, level = this.level) {
    this.level = level; const q = this.Q = QUALITY[level], have = devicePixelRatio || 1, face = min(have, q.face, Math.sqrt(9e6 / (w * h))), CW = max(2, round(w * face)), CH = max(2, round(h * face)), page = CW !== this.CW || CH !== this.CH, share = (dpr, most) => min(1, min(have, dpr) / face, Math.sqrt(most / (CW * CH)));
    this.css = [w, h]; this.dpr = face; this.CW = CW; this.CH = CH; this.P.final.uniforms.uRes.value.set(CW, CH); this.fast = share(q.dpr, q.most) * (this.scale || 1); this.calm = max(this.fast, share(q.still, q.calm));
    if (page || this.built !== level || !this.sets) { for (const s of this.sets?.values() || []) this.release(s); this.sets = new Map(); this.W = 0; }
    this.use(this.fast); const rt = this.target;
    // the canvas and the sum at rest belong to the page, not to the speed of the computer: a canvas that changes its size makes the browser stop for a tenth of a second
    if (page) { this.gl.setPixelRatio(1); this.gl.setSize(CW, CH, false); this.ldr?.dispose(); this.sum?.dispose(); this.ldr = rt(CW, CH); this.sum = rt(CW, CH); }
    if (this.built !== level) {
      for (const k of ["sun", "base", "key"]) { this[k + "Map"]?.dispose(); const n = q[k] || q.sun, hgt = k === "key" ? n : n * 0.4375, m = new T.WebGLRenderTarget(n, hgt, { type: T.FloatType, format: T.RedFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter }); m.depthTexture = new T.DepthTexture(n, hgt, T.UnsignedIntType); m.depthTexture.compareFunction = T.LessEqualCompare; m.depthTexture.minFilter = m.depthTexture.magFilter = T.LinearFilter; this[k + "Map"] = m;
        this.gl.setRenderTarget(m); this.gl.setClearColor(0xffffff, 1); this.gl.clear(true, true, false); } // a map nobody has drawn into yet would be refused
      Object.assign(this.U.uSunDepth, { value: this.sunMap.texture }); this.U.uSunTest.value = this.sunMap.depthTexture; this.U.uKeyDepth.value = this.keyMap.texture; this.U.uKeyTest.value = this.keyMap.depthTexture; this.U.uTaps.value = q.taps; this.sunDirty = true; this.built = level;
    }
  }

  target(a, b, o = {}) { return new T.WebGLRenderTarget(max(1, round(a)), max(1, round(b)), { type: T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, ...o }); }
  release(s) { for (const t of [s.main, s.lens, s.glass, ...s.glow]) t?.dispose(); }
  /** The room is drawn in two sizes: smaller while something moves, if the chip needs that, and in full as soon as it stands still. k: share of the canvas. */
  use(k) {
    const W = max(2, round(this.CW * k)), H = max(2, round(this.CH * k)), key = `${W}x${H}`, q = this.Q, rt = this.target; if (this.W === W && this.H === H) return false;
    let s = this.sets.get(key); if (s) this.sets.delete(key); // the latest one stands last
    else { s = { main: rt(W, H, { samples: k < 0.8 ? 4 : q.samples, depthBuffer: true }), lens: rt(W / 2, H / 2), glow: [], glass: q.glass ? rt(W * q.glass, H * q.glass, { depthBuffer: true, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }) : null }; for (let i = 0, a = W / 2, b = H / 2; i < q.bloom; i++, a /= 2, b /= 2) s.glow.push(rt(a, b)); }
    this.sets.set(key, s); while (this.sets.size > 3) { const [old, t] = this.sets.entries().next().value; this.sets.delete(old); this.release(t); }
    this.lines?.dispose(); Object.assign(this, { W, H, share: k, fine: k * this.dpr, main: s.main, lens: s.lens, glow: s.glow, glass: s.glass, lines: null, dirty: true }); // the layer for the pen comes when it is first needed
    this.U.uRes.value.set(W, H); this.P.final.uniforms.uCrisp.value = max(0, min(0.3, (1 / k - 1) * 0.35)); return true;
  }
  /** Hears how long every frame took while something moved: the picture gets smaller when the chip cannot follow, and larger again when it can. */
  pace(ms) {
    const p = (this.paced ??= { n: 0, sum: 0, good: 0, top: 1 }), s = this.scale || 1; p.sum += ms; if (++p.n < 12) return; const mean = p.sum / p.n; p.n = p.sum = 0;
    if (mean > 26 && s > 0.5) { p.top = s; p.good = 0; this.scale = max(0.5, s * 0.75); this.resize(...this.css, this.level); }
    else if (mean < 13 && s < 1) { if (++p.good > (s / 0.75 >= p.top - 0.01 ? 7 : 2)) { p.good = 0; this.scale = min(1, s / 0.75); this.resize(...this.css, this.level); } } else p.good = 0;
  }

  /* ---- shadows ---- */
  lightCamera(dir, corners, map, slot, kSlot, far = 0.5) {
    const c = (this[slot + "Cam"] ??= new T.OrthographicCamera()), up = Math.abs(dir.z) > 0.98 ? new V3(0, 1, 0) : new V3(0, 0, 1), z = dir.clone().negate(), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
    // turn the map so that the long side of the house runs along it
    if (slot === "sun") { const long = new V3(1, 0, 0), a = long.dot(x), b = long.dot(y), n = hypot(a, b), X = x.clone().multiplyScalar(a / n).addScaledVector(y, b / n), Y = z.clone().cross(X); x.copy(X); y.copy(Y); }
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of corners) { const q = [p.dot(x), p.dot(y), p.dot(z)]; lo = lo.map((v, i) => min(v, q[i])); hi = hi.map((v, i) => max(v, q[i])); }
    const ar = map.width / map.height; let w = (hi[0] - lo[0]) / 2 + 0.05, h = (hi[1] - lo[1]) / 2 + 0.05; if (w / h > ar) h = w / ar; else w = h * ar;
    const m = x.clone().multiplyScalar((lo[0] + hi[0]) / 2).addScaledVector(y, (lo[1] + hi[1]) / 2).addScaledVector(z, hi[2] + far);
    c.left = -w; c.right = w; c.top = h; c.bottom = -h; c.near = 0; c.far = hi[2] - lo[2] + far * 2; c.updateProjectionMatrix(); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false;
    c.matrixWorld.makeBasis(x, y, z).setPosition(m); c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.U[slot === "sun" ? "uSunMat" : "uKeyMat"].value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); kSlot.x = 2 * w; kSlot.y = c.far; return c;
  }
  drawDepth(map, cam, list, over = false) {
    const away = [...this.pieces.values()].filter((p) => !p.group.visible); for (const p of away) p.group.visible = true;
    const swap = []; for (const o of this.all()) { const on = list(o), was = o.visible; swap.push([o, was, o.material]); o.visible = on; if (on) o.material = o.userData.depth; }
    this.back.visible = false; const { gl } = this; gl.setRenderTarget(map); if (!over) { gl.setClearColor(0xffffff, 1); gl.clear(true, true, false); } gl.render(this.scene, cam); for (const [o, v, m] of swap) { o.visible = v; o.material = m; } this.back.visible = true; for (const p of away) p.group.visible = false;
  }
  copyMap(from, to) {
    const { gl } = this, c = gl.getContext(), fb = (t) => { gl.setRenderTarget(t); return gl.properties.get(t).__webglFramebuffer; }, a = fb(from), b = fb(to); gl.state.bindFramebuffer(c.READ_FRAMEBUFFER, a); gl.state.bindFramebuffer(c.DRAW_FRAMEBUFFER, b);
    c.blitFramebuffer(0, 0, from.width, from.height, 0, 0, to.width, to.height, c.COLOR_BUFFER_BIT | c.DEPTH_BUFFER_BIT, c.NEAREST); gl.state.bindFramebuffer(c.READ_FRAMEBUFFER, null); gl.setRenderTarget(null);
  }
  drawLines() {
    const { gl } = this; if (!this.lines) { this.lines = new T.WebGLRenderTarget(this.W, this.H, { type: T.HalfFloatType, samples: this.level ? this.Q.samples : 0, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); }
    const swap = []; for (const o of this.all()) if (o.visible) { swap.push([o, o.material]); if (/sheer|glow/.test(o.userData.mat)) o.visible = false; else o.material = o.userData.ink; }
    this.back.visible = false; gl.setRenderTarget(this.lines); gl.setClearColor(0, 0); gl.clear(true, true, false); gl.render(this.scene, this.cam); for (const [o, m] of swap) { o.material = m; o.visible = true; } this.back.visible = true;
  }
  sun(az, el, power, color) {
    const d = this.U.uSunDir.value.set(-sin(az) * cos(el), cos(az) * cos(el), -sin(el)), [west, east] = this.suite?.span || [0, 23.4], key = `${az.toFixed(4)} ${el.toFixed(4)} ${west} ${east}`; this.U.uSunCol.value.set(...color).multiplyScalar(power);
    if (power <= 0) return; const all = this.sunDirty || this.sunKey !== key; if (!all && !this.turned.size) return; this.sunKey = key; this.sunDirty = false;
    const box = []; for (const x of [west, east]) for (const y of [-0.6, 7]) for (const z of [0, 4.3]) box.push(new V3(x, y, z));
    // the shadow of the house is drawn once; a piece that turns is drawn over a copy of it
    const eye = this.lightCamera(d, box, this.sunMap, "sun", this.U.uSunK.value), casts = (o) => { const t = o.userData; return (!this.suite || this.suite.sunny(t)) && t.group !== "floor" && !/sheer|glow/.test(t.mat) && !(t.mat === "L1332" || t.mat === "L1313"); }, fresh = [...this.turned].some((id) => !this.apart.has(id));
    if (all || fresh) { this.apart = new Set(all ? [] : this.turned); this.drawDepth(this.baseMap, eye, (o) => casts(o) && !this.apart.has(o.userData.id)); }
    this.copyMap(this.baseMap, this.sunMap); if (this.apart.size) this.drawDepth(this.sunMap, eye, (o) => casts(o) && this.apart.has(o.userData.id), true); this.turned.clear();
  }

  /* ---- one picture ---- */
  draw(v) {
    if (this.lost || !this.main) return; const { gl, U, cam, P, Q } = this, still = !v.moved && !this.dirty; if (still && this.rested >= Q.rest) return false;
    this.rested = still ? this.rested + 1 : 0; if (still && this.rested === 2 && this.calm > this.share * 1.02) { this.use(this.calm); this.rested = 1; } else if (!still && this.share !== this.fast) this.use(this.fast); this.dirty = false; this.frames++; U.uSeed.value = still ? this.rested % 64 : this.frames % 8; U.uTime.value = v.time || 0; gl.info.reset();
    // camera, with the eye point moved off centre so that the piece can stand beside the text
    const asp = this.CW / this.CH, th = Math.tan((v.fov * rad) / 2), n = (cam.near = v.near || 0.06), j = still ? [halton(this.rested, 2) - 0.5, halton(this.rested, 3) - 0.5] : [0, 0], t = n * th, r = t * asp, m = cam.matrixWorld; let sx = (v.shift?.[0] || 0) - (j[0] * 2) / this.W, sy = (v.shift?.[1] || 0) - (j[1] * 2) / this.H;
    m.lookAt(v.pos, v.look, cam.up).setPosition(v.pos); // at rest the lens is opened: every picture is taken from another point of it, and what lies out of focus grows soft
    if (still && v.lens) { const q = (this.rested * 0.7548776662) % 1, a = this.rested * 2.3999632, R = 0.5 * v.lens * Math.sqrt(q), x = R * cos(a), y = R * sin(a), e = m.elements; v = { ...v, pos: v.pos.clone().add(new V3(e[0] * x + e[4] * y, e[1] * x + e[5] * y, e[2] * x + e[6] * y)) }; m.setPosition(v.pos); sx += x / (v.focus * th * asp); sy += y / (v.focus * th); }
    cam.far = v.far || 90; U.uGround.value = v.ground || 0; U.uBig.value = v.big || 1; U.uKeyK.value.w = 0.012 * (v.big || 1);
    cam.projectionMatrix.makePerspective(-r * (1 + sx), r * (1 - sx), t * (1 - sy), -t * (1 + sy), n, cam.far); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.matrixWorldInverse.copy(m).invert(); U.uUnproject.value.multiplyMatrices(m, cam.projectionMatrixInverse); U.uPixel.value = (2 * th) / this.H;
    // light
    U.uDay.value = v.day; U.uEve.value = v.eve * 1.75; /* the film is exposed longer in the evening */ this.sun(v.sun?.az ?? SUN.az, v.sun?.el ?? SUN.el, SUN.power * (v.sun?.k ?? v.day), v.sun?.color ?? SUN.color);
    U.uIvory.value = v.ivory || 0; U.uPage.value = v.page ?? 1; U.uInk.value = v.ink || 0; U.uRim.value = v.rim ?? 2.2; U.uDim.value = v.dim ?? 1; for (let i = 0; i < 2; i++) { const w = v.waves?.[i]; U.uWaveK.value[i].set(w?.width ?? 0.3, w ? 1 : 0, w?.side ?? 1); if (w) U.uWave.value[i].set(w.at.x, w.at.y, w.at.z, w.r); }
    this.studio(v); this.suite?.see(v); const room = !(v.ivory >= 1 && (v.ink || 0) < 0.004 && v.gone); this.room = room; this.parting = !!v.waves?.[0]; { const p = v.pos, c = U.uCut.value, R = this.here; U.uNear.value = this.parting ? min(1.3, max(0, v.waves[0].r)) : 0; if (!this.parting || this.free) c.set(0, 0, 0, -1); else if (p.z > 3.62) c.set(0, 0, 1, -3.55); else if (p.x < R.lo[0] + 0.06) c.set(-1, 0, 0, R.lo[0] + 0.1); else if (p.x > R.hi[0] - 0.06) c.set(1, 0, 0, 0.1 - R.hi[0]); else if (p.y < 0.42) c.set(0, -1, 0, 0.5); else if (p.y > R.hi[1] - 0.06) c.set(0, 1, 0, 0.1 - R.hi[1]); else c.set(0, 0, 0, -1); this.over = !this.free && this.parting && p.z > 3.62 && v.waves[0].r > 3.6; if (this.over) U.uBound.value.set(R.lo[0] - 0.04, R.hi[0] + 0.04, R.lo[1] - 0.04, R.hi[1] + 0.04); else U.uBound.value.set(-1e3, 1e3, -1e3, 1e3); }
    this.rooms(room); this.back.renderOrder = room ? 8 : -5;
    for (const [id, p] of this.pieces) { p.group.visible = (v.shown ? v.shown(id) : true) && (!this.suite || this.suite.sight.has(p.room || "living")); }
    // what the floor mirrors
    const glossy = this.glass && (v.gloss ?? 1) > 0; U.uGlossy.value = 0; U.uGlass.value = this.clear; // never read a picture while drawing into it
    if (glossy) { const M = new T.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, 2 * U.uGround.value), keep = cam.matrixWorldInverse.clone(), pos = v.pos.clone(); cam.matrixWorldInverse.multiply(M); m.setPosition(pos.x, pos.y, 2 * U.uGround.value - pos.z); U.uFlip.value = 1;
      const back = U.uUnproject.value.clone(); U.uUnproject.value.premultiply(M); const res = U.uRes.value.clone(); U.uRes.value.set(this.glass.width, this.glass.height); this.back.visible = room; this.rooms(room); const cut = []; for (const o of this.all()) if (o.visible && (o.userData.group === "floor" || o.userData.group === "rug" || o.userData.body === "piece-L1295")) { o.visible = false; cut.push(o); }
      gl.setRenderTarget(this.glass); gl.setClearColor(0, 0); gl.clear(true, true, false); gl.render(this.scene, cam); for (const o of cut) o.visible = true; this.back.visible = true; cam.matrixWorldInverse.copy(keep); m.setPosition(pos); this.rooms(room); U.uFlip.value = 0; U.uUnproject.value.copy(back); U.uRes.value.copy(res); U.uGlass.value = this.glass.texture; U.uGlossy.value = v.gloss ?? 1; }
    gl.setRenderTarget(this.main); gl.setClearColor(0, 1); gl.clear(true, true, false); gl.render(this.scene, cam);
    // Map relief shares the house depth buffer and film grade, never the product lighting passes.
    if (v.surroundings) gl.render(v.surroundings, cam);
    // glow
    const A = this.main.texture, pen = (v.ink || 0) > 0.004 && room; if (pen) this.drawLines(); P.bright.uniforms.uA.value = A; P.bright.uniforms.uPx.value.set(1 / this.W, 1 / this.H); P.bright.uniforms.uK.value.set(max(...this.paper) * 1.25 + 0.2, 0); this.pass(P.bright, this.glow[0]);
    for (let i = 1; i < this.glow.length; i++) { P.down.uniforms.uA.value = this.glow[i - 1].texture; P.down.uniforms.uPx.value.set(1 / this.glow[i - 1].width, 1 / this.glow[i - 1].height); this.pass(P.down, this.glow[i]); }
    for (let i = this.glow.length - 1; i > 0; i--) { P.up.uniforms.uA.value = this.glow[i].texture; P.up.uniforms.uPx.value.set(0.5 / this.glow[i].width, 0.5 / this.glow[i].height); this.pass(P.up, this.glow[i - 1]); }
    // lens
    const f = P.final.uniforms, ap = v.aperture || 0; f.uUseLens.value = min(1, ap * 4);
    if (ap > 0.002) { P.lens.uniforms.uA.value = A; P.lens.uniforms.uPx.value.set(1 / this.lens.width, 1 / this.lens.height); P.lens.uniforms.uLens.value.set(v.focus || 3, ap * this.lens.height * 0.09, min(Q.lens * (this.lens.height / 450), 22), Q.step); this.pass(P.lens, this.lens); }
    f.uA.value = A; f.uB.value = pen ? this.lines.texture : this.white; f.uInk.value = v.ink || 0; f.uBloom.value = this.glow[0].texture; f.uLensed.value = this.lens.texture; f.uPx.value.set(1 / this.W, 1 / this.H); f.uGlow.value = v.glow ?? 0.05; f.uExposure.value = v.exposure ?? 1; f.uPen.value = pen ? max(1, this.fine * 0.8) : 0; f.uJit.value.set(-j[0] / this.W, -j[1] / this.H, still ? 1 : 0);
    const F = v.frame; f.uOpen.value = v.open ?? 1; f.uFrameK.value = F ? F.k : 0; if (F) { const d = this.dpr; f.uFrame.value.set(F.l * d, this.CH - F.b * d, F.r * d, this.CH - F.t * d); f.uFrameR.value = (F.round || 0) * d; }
    if (!still) { this.pass(P.final, null); return true; }
    this.pass(P.final, this.ldr); P.copy.uniforms.uA.value = this.ldr.texture; P.copy.uniforms.uMix.value = 1 / this.rested; this.pass(P.copy, this.sum); P.copy.uniforms.uA.value = this.sum.texture; P.copy.uniforms.uMix.value = 1; this.pass(P.copy, null); return true;
  }
  /** A neighbouring room is drawn only while its arch lies within the picture, and not while the camera, on its way to a piece, stands in it: its walls would hide everything. */
  rooms(on) {
    const { cam } = this, e = (this.see ??= new T.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, x0 = cam.matrixWorld.elements[12], hidden = {}, gone = (g) => this.over || (this.parting && (g === "hall" ? x0 < ROOM.lo[0] + 0.06 : g === "dining" && x0 > ROOM.hi[0] - 0.06));
    for (const [g, d] of Object.entries(DOORS)) { if (d.side * (x0 - d.x) > -0.2) continue; let l = true, r = true, b = true, t = true, back = true;
      for (const y of [0.6, 2.9]) for (const z of [0, 4]) { const X = e[0] * d.x + e[4] * y + e[8] * z + e[12], Y = e[1] * d.x + e[5] * y + e[9] * z + e[13], W = e[3] * d.x + e[7] * y + e[11] * z + e[15]; l &&= X < -W; r &&= X > W; b &&= Y < -W; t &&= Y > W; back &&= W < 0.05; }
      hidden[g] = l || r || b || t || back; }
    for (const o of this.statics) o.visible = on && !o.userData.only && !hidden[o.userData.group] && !(o.userData.group in DOORS && gone(o.userData.group)) && (!this.suite || this.suite.shows(o.userData));
  }
  pass(m, target) { this.quad.material = m; this.gl.setRenderTarget(target); this.gl.render(this.quadScene, this.quadCam); }

  /** The studio round one piece: its lamps turn with the camera that presents it, not with the piece. */
  studio(v) {
    const U = this.U, s = v.stage, info = this.info.studio, h = s?.heading ?? 0, H = [cos(h), sin(h)]; U.uStageDir.value.set(H[0], H[1], 1, s?.arch ?? 0); if (s?.shape) U.uArch.value.set(...s.shape);
    const k = info.key, dir = new V3(k[1][1], k[2][1], k[3][1]).normalize(), W = (x, y, z) => new V3(x * H[1] + y * H[0], -x * H[0] + y * H[1], z), kd = W(dir.x, dir.y, dir.z).negate(); U.uKeyDir.value.copy(kd);
    let main = null; for (const [id, p] of this.pieces) {
      const inn = v.lit?.[id] || 0; p.U.uIn.value = inn; if (v.come) { const c = v.come[id]; if (c) p.U.uCome.value.set(c.how, c.t, c.size ?? hypot(...p.hi.map((x, i) => x - p.lo[i])) / 2, c.down ? 1 : 0); else p.U.uCome.value.y = 1; } p.U.uHold.value = v.hold?.[id] || 0; p.U.uBurn.value = p.lamp ? p.lamp.burn(v.eve) : U.uEve.value; p.U.uBulb.value = max(v.eve, inn * (v.bulbs?.[id] ?? (s?.bulb || 0))); p.U.uGlow.value = v.glowing?.[id] || 0; p.U.uWarm.value = v.warm?.[id] || 0; if (inn > 0 && (v.main ? id === v.main : !main || inn > (v.lit[main.id] || 0))) main = p;
      if (inn > 0) { const c = cos(p.turn), q = sin(p.turn), e = p.U.uRigObj.value.elements, L = (s?.lift ?? 1) * 0.72; for (let ch = 0; ch < 3; ch++) { const lift = L * (s?.cool?.[ch] ?? 1), w = W(info.rest[1][ch], info.rest[2][ch], info.rest[3][ch]); e[ch] = info.rest[0][ch] * lift; e[4 + ch] = (w.x * c + w.y * q) * lift; e[8 + ch] = (-w.x * q + w.y * c) * lift; e[12 + ch] = w.z * lift; } }
    }
    const on = main ? v.lit[main.id] : 0, kc = (s?.key ?? 1) * on; U.uKeyCol.value.set(...info.key[0]).multiplyScalar(kc * (s?.power ?? 3.5)); if (s?.warm) U.uKeyCol.value.multiply(new V3(...s.warm)); U.uHero.value.w = 0;
    U.uLamp.value.w = 0; if (main && s?.bulb) U.uLamp.value.set(main.pos.x, main.pos.y, main.pos.z + (main.hi[2] - 0.075) * (main.scale || 1), s.bulb * (s.pool ?? 1) * v.lit[main.id] * (v.hold?.[main.id] ?? 1));
    if (!main) { U.uUnderK.value.w = 0; U.uHang.value.w = 0; U.uStage.value.w = 0; return; }
    const big = main.scale || 1; { const lo = main.lo, hi = main.hi, c = new V3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2).applyMatrix4(main.group.matrixWorld); U.uHero.value.set(c.x, c.y, c.z, (big * hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])) / 2); U.uHang.value.set((big * (hi[0] - lo[0])) / 2, (big * (hi[2] - lo[2])) / 2, max(0.01, main.hang ? hi[1] * big : 0), main.hang ? 1 : 0); }
    U.uStage.value.set(main.pos.x, main.pos.y, main.pos.z, on * (v.hold?.[main.id] ?? 1)); U.uUnder.value = main.under || this.white; U.uUnderK.value.set((main.floor || 1) * big, cos(main.turn), sin(main.turn), main.under && !main.hang ? (v.hold?.[main.id] ?? 1) : 0);
    if (kc > 0) { const box = [], cast = (v.cast || [main.id]).map((i) => this.pieces.get(i)).filter(Boolean), ids = new Set(cast.map((q) => q.id));
      // nothing that throws a shadow has moved and the lamp stands where it stood: the shadow of the last picture still holds
      if (v.cast) { const sig = [kd.x, kd.y, kd.z].map((x) => x.toFixed(3)).join() + cast.map((q) => `|${q.id} ${q.pos.x.toFixed(3)} ${q.pos.y.toFixed(3)} ${q.pos.z.toFixed(3)} ${q.turn.toFixed(3)} ${q.scale || 1} ${q.U.uCome.value.y.toFixed(2)} ${q.U.uAway.value}`).join(""); if (sig === this.keySig && this.keyOf === this.keyMap) return; this.keySig = sig; this.keyOf = this.keyMap; } else this.keySig = null;
      for (const q of cast) { if (q.still) { for (const x of [q.lo[0], q.hi[0]]) for (const y of [q.lo[1], q.hi[1]]) for (const z of [q.lo[2], q.hi[2]]) box.push(new V3(q.pos.x + x, q.pos.y + y, q.pos.z + z)); continue; } const k = q.scale || 1, r = k * hypot(max(-q.lo[0], q.hi[0]), max(-q.lo[1], q.hi[1])) + 0.05, z0 = q.pos.z + k * min(0, q.lo[2]), z1 = q.pos.z + k * q.hi[2]; for (const x of [-r, r]) for (const y of [-r, r]) for (const z of [z0, z1]) box.push(new V3(q.pos.x + x, q.pos.y + y, z)); }
      const kmap = this.lightCamera(kd, box, this.keyMap, "key", U.uKeyK.value, 0.4); this.drawDepth(this.keyMap, kmap, (o) => ids.has(o.userData.id) && !/glow/.test(o.userData.mat)); }
  }
}
export function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
