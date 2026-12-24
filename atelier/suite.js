// The Atelier room: the living room's engine, with cloth that can be changed. Knows nothing of prices or buttons; room.js moves it.
import { T, Engine, unpack, picture, flat } from "../residence/engine.js";
import * as S from "../residence/shaders.js";
export { T };
const V3 = T.Vector3, V4 = T.Vector4, { max, min, round, PI, hypot } = Math, rad = PI / 180, u = (value) => ({ value });
export const SLOTS = ["bed", "pillows", "curtains", "table", "chair", "sofa", "cushions"];

/* ---- colours stay true: up to three quarters of white a cloth looks exactly as photographed, only what is brighter is rounded off ---- */
const encode = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055), shoulder = (m) => (m < 0.72 ? m : 0.72 + 0.28 * (1 - Math.exp(-(m - 0.72) / 0.36)));
export function curve() { const n = 32, o = new Uint8Array(n ** 3 * 4), v = Array.from({ length: n }, (_, i) => 2 ** ((i / (n - 1)) * 15 - 9)); for (let b = 0, k = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++, k += 4) { const c = [v[r], v[g], v[b]], m = max(...c), f = shoulder(m) / m; for (let i = 0; i < 3; i++) o[k + i] = round(255 * encode(min(1, 0.6 * c[i] * f + 0.4 * shoulder(c[i])))); o[k + 3] = 255; } return o; }

