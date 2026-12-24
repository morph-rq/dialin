// The runway. Every robe is a body made of its two photographs: front and back lie on a relief and hang as cloth from a brass rail.
// Where a robe is depends only on `at` (the number of the robe in front, with fractions), so the queue can be pushed both ways at any speed;
// swinging, lagging hems and flying sleeves are springs that answer to that movement.
import * as T from "../demo/lib/three.module.min.js";
import { LOOKS, TILE } from "./robes.js";
/** A picture. When the line drops it is asked for again. */
async function get(url) { for (let n = 0; ; n++) try { const r = await fetch(url); if (!r.ok) throw Object.assign(Error(url + " " + r.status), { final: r.status < 500 && r.status !== 429 }); return await r.blob(); } catch (e) { if (n > 3 || e.final) throw Object.assign(e, { lost: !e.final }); await new Promise((go) => setTimeout(go, 500 * 2 ** n)); } }
const { sin, cos, exp, abs, min, max, PI, hypot, round, atan, sqrt } = Math, step = (a, b, x) => { x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
const EYE = 0.96, FAR = 5.2, WALL = -9, RAIL = 2.36, NECK = 1.58, F = (n) => Number(n).toFixed(5);

/* ---- the room: polished stone, a plaster wall out of focus, a lit arch the robes come from ---- */
const ROOM_V = `varying vec3 ray; uniform vec4 frame; void main() { vec2 q = position.xy * .5 + .5; ray = vec3(mix(frame.x, frame.y, q.x), mix(frame.z, frame.w, q.y), -${F(FAR)}); gl_Position = vec4(position.xy, 1., 1.); }`;
const ROOM_F = `
precision highp float;
varying vec3 ray; uniform vec3 tone, eye; uniform vec4 way; uniform float drift, dusk;
float soft(float d, float w) { return smoothstep(w, -w, d); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
vec3 wall(vec2 p, float blur) {
  vec2 o = (p - vec2(-2.2, 2.7)) * vec2(.2, .3);
  float l = .9 + .15 * exp(-dot(o, o));
  float x = p.x - p.y * .62 + 4.4 - drift * .05, day = 0.;
  day += soft(abs(x) - .56, .2 + blur) + soft(abs(x - 1.45) - .56, .2 + blur) + soft(abs(x - 2.9) - .56, .2 + blur);
  l += .085 * day * soft(abs(p.y - 2.2) - 1.7, .7 + blur);
  vec3 c = tone * l;
  vec2 a = vec2(p.x - way.z, p.y); float d = a.y < 2.05 ? abs(a.x) - 1.2 : length(a - vec2(0., 2.05)) - 1.2, k = soft(d, .1 + blur);
  c *= 1. - .16 * exp(-max(d, 0.) * max(d, 0.) * 9.) * (1. - k);
  vec3 glow = mix(vec3(1., .962, .885), tone, .12) * (1.03 - .07 * abs(a.y - 1.4) - .1 * smoothstep(.5, 1.25, abs(a.x)));
  return mix(c, glow, k);
}
void main() {
  vec3 c, e = eye; float down = -ray.y;
  vec3 onWall = e + ray * ((${F(WALL)} - e.z) / ray.z);
  if (down <= 0. || onWall.y > .6) c = wall(onWall.xy, .05);
  else {
    float t = e.y / max(down, 1e-4); vec3 p = e + ray * t; if (p.z < ${F(WALL)}) p = vec3(onWall.x, 0., ${F(WALL)});
    float along = p.x * way.x - p.z * way.y, across = p.x * way.y + p.z * way.x;
    vec3 stone = tone * (.93 + .05 * exp(-dot(p.xz, p.xz) * .5));
    float grain = noise(p.xz * vec2(1.1, 2.3)) * .6 + noise(p.xz * 5.1 + 7.) * .4; stone *= 1. + (grain - .5) * .05;
    float fw = max(fwidth(across), 1e-4), side = abs(across), lane = clamp((.86 - side) / fw + .5, 0., 1.);
    stone *= mix(.955, 1.035, lane);
    float jw = max(fwidth(along), 1e-4), j = abs(fract(along / 1.72 + .3) - .5) * 1.72; stone *= 1. - .1 * clamp(1. - j / jw, 0., 1.) * min(1., .004 / jw * 2.) ;
    float lineW = .008, line = clamp((lineW - abs(side - .86)) / fw + .5, 0., 1.) * min(1., lineW * 2. / fw + .2);
    vec3 up = vec3(ray.x, -ray.y, ray.z), w2 = p + up * ((${F(WALL)} - p.z) / up.z);
    float graze = 1. - normalize(up).y, sheen = .1 + .62 * pow(graze, 7.);
    stone = mix(stone, wall(w2.xy, .5) * .985, sheen);
    c = mix(stone, mix(vec3(.62, .45, .2), vec3(1., .86, .58), sheen * 1.3 + .12), line * .8);
    c = mix(c, wall(onWall.xy, .05), smoothstep(-.02, .6, onWall.y));
  }
  vec2 s = gl_FragCoord.xy; c += (hash(s) + hash(s + 17.3) - 1.) / 255.;
  gl_FragColor = vec4(c, 1.);
}`;

/* ---- a robe ---- */
const ROBE_V = `
uniform sampler2D relief; uniform vec2 tile, size; uniform vec4 lean; uniform vec3 pos, turn; uniform float side, arm, time, seed, gap;
varying vec2 at; varying vec3 N, P;
const vec2 ONE = vec2(${F(TILE.nx)}, ${F(TILE.ny)}), ALL = ONE * vec2(${F(TILE.cols)}, ${F(TILE.rows)});
float deep(vec2 p) { return texture(relief, (tile + clamp(p * ONE, vec2(.5), ONE - .5)) / ALL).r * ${F(TILE.deep)}; }
vec3 cloth(vec2 p) {
  float h = p.y, sleeve = smoothstep(arm * .92, arm * 1.35, abs(p.x - .5)) * smoothstep(.12, .32, h);
  vec3 q = vec3((p.x - .5) * size.x * side, gap - h * size.y, deep(p) * side);
  q.z += turn.z * (h * h * .036 * sin(q.x * 7.5 + h * 5.5 - time * 5.6 + seed) + sleeve * .016 * sin(h * 10. - time * 4.6 + seed));
  q.x += turn.z * h * h * .013 * sin(h * 7. + time * 4.1 + seed);
  float a = turn.x + turn.y * (h * h + sleeve * .6), c = cos(a), s = sin(a);
  q = vec3(q.x * c + q.z * s, q.y, q.z * c - q.x * s);
  float l = ${F(RAIL - NECK)} - q.y;
  q.x += lean.x * l + lean.y * h * h; q.z += lean.z * l + lean.w * (h * h + sleeve * .35);
  return q + pos;
}
void main() {
  at = position.xy; vec3 a = cloth(at), b = cloth(at + vec2(.014, 0.)), c = cloth(at + vec2(0., .01));
  N = cross(c - a, b - a); P = a;
#ifdef MIRROR
  a.y = -a.y;
#endif
#ifdef SHADE
  a = vec3(a.x + a.y * .34, .002, a.z - a.y * .46);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(a, 1.);
}`;
const ROBE_F = `
precision highp float;
uniform sampler2D map; uniform vec4 air; uniform vec3 tone; uniform float side, gloss;
varying vec2 at; varying vec3 N, P;
/** The picture out of focus: four looks at a coarser level of it, so that no squares show. */
vec4 soft(vec2 uv, float level) { vec2 o = exp2(level) / vec2(textureSize(map, 0)) * .5; return .25 * (textureLod(map, uv + o, level) + textureLod(map, uv - o, level) + textureLod(map, uv + vec2(o.x, -o.y), level) + textureLod(map, uv + vec2(-o.x, o.y), level)); }
float level(vec2 uv) { vec2 z = vec2(textureSize(map, 0)), a = dFdx(uv) * z, b = dFdy(uv) * z; return max(0., .5 * log2(max(min(dot(a, a), dot(b, b)), 1e-6))); }
void main() {
  vec2 uv = vec2((at.x + (side < 0. ? 1. : 0.)) * .5, at.y);
#ifdef SHADE
  float a = soft(uv, 3.9 + P.y * .9).a ;
  gl_FragColor = vec4(tone * vec3(.40, .33, .27), 1.) * a * air.z * .5 * (1. - .4 * P.y) * (1. - air.y);
#else
#ifdef MIRROR
  vec4 c = soft(uv, level(uv) + 1.7 + P.y * 1.8 + max(air.x, 0.) * .7);
  gl_FragColor = c * (.3 * exp(-P.y * 1.7) * air.z * (1. - air.y * .7));
#else
  vec4 c = air.x > .05 ? soft(uv, level(uv) + air.x) : texture(map, uv, air.x);
  if (c.a * air.z < .008) discard;
  vec3 n = normalize(N), v = normalize(cameraPosition - P), key = normalize(vec3(-.5, .52, .69));
  float k = max(0., (dot(n, key) + .32) / 1.32), f = mix(1., (.5 + .68 * k) / (.5 + .68 * .762), .86), edge = 1. - max(dot(n, v), 0.);
  vec3 col = c.rgb * f + c.a * vec3(1., .9, .74) * .2 * edge * edge * edge * max(0., dot(n, vec3(.75, .2, -.35)) + .35);
  vec3 h = normalize(key + v); float s = pow(max(dot(n, h), 0.), 18.);
  col += gloss * c.rgb * (s * 1.1 + edge * edge * .8);
  col = mix(col, tone * c.a, air.y);
  gl_FragColor = vec4(col, c.a) * air.z;
#endif
#endif
}`;

/* ---- brass: wires and rail, never thinner than a pixel ---- */
const WIRE_V = `uniform vec3 pos; uniform vec4 lean, air; uniform vec2 px; varying float K, E; void main() { float up = position.y, l = ${F(RAIL - NECK)};
  vec3 a = pos + vec3(lean.x * l, -.035, lean.z * l), b = vec3(pos.x, ${F(RAIL)}, pos.z); vec4 q = projectionMatrix * viewMatrix * vec4(mix(a, b, up), 1.); float real = .0026 * projectionMatrix[0][0] / q.w / px.x, w = max(real, .75);
  K = min(1., real / w) * air.z * (1. - air.y); E = position.x; q.x += position.x * w * px.x * q.w * 2.; gl_Position = q; }`;
const WIRE_F = `precision highp float; varying float K, E; void main() { vec3 c = mix(vec3(.42, .29, .12), vec3(1., .87, .6), smoothstep(-.9, .1, E) * smoothstep(1., .1, E)); gl_FragColor = vec4(c, 1.) * K; }`;
const RAIL_V = `uniform vec4 way; uniform vec2 px; varying float K, E, Z; void main() { float s = mix(-1.5, 11., position.y); vec3 a = vec3(s * way.x, ${F(RAIL)}, -s * way.y); vec4 q = projectionMatrix * viewMatrix * vec4(a, 1.); float real = .011 * projectionMatrix[1][1] / q.w / px.y, w = max(real, .8);
  K = min(1., real / w) * smoothstep(10., 7.2, s); E = position.x; Z = s / 11.; q.y += position.x * w * px.y * q.w * 2.; gl_Position = q; }`;
const RAIL_F = `precision highp float; uniform vec3 tone; varying float K, E, Z; void main() { vec3 c = mix(vec3(.4, .27, .1), vec3(1., .88, .62), smoothstep(-.6, .45, E) * smoothstep(1.05, .4, E)); gl_FragColor = vec4(mix(c, tone, .1 + .55 * max(Z, 0.)), 1.) * K; }`;

const GLOSS = { silk: 0.3, velvet: 0.16 };
export class Runway {
  constructor(canvas, tell, { calm = false, quality = null } = {}) {
    this.c = canvas; this.tell = tell; this.calm = calm; this.level = quality ?? (matchMedia("(pointer:coarse)").matches ? 1 : 2); this.scale = 1;
    this.r = new T.WebGLRenderer({ canvas, antialias: this.level > 0, alpha: false, powerPreference: "high-performance", stencil: false }); this.r.outputColorSpace = T.LinearSRGBColorSpace; this.r.autoClear = false; T.ColorManagement.enabled = false;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(); this.cam.matrixAutoUpdate = false; this.cam.position.set(0, EYE, FAR);
    this.at = 0; this.v = 0; this.aim = 0; this.time = 0; this.idle = 0; this.spin = { y: 0, v: 0, to: 0, held: false }; this.fx = 0.44; this.fxTo = 0.44; this.look = { x: 0, y: 0, tx: 0, ty: 0 }; this.big = new Map(); this.angle = 0.44;
    this.share = { tone: { value: new T.Vector3(0.8, 0.74, 0.65) }, time: { value: 0 }, relief: { value: null }, way: { value: new T.Vector4(sin(0.44), cos(0.44), 4, 0) }, px: { value: new T.Vector2(1, 1) }, eye: { value: this.cam.position }, frame: { value: new T.Vector4() }, drift: { value: 0 }, dusk: { value: 0 } }; this.toneTo = new T.Vector3().copy(this.share.tone.value);
    const tri = new T.BufferGeometry(); tri.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const flat = (vertexShader, fragmentShader, uniforms, order, geo) => { const m = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: order > 0, depthWrite: false, transparent: order > 0, blending: order > 0 ? T.CustomBlending : T.NoBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = order; this.scene.add(m); return m; };
    this.flat = flat; this.room = flat(ROOM_V, ROOM_F, this.share, 0, tri);
    const strip = new T.BufferGeometry(); strip.setAttribute("position", new T.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0]), 3)); strip.setIndex([0, 1, 2, 2, 1, 3]); this.strip = strip; this.rail = flat(RAIL_V, RAIL_F, this.share, 90, strip);
    const grid = (nx, ny) => { const g = new T.BufferGeometry(), p = [], ix = []; for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) p.push(x / (nx - 1), y / (ny - 1), 0); for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) { const a = y * nx + x, b = a + 1, c = a + nx, d = c + 1; ix.push(a, c, b, b, c, d); } g.setAttribute("position", new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix); return g; };
    this.fine = grid(TILE.nx, TILE.ny); this.rough = grid(29, 45); this.robes = LOOKS.map((l, i) => this.make(l, i));
  }
  make(l, i) {
    const own = { pos: { value: new T.Vector3(0, NECK, 0) }, turn: { value: new T.Vector3() }, lean: { value: new T.Vector4() }, air: { value: new T.Vector4(0, 0, 1, 0) }, size: { value: new T.Vector2(TILE.wide * l.metre, TILE.tall * l.metre) }, arm: { value: l.arm }, gap: { value: TILE.gap * l.metre }, seed: { value: i * 2.4 }, gloss: { value: GLOSS[l.g] || 0 }, map: { value: null }, small: { value: null } }, col = l.i % TILE.cols, row = Math.floor(l.i / TILE.cols) * 2;
    const part = (side, define, order, geo) => { const u = { ...this.share, ...own, side: { value: side }, tile: { value: new T.Vector2(col * TILE.nx, (row + (side < 0 ? 1 : 0)) * TILE.ny) } }; if (define) u.map = own.small; const m = new T.Mesh(geo, new T.ShaderMaterial({ vertexShader: ROBE_V, fragmentShader: ROBE_F, uniforms: u, defines: define ? { [define]: 1 } : {}, transparent: true, depthWrite: !define, side: define === "MIRROR" ? T.BackSide : define ? T.DoubleSide : T.FrontSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.visible = false; m.renderOrder = order; this.scene.add(m); return m; };
    const wire = this.flat(WIRE_V, WIRE_F, { ...this.share, ...own }, 95, this.strip); wire.visible = false;
    return { l, i, own, wire, front: part(1, "", 100, this.rough), back: part(-1, "", 100, this.rough), shade: part(1, "SHADE", 40, this.rough), glass: part(1, "MIRROR", 20, this.rough), glass2: part(-1, "MIRROR", 20, this.rough), n: i, slot: i, sv: 0, show: 1, x: 0, z: 0, vx: 0, vz: 0, th: [0, 0, 0, 0], hem: [0, 0, 0, 0], tw: 0, twv: 0, yaw: 0, yv: 0, flow: 0, fresh: true };
  }

  /* ---- pictures ---- */
  async picture(url, mip = true) {
    const b = await get(url), im = await createImageBitmap(b, { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" });
    const t = new T.Texture(im); t.flipY = false; t.colorSpace = T.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = mip ? 4 : 1; t.needsUpdate = true; return t;
  }
  async load(progress) {
    let n = 0; const order = [...this.robes].sort((a, b) => abs(a.n - this.aim) - abs(b.n - this.aim)), first = order.slice(0, 7), one = async (r) => { r.own.small.value = await this.picture(`r/${r.l.id}-s.webp`); r.own.map.value ||= r.own.small.value; this.idle = 0; progress?.(++n / 8); };
    await Promise.all([this.picture("r/relief.webp", false).then((t) => { this.share.relief.value = t; progress?.(++n / 8); }), ...first.map(one)]);
    (async () => { const rest = order.slice(7); while (rest.length) await Promise.all(rest.splice(0, 4).map((r) => one(r).catch(console.error))); })();
  }
  /** The robe in front, and the next one, get their large pictures. */
  sharp(r) { if (this.big.has(r.i)) { const t = this.big.get(r.i); this.big.delete(r.i); this.big.set(r.i, t); return; } this.big.set(r.i, null); this.picture(`r/${r.l.id}.webp`).then((t) => { if (!this.big.has(r.i)) return t.dispose(); this.big.set(r.i, t); r.own.map.value = t; this.idle = 0; while (this.big.size > 5) { const [k, old] = this.big.entries().next().value; this.big.delete(k); const q = this.robes[k]; q.own.map.value = q.own.small.value; old?.dispose(); } }, () => this.big.delete(r.i)); }

  /* ---- the picture's frame: the robe in front keeps its size, the wall behind is wide or narrow ---- */
  resize(w, h) { this.W = w; this.H = h; const d = min(devicePixelRatio || 1, this.level > 1 ? 2 : this.level ? 1.75 : 1.25) * this.scale; this.r.setPixelRatio(d); this.r.setSize(w, h, false); const a = w / h; this.tall = max(2.08, 1.12 / a); this.angle = mix(0.27, 0.44, step(0.7, 1.4, a)); this.base = a < 1 ? 0.1 : 0.13; this.share.way.value.set(sin(this.angle), cos(this.angle), sin(this.angle) * 10.4 + 0.25, 0); this.share.px.value.set(1 / (w * d), 1 / (h * d)); this.idle = 0; }
  lens() {
    const n = 0.5, f = 40, w = (this.tall * this.W) / this.H, x0 = -this.fx * w - this.look.x, x1 = x0 + w, y0 = -this.base - EYE - this.look.y, y1 = y0 + this.tall, k = n / FAR; this.cam.position.set(this.look.x, EYE + this.look.y, FAR); this.cam.matrixWorld.makeTranslation(this.look.x, EYE + this.look.y, FAR); this.cam.matrixWorldInverse.copy(this.cam.matrixWorld).invert(); this.cam.projectionMatrix.makePerspective(x0 * k, x1 * k, y1 * k, y0 * k, n, f); this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert(); this.share.frame.value.set(x0, x1, y0, y1);
  }
  /** Metres in the plane of the front robe under a point of the canvas. */
  metres(x, y) { const w = (this.tall * this.W) / this.H; return [(x / this.W - this.fx) * w, (1 - y / this.H) * this.tall - this.base]; }

  /* ---- who is where ---- */
  place(s) {
    const u = s >= 0 ? s * 0.7 + 0.62 * (1 - exp(-2.3 * s)) : s * 0.9 - 1.05 * (1 - exp(1.9 * s)), a = this.angle;
    return { x: sin(a) * u, z: -cos(a) * u, yaw: s >= 0 ? -a * step(0.03, 0.95, s) : -a * 1.7 * step(0, 0.9, -s), fade: step(-0.72, -0.12, s) * step(17, 13, s), fog: s > 0.8 ? min(0.62, 1 - exp(-(s - 0.8) * 0.075)) : 0, blur: s > 0.7 ? min(2.9, (s - 0.7) * 0.36) : s < 0 ? -s * 2.4 : -0.35 };
  }
  set list(ids) { const order = new Map(ids.map((id, n) => [id, n])); for (const r of this.robes) { const n = order.get(r.l.id); r.gone = n === undefined; if (!r.gone) { if (r.show < 0.02) { r.slot = n; r.fresh = true; } r.n = n; } } this.count = ids.length; this.idle = 0; }
  get front() { const n = round(this.at); return this.robes.find((r) => !r.gone && r.n === n) || null; }
  /** The robe under the pointer: the one in front, or one of the queue. */
  hit(x, y) { const [mx, my] = this.metres(x, y); if (my < 0.05 || my > 1.75) return null; let best = null, d = 1e9; for (const r of this.robes) { if (r.gone || r.show < 0.5) continue; const s = r.slot - this.at; if (s < -0.5 || s > 12) continue; const k = FAR / (FAR - r.z), px = (r.x - this.look.x) * k + this.look.x, half = (s < 0.5 ? 0.42 : 0.3) * k; if (abs(mx - px) < half && s < d) { d = s; best = r; } } return best; }
  drag(dx) { const s = this.spin; s.held = true; const d = (dx / this.W) * this.tall * (this.W / this.H) * 3.1; s.y += d; s.v = mix(s.v, d * 60, 0.35); this.idle = 0; }
  drop() { const s = this.spin; if (!s.held) return; s.held = false; s.to = round((s.y + max(-2.2, min(2.2, s.v * 0.16))) / PI) * PI; this.idle = 0; this.tell("side", round(s.to / PI) % 2 !== 0); }
  face(back) { const s = this.spin; s.to = round(s.y / PI) * PI; if ((round(s.to / PI) % 2 !== 0) !== back) s.to += PI; this.idle = 0; this.tell("side", back); }
  twirl() { this.spin.to = round(this.spin.y / PI) * PI + 2 * PI; this.slow = true; this.idle = 0; }

  /* ---- one moment ---- */
  move(dt) {
    this.time += dt; this.share.time.value = this.time % 1000; const far = this.aim - this.at, w = abs(far) > 2.5 ? 6.5 : 4.1; this.v += (w * w * far - 2 * w * this.v) * dt; this.at += this.v * dt; if (this.calm) { this.at = this.aim; this.v = 0; }
    const s = this.spin; if (!s.held) { const q = this.slow ? 2.1 : 4.6; s.v += (q * q * (s.to - s.y) - 1.7 * q * s.v) * dt; s.y += s.v * dt; if (this.slow && abs(s.to - s.y) < 0.03) this.slow = false; } if (abs(this.v) > 0.55 && !s.held && s.to !== 0 && abs(this.aim - this.at) > 0.4) { s.to = 0; s.y = ((s.y + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; this.slow = false; this.tell("side", false); }
    const l = this.look; l.x += (l.tx - l.x) * min(1, dt * 4); l.y += (l.ty - l.y) * min(1, dt * 4); this.fx += (this.fxTo - this.fx) * min(1, dt * 5); this.share.tone.value.lerp(this.toneTo, min(1, dt * 2.6)); this.share.drift.value += (this.at - this.share.drift.value) * min(1, dt * 1.5);
    for (const r of this.robes) {
      r.show += ((r.gone ? 0 : 1) - r.show) * min(1, dt * (r.gone ? 9 : 5)); const goal = r.n; r.sv += (30 * (goal - r.slot) - 11 * r.sv) * dt; r.slot += r.sv * dt; const q = r.slot - this.at; r.on = q > -1 && q < 17 && r.show > 0.01; if (!r.on) { r.fresh = true; continue; }
      const p = this.place(q), near = 1 - step(0.1, 0.75, abs(q)), yaw = p.yaw + s.y * near;
      if (r.fresh) { r.x = p.x; r.z = p.z; r.yaw = yaw; r.vx = r.vz = r.yv = r.flow = r.tw = r.twv = 0; r.th.fill(0); r.hem.fill(0); r.fresh = false; }
      const lim = (v, m) => max(-m, min(m, v)), vx = (p.x - r.x) / dt, vz = (p.z - r.z) / dt, yv = (yaw - r.yaw) / dt, ax = lim((vx - r.vx) / dt, 14), az = lim((vz - r.vz) / dt, 14), ya = lim((yv - r.yv) / dt, 60); r.x = p.x; r.z = p.z; r.vx = vx; r.vz = vz; r.yaw = yaw; r.yv = yv; r.p = p;
      for (const [k, a] of [[0, ax], [2, az]]) { r.th[k + 1] += (-6.4 * r.th[k] - 2.5 * r.th[k + 1] - a * 0.17) * dt; r.th[k] += r.th[k + 1] * dt; const lag = -r.th[k + 1] * 0.2 - a * 0.004; r.hem[k + 1] += (46 * (lag - r.hem[k]) - 7.5 * r.hem[k + 1]) * dt; r.hem[k] += r.hem[k + 1] * dt; }
      r.twv += (-34 * r.tw - 5.2 * r.twv - ya * 0.55) * dt; r.tw += r.twv * dt; r.flow += (min(1.25, hypot(vx, vz) * 0.55 + abs(yv) * 0.24) + 0.05 * exp(-this.idle * 0.35) - r.flow) * min(1, dt * 3.5);
    }
  }
  tick(dt) {
    if (!this.share.relief.value || !this.W) return false; const n = dt > 0 ? Math.ceil(dt / (1 / 90)) : 0; for (let i = 0; i < n; i++) this.move(dt / n); this.idle += dt; const still = this.idle > 7 && abs(this.v) < 0.002 && abs(this.aim - this.at) < 0.002; if (still && !this.force) return false; this.force = false; if (abs(this.v) > 0.004 || abs(this.spin.v) > 0.01 || this.spin.held || hypot(this.look.tx - this.look.x, this.look.ty - this.look.y) > 0.002) this.idle = min(this.idle, 1);
    const air = exp(-this.idle * 0.35); this.lens();
    for (const r of this.robes) {
      const on = r.on && r.own.small.value; for (const k of ["front", "back", "shade", "glass", "glass2", "wire"]) r[k].visible = !!on; if (!on) continue; const q = r.slot - this.at, p = r.p, o = r.own, near = abs(q) < 1.4, turned = cos(r.yaw) < 0, edge = abs(sin(r.yaw)) > 0.2;
      o.pos.value.set(r.x, NECK, r.z); o.turn.value.set(r.yaw, max(-1.1, min(1.1, r.tw)), r.flow); o.lean.value.set(r.th[0] + 0.0022 * air * sin(this.time * 1.1 + r.i), r.hem[0], r.th[2] + 0.0018 * air * sin(this.time * 0.8 + r.i * 2), r.hem[2]); o.air.value.set(p.blur, p.fog, p.fade * r.show, 0);
      const geo = near && this.level > 0 ? this.fine : this.rough; r.front.geometry = r.back.geometry = geo; r.front.visible = !turned || edge; r.back.visible = turned || edge; r.glass.visible = !turned && this.level > 0; r.glass2.visible = turned && this.level > 0; const base = 1000 - round(q * 10) * 4; r.wire.renderOrder = base; r.front.renderOrder = base + (turned ? 1 : 2); r.back.renderOrder = base + (turned ? 2 : 1); r.glass.renderOrder = r.glass2.renderOrder = 60 - q; r.shade.renderOrder = 80 - q; if (abs(q) < 1.05 || (q > 0 && q < 1.6)) this.sharp(r);
    }
    this.r.clear(); this.r.render(this.scene, this.cam); this.calls = this.r.info.render.calls; this.tris = this.r.info.render.triangles; return true;
  }
}