/* ---- cloth, set into the living room's surface shader ---- */
const HEAD = /* glsl */ `
uniform sampler2D uTileA, uTileB, uCreaseMap; uniform vec4 uFabA, uFabB;    // size of the pattern in metres, gloss, relief
uniform vec4 uSpread; uniform vec3 uGlint; uniform float uCrease, uLit;     // where the new cloth begins, how far it has come; its shining edge; creases; chosen
uniform vec4 uHem;                                                           // edges of the cut piece, on the cloth
#ifdef CASED
uniform sampler2D uCaseA, uCaseB; uniform vec4 uCutA, uCutB;                 // border in the photograph, border of the model, which cushions wear the photographed case (1 square, 2 oblong)
#endif
#ifdef REVERSE
uniform vec4 uBackA, uBackB;
#endif
vec3 dyed(sampler2D t, vec4 f, vec2 q, vec2 gx, vec2 gy, out vec2 slope) {
  vec2 k = 1. / f.xy; q *= k; gx *= k; gy *= k; vec3 c = textureGrad(t, q, gx, gy).rgb; float e = 1.4 / 512., h = lum(c);
  slope = vec2(h - lum(textureGrad(t, q + vec2(e, 0.), gx, gy).rgb), h - lum(textureGrad(t, q + vec2(0., e), gx, gy).rgb)) * f.w; return c;
}
#ifdef CASED
vec4 photographed(sampler2D t, vec4 cut, vec2 p, vec2 size, vec2 gx, vec2 gy, out vec2 slope) {   // the case itself; its border is moved onto the seam of the model
  if (cut.x > 0. && cut.y > 0.) { vec2 b = vec2(cut.y) / size * min(size.x, size.y), v = abs(p - .5) * 2., bb = 1. - 2. * b; float w = 1. - 2. * cut.x; v = mix(v / bb * w, w + (v - bb) / (1. - bb) * (1. - w), step(bb, v)); p = .5 + .5 * v * sign(p - .5); }
  vec4 c = textureGrad(t, p, gx, gy); float e = 1.4 / 512., h = lum(c.rgb); slope = vec2(h - lum(textureGrad(t, p + vec2(e, 0.), gx, gy).rgb), h - lum(textureGrad(t, p + vec2(0., e), gx, gy).rgb)) * .8; return c;
}
#endif
`;
const BODY = /* glsl */ `
  float satin = 0., gleam = 0.;
  { vec2 q = vUv, gx = dFdx(q), gy = dFdy(q), sa = vec2(0.), sb = vec2(0.); vec3 A = vec3(.5), B = vec3(.5);
    vec3 d = vP - uSpread.xyz; float far = length(d) + (noise(vP * 2.3) - .5) * .55 + (noise(vP * 11.) - .5) * .13, m = smoothstep(uSpread.w - .05, uSpread.w + .05, far);   // 1 = still the old cloth
    gleam = uSpread.w > 0. ? exp(-pow((far - uSpread.w) / .035, 2.)) : 0.;
  #ifdef CASED
    bool wide = q.x > 1.5; vec2 p = wide ? q - vec2(2., 0.) : q; p.y = 1. - p.y; gx.y = -gx.y; gy.y = -gy.y; vec2 size = wide ? CASED * vec2(1.077, .748) : CASED; q = p * size; vec2 gp = gx, hp = gy; gx *= size; gy *= size; float k = wide ? 2. : 1.;
    vec4 c; float alpha_ = 1.;
    if (m > 0.) { if (uCutA.z == k) { c = photographed(uCaseA, uCutA, p, size, gp, hp, sa); A = c.rgb; alpha_ = mix(alpha_, c.a, m); } else A = dyed(uTileA, uFabA, q, gx, gy, sa); }
    if (m < 1.) { if (uCutB.z == k) { c = photographed(uCaseB, uCutB, p, size, gp, hp, sb); B = c.rgb; alpha_ = mix(alpha_, c.a, 1. - m); } else B = dyed(uTileB, uFabB, q, gx, gy, sb); }
    if (alpha_ < .35 + .3 * grain(gl_FragCoord.xy)) discard;
  #else
    if (m > 0.) A = dyed(uTileA, uFabA, q, gx, gy, sa); if (m < 1.) B = dyed(uTileB, uFabB, q, gx, gy, sb);
    #ifdef REVERSE
    if (uBackA.a > .5) { A = uBackA.rgb; sa = vec2(0.); } if (uBackB.a > .5) { B = uBackB.rgb; sb = vec2(0.); }
    #endif
  #endif
    alb = mix(B, A, m); vec2 slope = mix(sb, sa, m); vec4 F = mix(uFabB, uFabA, m); satin = F.z;
    if (uHem.z > uHem.x) { vec2 e = min(vUv - uHem.xy, uHem.zw - vUv); float h = min(e.x, e.y), w = max(fwidth(h), .0004), line = smoothstep(.0012 + w, 0., abs(h - .022)) * min(1., .0022 / w); alb *= 1. - .22 * line; slope += (e.x < e.y ? vec2(1., 0.) : vec2(0., 1.)) * smoothstep(.004, 0., abs(h - .026)) * .2; }
    vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dFdx(q), d2 = dFdy(q); vec3 p2 = cross(dp2, N0), p1 = cross(N0, dp1), Tu = p2 * d1.x + p1 * d2.x, Tv = p2 * d1.y + p1 * d2.y; float im = inversesqrt(max(max(dot(Tu, Tu), dot(Tv, Tv)), 1e-12)); Tu *= im; Tv *= im;
    vec3 thread = texture(uWeave, q / .052).rgb; vec2 t = (thread.xy * 2. - 1.) * .26 + slope; if (uCrease > 0.) t += ((texture(uCreaseMap, q / .93).rg + texture(uCreaseMap, q.yx / 1.71 + .37).gr) - 1.) * uCrease;
    N = normalize(N0 + Tu * t.x + Tv * t.y); alb *= mix(1., mix(.82, 1.12, thread.z), .7); rough = mix(.88, .44, satin);
  }
`;
// satin gathers the light of windows and lamps into long soft streaks; every cloth has a pale edge against the light
const SHINE = /* glsl */ `
  { vec3 white = mix(vec3(1.), alb / max(lum(alb), .02), .45); col += white * roomMirror(R, mix(.72, .42, satin)) * so * satin * (.05 + .55 * pow(1. - nv, 2.6)) + room * alb * pow(1. - nv, 3.) * .30 * (1. - satin * .5); }
  col += uGold * (uGlint.x * gleam) + room * alb * uLit * .22 + uGold * uLit * pow(1. - nv, 3.) * .35;
`;
export const clothFragment = S.fragment.replace("void main() {", HEAD + "void main() {").replace("  float nv = clamp(dot(N, V), 1e-3, 1.);", BODY + "  float nv = clamp(dot(N, V), 1e-3, 1.);").replace("#ifdef PIECE\n  // light in the studio", SHINE + "#ifdef PIECE\n  // light in the studio");
if (clothFragment.length < S.fragment.length + HEAD.length + BODY.length + SHINE.length) throw new Error("the living room's shader has changed: cloth finds no place in it");
const GARDEN = `precision highp float; uniform vec3 cameraPosition; uniform float uDay, uEve, uFlip; in vec3 vD; out vec4 o;
float speck(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 57.); }
float soft(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(speck(i), speck(i + vec2(1., 0.)), f.x), mix(speck(i + vec2(0., 1.)), speck(i + vec2(1.)), f.x), f.y); }
void main() { // trees some twenty metres away, out of focus, the sky above them and the light on their leaves
  vec3 d = normalize(vD - cameraPosition); vec2 q = vec2(atan(d.y, d.x) * 22., d.z / max(length(d.xy), .05) * 22. + cameraPosition.z);
  float m = soft(q * .2 + 3.), n = soft(q * .55 + 11.), s = soft(q * 1.3), crown = smoothstep(.40, .62, m * .5 + n * .32 + s * .18 + (5.2 - q.y) * .035), lawn = smoothstep(.9, -1.2, q.y), green = max(crown, lawn);
  vec3 leaf = mix(vec3(.17, .23, .085), vec3(.80, .84, .42), smoothstep(.25, .8, n * .5 + s * .5));
  vec3 day = mix(vec3(1., .99, .97) * 1.45, mix(leaf, vec3(.62, .68, .32), lawn) * .62, green * .88), eve = mix(vec3(.05, .10, .24), vec3(.010, .020, .028), green * .8);
  o = vec4(day * uDay + eve * .55 * uEve, uFlip > .5 ? 1. : 60.); }`;
const PICK = `precision highp float; uniform float uId; out vec4 o; void main() { o = vec4(uId / 255., 0., 0., 1.); }`;

export class Suite extends Engine {
  constructor(canvas) {
    super(canvas, "r/"); this.home = "../residence/w/"; const grey = flat(128, 128, 200), half = flat(128, 128, 128); this.empty = flat(214, 206, 190, true);
    this.back.material = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S.backVertex, fragmentShader: GARDEN, uniforms: this.U, depthWrite: false, depthFunc: T.LessEqualDepth });
    this.C = { uCreaseMap: u(half) }; this.U.uWeave.value = grey; this.wears = {};
    for (const s of SLOTS) this.wears[s] = { uTileA: u(this.empty), uTileB: u(this.empty), uCaseA: u(this.empty), uCaseB: u(this.empty), uFabA: u(new V4(0.5, 0.5, 0.3, 0.8)), uFabB: u(new V4(0.5, 0.5, 0.3, 0.8)), uCutA: u(new V4()), uCutB: u(new V4()), uBackA: u(new V4()), uBackB: u(new V4()), uSpread: u(new V4(0, 0, 0, -1)), uGlint: u(new V3()), uLit: u(0) };
  }
  async load(progress = () => {}) {
    const url = (n) => this.base + n, home = (n) => this.home + n, info = (this.info = await (await fetch(url("scene.json"))).json()), U = this.U; let done = 0; const bodies = ["room-flat", "room-parts", "props", ...SLOTS.map((s) => "wear-" + s)], total = bodies.length + 5, step = (p) => p.then((x) => { progress(++done / total); return x; });
    U.uCode.value.set(info.light.k, info.light.scale); U.uCodeMap.value = info.light.flat; U.uMirLevels.value = info.rough; const lumOf = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; U.uRoomLum.value.set(lumOf(info.room_day[0]) * 0.8, lumOf(info.room_eve[0]) * 0.8); U.uBoxAt.value.set(10.6, 3.3, 1.35);
    const mirror = async (k) => { const m = await unpack(url(`mirror-${k}.bin`)), s = m.head.streams, l0 = s.l0, t = new T.DataTexture(m.l0, l0.w, l0.h, T.RGBFormat, T.UnsignedInt101111Type); t.mipmaps = Object.keys(s).sort().map((k) => ({ data: m[k], width: s[k].w, height: s[k].h })); t.generateMipmaps = false; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t; };
    const lm = (k) => picture(url(`room-flat-${k}.webp`), { max: 4 }).then((t) => { this.maps[`room-flat-${k}`] = t; }); this.photos = {}; this.maps = {}; this.tiles = {};
    { const t = new T.Data3DTexture((this.gradeData = curve()), 32, 32, 32); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; this.P.final.uniforms.uGrade.value = t; this.setPaper("#efe9df"); }
    await Promise.all([step(mirror("day")).then((t) => { U.uMirDay.value = t; }), step(lm("day")), step(picture(home("weave.webp"), { repeat: true })).then((t) => { U.uWeave.value = t; }), step(picture("w/crease.webp", { repeat: true })).then((t) => { this.C.uCreaseMap.value = t; }), step(picture(home("parquet.webp"), { repeat: true })).then((t) => { U.uParquet.value = t; }),
      ...bodies.map((n) => step(unpack(url(n + ".bin"))).then((b) => { if (n.startsWith("wear-")) this.hems(b); this.addStatic(n, b); }))]);
    this.bindMaps(); this.dirty = this.sunDirty = true;
    this.later = (async () => { const jobs = [], soft = (p) => p.catch((e) => console.warn("a picture did not arrive:", e)); for (const m of new Set(this.all().flatMap((o) => o.userData.mats || []))) { const g = m.userData; if (g.tile) jobs.push(soft((this.tiles[g.tile] ??= picture(home(g.tile + ".webp"), { srgb: true, repeat: true, max: 16 }).catch(() => picture(url(g.tile + ".webp"), { srgb: true, repeat: true, max: 16 }))).then((t) => { m.uniforms.uTile.value = t; this.dirty = true; }))); if (g.photo) jobs.push(soft((this.photos[g.photo] ??= picture(url(g.photo + ".webp"), { srgb: true, max: 16, repeat: g.photo.startsWith("trim") })).then((t) => { m.uniforms.uPhoto.value = t; this.dirty = true; }))); }
      await Promise.all(jobs); this.pictured = true; try { await Promise.all([lm("eve"), mirror("eve").then((t) => { U.uMirEve.value = t; })]); this.bindMaps(); this.evening = true; this.dirty = true; this.onEvening?.(); } catch (e) { console.warn("no evening:", e); } })();
    return this;
  }
  /** Where a cut piece of cloth ends, per run of triangles: read from its own points. */
  hems(b) { const U = b.uv, I = b.index, s = b.head.streams.uv; for (const r of b.head.runs) { let a = 65535, c = 65535, d = 0, e = 0; for (let i = r.at; i < r.at + r.n; i++) { const x = U[2 * I[i]], y = U[2 * I[i] + 1]; if (x < a) a = x; if (x > d) d = x; if (y < c) c = y; if (y > e) e = y; } r.hem = [a, c, d, e].map((v, i) => (v / 65535) * s.span[i % 2] + s.lo[i % 2]); } this.runs = b.head.runs; }

  /* ---- surfaces: cloth is ours, everything else as in the living room ---- */
  surface(name, o) {
    const slot = this.slotOf(name); if (!slot) return super.surface(name, o);
    const D = { ...this.D, UV: 1, WEAVE: undefined }, hem = this.runs?.find((r) => r.m === name)?.hem, cut = /^cloth (cover|table)|^drape cloth/.test(name); delete D.WEAVE; if (name === "cloth case") D.CASED = "vec2(.65)"; if (name === "cloth cushion") D.CASED = "vec2(.50)"; if (name === "cloth cuff") D.REVERSE = 1; // how large a square case is, metres
    const m = new T.RawShaderMaterial({ glslVersion: T.GLSL3, defines: D, vertexShader: S.vertex, fragmentShader: clothFragment.replace("uniform sampler2D uTileA", "uniform sampler2D uWeave; uniform sampler2D uTileA"), side: T.DoubleSide,
      uniforms: { ...this.U, ...this.C, ...this.wears[slot], uUv: u(new V4(0, 0, 1, 1)), uColor: u(new V3(1, 1, 1)), uRough: u(0.8), uMetal: u(0), uCoat: u(0), uSheen: u(0), uSpec: u(0.35), uBias: u(0), uHem: u(cut && hem ? new V4(...hem) : new V4(0, 0, -1, -1)), uCrease: u({ bed: 0.16, table: 0.12, curtains: 0.07, pillows: 0.1 }[slot] || 0) } });
    m.userData = { slot }; return m;
  }
  slotOf(n) { return /^drape cloth/.test(n) ? "curtains" : { cover: "bed", cuff: "bed", headboard: "bed", case: "pillows", table: "table", chair: "chair", sofa: "sofa", cushion: "cushions" }[/^cloth (\w+)/.exec(n)?.[1]] || null; }
  async prepare() { const q = new T.Scene(); for (const m of Object.values(this.P)) q.add(new T.Mesh(this.quad.geometry, m)); q.add(new T.Mesh(this.quad.geometry, this.statics[0].userData.depth)); await Promise.all([this.gl.compileAsync(this.scene, this.cam), this.gl.compileAsync(q, this.quadCam)]); }
  rooms(on) { for (const o of this.statics) o.visible = on && !o.userData.only; }

  /* ---- light ---- */
  sun(az, el, power, color) {
    const { cos, sin } = Math, d = this.U.uSunDir.value.set(-sin(az) * cos(el), cos(az) * cos(el), -sin(el)), key = `${az.toFixed(4)} ${el.toFixed(4)}`; this.U.uSunCol.value.set(...color).multiplyScalar(power); if (power <= 0 || (!this.sunDirty && this.sunKey === key)) return; this.sunKey = key; this.sunDirty = false;
    const box = []; for (const x of [6.3, 13.6]) for (const y of [-0.6, 7]) for (const z of [0, 3.6]) box.push(new V3(x, y, z)); const eye = this.lightCamera(d, box, this.sunMap, "sun", this.U.uSunK.value, 1.2); this.drawDepth(this.sunMap, eye, (o) => !/^(floor|rug|ceiling)$/.test(o.userData.group) && !/sheer|glow/.test(o.userData.mat));
  }

  /* ---- cloth ---- */
  /** f: { tile, size: [w, h] in metres, gloss, relief, case, cut: [border, 0, which], back } */
  wear(slot, side, f) { const w = this.wears[slot]; w["uTile" + side].value = f.tile; w["uCase" + side].value = f.case || f.tile; w["uFab" + side].value.set(...f.size, f.gloss, f.relief); w["uCut" + side].value.set(...f.cut, 0); w["uBack" + side].value.set(...(f.back || [0, 0, 0]), f.back ? 1 : 0); this.dirty = true; }

  /** Which cloth lies under a point of the canvas (0..1 from the upper left)? Draws one single point with numbers for colours. later: answer when the graphics chip has time. */
  at(x, y, later = false) {
    if (!this.statics.length) return later ? Promise.resolve(null) : null; const { gl, cam } = this; this.probeMap ??= new T.WebGLRenderTarget(1, 1, { depthBuffer: true }); this.ids ??= new Map();
    const P = cam.projectionMatrix, keep = P.clone(), W = 900, H = 900, k = new T.Matrix4().set(W, 0, 0, W * (1 - 2 * x), 0, H, 0, H * (2 * y - 1), 0, 0, 1, 0, 0, 0, 0, 1); P.premultiply(k); const swap = [];
    for (const o of this.statics) { swap.push([o, o.material, o.visible]); const d = o.userData, s = d.mats?.[0]?.userData.slot, i = s ? SLOTS.indexOf(s) + 1 : 0, key = i + ":" + d.body; if (/sheer/.test(d.mat) || d.only) { o.visible = false; continue; } if (!this.ids.has(key)) this.ids.set(key, new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: S.depthVertex, fragmentShader: PICK, uniforms: { uLo: o.material.uniforms.uLo, uSpan: o.material.uniforms.uSpan, uId: u(i) }, side: T.DoubleSide })); o.material = this.ids.get(key); }
    this.back.visible = false; gl.setRenderTarget(this.probeMap); gl.setClearColor(0, 1); gl.clear(true, true, false); gl.render(this.scene, cam); this.back.visible = true; for (const [o, m, v] of swap) { o.material = m; o.visible = v; } P.copy(keep); const b = new Uint8Array(4), name = () => SLOTS[b[0] - 1] || null;
    if (later) return gl.readRenderTargetPixelsAsync(this.probeMap, 0, 0, 1, 1, b).then(name, () => null); gl.readRenderTargetPixels(this.probeMap, 0, 0, 1, 1, b); return name();
  }
}
