// Every surface of the residence is drawn by one program with a few variants. Lengths are metres, z is up.
export const HEAD = `precision highp float; precision highp int; precision highp sampler2DShadow; precision highp sampler3D;
#define PI 3.14159265
`;

// shared by all surfaces and by the backdrop: light codes, mirrors, soft shadows, the ivory studio
export const COMMON = /* glsl */ `
uniform vec2 uRes; uniform float uTime, uSeed;
uniform vec3 uPaper;                       // the page's ivory, as light
uniform vec2 uCode;                        // stored light: log(1 + k x)
uniform float uCodeMap; vec3 litMap(vec3 c) { return (exp2(c * uCodeMap) - 1.) / uCode.x; }
vec3 lit(vec3 c) { return (exp2(clamp(c, 0., 1.) * uCode.y) - 1.) / uCode.x; }
float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
float sat(float x) { return clamp(x, 0., 1.); }
float grain(vec2 p) { return fract(52.9829189 * fract(dot(p + uSeed * 5.588238, vec2(.06711056, .00583715)))); }
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }

// --- mirrors: panoramas blurred in steps of roughness
uniform sampler2D uMirDay, uMirEve, uMirStudio; uniform float uMirLevels[6];
vec2 pano(vec3 d) { return vec2(atan(d.x, d.y) / (2. * PI) + .5, asin(clamp(d.z, -1., 1.)) / PI + .5); }
float level(float r) { for (int i = 1; i < 6; i++) if (r < uMirLevels[i]) return float(i - 1) + (r - uMirLevels[i - 1]) / (uMirLevels[i] - uMirLevels[i - 1]); return 5.; }

#ifdef D3D                                    // Direct3D unrolls loops round the plain variant, which takes seconds to translate
#define COMPARE(t, p) textureGrad(t, p, vec2(0.), vec2(0.))
#else
#define COMPARE(t, p) textureLod(t, p, 0.)
#endif
// --- soft shadows from one far light: first look how far the blockers are, then blur by that much
float shade(sampler2D depth, sampler2DShadow test, mat4 m, vec3 p, vec3 n, vec3 l, vec4 k, int taps) {
  // k: size of the map in metres, its depth in metres, softness (metres of blur per metre of distance), least blur
  float slope = 1. - sat(dot(n, l));
  vec4 q = m * vec4(p + n * (.006 + .02 * slope) * (k.w / .012), 1.);
  vec3 s = q.xyz * .5 + .5;
  if (s.x <= .002 || s.y <= .002 || s.x >= .998 || s.y >= .998 || s.z >= 1.) return 1.;
  vec2 ts = vec2(textureSize(depth, 0)), as = vec2(1., ts.x / ts.y);
  float a0 = grain(gl_FragCoord.xy) * 6.2831853, far = 0., hits = 0., reach = k.z * 2.2 / k.x;
  for (int i = 0; i < 8; i++) { float r = sqrt((float(i) + .5) / 8.), a = a0 + float(i) * 2.3999632;
    float d = textureLod(depth, s.xy + vec2(cos(a), sin(a)) * as * r * reach, 0.).r; if (d < s.z - .0008) { far += d; hits++; } }
  if (hits < .5) return 1.; if (hits > 7.5) return 0.;
  float gap = (s.z - far / hits) * k.y, blur = max(gap * k.z, k.w) / k.x, sum = 0.;
  for (int i = 0; i < taps; i++) { float r = sqrt((float(i) + .5) / float(taps)), a = a0 + 1. + float(i) * 2.3999632;
    sum += COMPARE(test, vec3(s.xy + vec2(cos(a), sin(a)) * as * r * blur, s.z - .0006 - blur * .12)); }
  return sum / float(taps);
}
uniform sampler2D uSunDepth; uniform sampler2DShadow uSunTest; uniform mat4 uSunMat; uniform vec3 uSunDir, uSunCol; uniform vec4 uSunK;
uniform sampler2D uKeyDepth; uniform sampler2DShadow uKeyTest; uniform mat4 uKeyMat; uniform vec3 uKeyDir, uKeyCol; uniform vec4 uKeyK;
uniform int uTaps;

// --- the ivory studio: a floor that runs into the page, a shallow arch behind the piece
uniform vec4 uStage;      // place of the piece on the floor (xyz) and how much of the studio's own light there is
uniform vec4 uStageDir;   // heading of the presentation camera (xy), -, strength of the arch
uniform vec3 uArch;       // half its width, where the curve begins, how far behind the piece it stands
uniform float uPixel;     // width of one screen point at a distance of one metre
uniform float uGround;    // how high the floor of the studio lies
uniform vec4 uHang;       // for a picture on the wall: half width, half height, how far from the wall, 1 = it hangs
uniform sampler2D uUnder; uniform vec4 uUnderK;   // light on the floor beneath the piece: half width, cos and sin of its turn, strength
uniform sampler2D uGlass; uniform float uGlossy;  // what a polished floor mirrors
float under(vec2 d) {     // 1 = open floor
  vec2 q = vec2(d.x * uUnderK.y + d.y * uUnderK.z, -d.x * uUnderK.z + d.y * uUnderK.y) / uUnderK.x * .5 + .5;
  if (q.x < 0. || q.y < 0. || q.x > 1. || q.y > 1.) return 1.;
  float a = textureLod(uUnder, q, 0.).a * 1.25, rim = smoothstep(0., .12, min(min(q.x, q.y), min(1. - q.x, 1. - q.y)));
  return mix(1., clamp(a, 0., 1.), rim * uUnderK.w);
}
float arch(vec2 p, float half_, float spring) { // distance to an arched opening standing on the floor, negative inside
  if (p.y > spring) return length(p - vec2(0., spring)) - half_;
  return max(abs(p.x) - half_, -p.y);
}
uniform float uPage;      // how bright the page is: 1, or less for a lamp that shall shine
uniform vec4 uLamp;       // where a lamp's bulb is, and how strongly it burns
vec3 lamp(vec3 p, vec3 n) { // light through the open rims of a drum shade, and a little through its cloth
  vec3 v = p - uLamp.xyz; float r2 = dot(v, v), rho = length(v.xy) + 1e-3, open = smoothstep(.30, .52, abs(v.z) / rho), c = max(dot(n, -v) / sqrt(r2), 0.);
  return vec3(1., .80, .52) * uLamp.w * c * (open * .62 + .13) / (r2 + .16);
}
vec3 studio(vec3 ro, vec3 rd, float key) {
  vec2 h = uStageDir.xy, side = vec2(h.y, -h.x);   // h points from the camera to the piece
  vec3 o = ro - uStage.xyz; o.z = ro.z - uGround;
  vec3 paper = uPaper * uPage, col = paper;
  if (uHang.w > 0.) {      // the wall stands right behind the picture; light falls from upper left
    float t = dot(rd.xy, h); if (t <= 1e-4) return col; vec3 p = o + rd * ((uHang.z - dot(o.xy, h)) / t); vec2 q = vec2(dot(p.xy, side), p.z + uGround - uStage.z);
    float s1 = 0., s2 = 0.; { vec2 c = q - vec2(.05, -.07), a = smoothstep(vec2(-.10), vec2(.10), uHang.xy - abs(c)); s1 = a.x * a.y; c = q - vec2(.16, -.22); a = smoothstep(vec2(-.42), vec2(.42), uHang.xy - abs(c)); s2 = a.x * a.y; }
    return col * (1. - (s1 * .34 + s2 * .20) * uStage.w) * (1. - .05 * smoothstep(1.2, 4., length(q)));
  }
  float R = uArch.x, sp = uArch.y, back = uArch.z, z = max(R, .25) * .85;
  float tw = dot(rd.xy, h), dist = tw > 1e-4 ? (back - dot(o.xy, h)) / tw : 1e5, tf = rd.z < -1e-4 ? -o.z / rd.z : 1e5;
  vec3 w = o + rd * dist;                          // where the sight line meets the plane of the arch
  if (dist > 0. && uStageDir.w > 0.) {             // a shallow niche, lit from upper left: its left rim casts a soft shade inwards
    vec2 p = vec2(dot(w.xy, side), w.z);
    float d = arch(p, R, sp), px = max(dist * uPixel, .002), in_ = smoothstep(px, -px, d), dl = arch(p + vec2(-.13, .09) * z, R, sp);
    float inner = smoothstep(-.34 * z, .10 * z, dl) * in_, lit_ = smoothstep(.0, -.05 * z, d) * in_;
    float edge = (1. - in_) * smoothstep(.05 * z, 0., d) * sat(dot(normalize(vec2(p.x, max(p.y - sp, 0.)) + 1e-4), vec2(.8, -.35)) * .7 + .5);
    float fade = uStageDir.w * smoothstep(-.02, .55 * z, p.y);
    col *= 1. - fade * (inner * .135 + in_ * .035) + fade * edge * .04;
  }
  if (uLamp.w > 0. && dist > 0.) col += uPaper * lamp(vec3(w.xy + uStage.xy, w.z + uGround), vec3(-h, 0.));
  if (tf < 1e4) {
    vec3 f = o + rd * tf; vec2 d = f.xy;
    float open = under(d), pool = exp(-dot(d, d) / (4.5 * z * z)), s = mix(1., open, .93) * mix(1., mix(.60, 1., key), uStage.w);
    s *= 1. + .018 * pool * uStage.w;
    vec3 fl = paper * mix(vec3(s), pow(vec3(s), vec3(.90, 1., 1.16)), .55);  // shade on ivory is a little warm
    if (uLamp.w > 0.) fl += uPaper * lamp(vec3(d + uStage.xy, uGround), vec3(0., 0., 1.)) * mix(1., open, .6);
    if (uGlossy > 0.) { vec4 m = textureLod(uGlass, gl_FragCoord.xy / uRes, 2.2); float fr = (.04 + .26 * pow(1. - sat(-rd.z), 4.)) * uGlossy * uStage.w; fl = fl * (1. - m.a * fr) + m.rgb * fr; }
    col = mix(col, fl, smoothstep(1., 0., sat((dot(d, h) - back * .45) / (back * .55))));   // the floor melts into the wall before the arch
  }
  return col;
}
float keyShade(vec3 p, vec3 n) { return uKeyCol.r > 0. ? shade(uKeyDepth, uKeyTest, uKeyMat, p, n, -uKeyDir, uKeyK, uTaps) : 1.; }
float floorKey(vec3 ro, vec3 rd) { if (rd.z > -1e-4 || uKeyCol.r <= 0.) return 1.; vec3 p = ro + rd * ((uGround - ro.z) / rd.z);
  if (distance(p.xy, uStage.xy) > uUnderK.x * 1.6) return 1.; return keyShade(p, vec3(0., 0., 1.)); }
`;

// how much of a spot is still the room: a wave runs out from the piece that was chosen
export const WAVE = /* glsl */ `
uniform vec4 uWave[2]; uniform vec3 uWaveK[2];     // centre of the change and its radius; its width, whether it is on, which side stays real
uniform float uBig;                                // size of the grains: 1 for furniture, more for a house
uniform float uInk, uHold;                         // uHold: 1 = this piece stays, whatever the room does
uniform vec4 uHero;                                // middle and size of the chosen piece: nothing may stand before it
float vPen;                                        // how much pen a spot still carries: lines before the piece fade out
float wave(vec3 p, out float rim) {
  float real = 1.; rim = 0.;
  for (int i = 0; i < 2; i++) if (uWaveK[i].y > 0.) {
    vec3 d = p - uWave[i].xyz; float r = length(d.xy) + abs(d.z) * .42 + ((noise(p / uBig * 1.7) - .5) * .85 + (noise(p / uBig * 7.) - .5) * .16) * uBig;
    float k = (r - uWave[i].w) * uWaveK[i].z; real = min(real, smoothstep(-uWaveK[i].x, uWaveK[i].x, k));
    rim = max(rim, exp(-pow(abs(k + uWaveK[i].x * .2) / (.035 * uBig), 2.)) * uWaveK[i].y);
  }
  return real;
}
uniform vec4 uCut, uBound; uniform float uNear;
#ifdef HOUSE
#define PART (uHold < 1. || uSide != 0.)
uniform vec4 uOrder; uniform vec2 uOrderK;       // the order in which a body comes and goes: along a line (xyz, w) or outwards from a point (xyz, one over its reach); how soft, which of the two (0: grain by grain)
uniform vec4 uIsle; uniform float uIsleK;        // what is left of a room round the chosen piece: its middle and radius; how soft its edge is (0: all of the room)
uniform vec4 uIris; uniform vec3 uIrisK;         // the line inside which one piece takes the place of another: middle and half size on the screen; its shape (2 an oval, more: squarer), width of its edge in points, light on it
uniform float uSide;                             // over 0: this body is seen inside that line, under 0: outside, 0: the line does not concern it; how large the line is drawn for it
float remains(vec3 p, vec3 eye, out float rim) {
  rim = 0.; vPen = 1.; if (!PART) return 1.; if (distance(p, eye) < uNear) discard;
  float real = 1.;
  if (uHold < 1.) {
    if (uOrderK.y < .5) { if (uHold < grain(gl_FragCoord.xy) * .98 + .01) discard; }
    else { float s = uOrderK.x, n = uOrderK.y < 1.5 ? clamp(dot(p, uOrder.xyz) + uOrder.w, 0., 1.) : clamp(distance(p, uOrder.xyz) * uOrder.w, 0., 1.); n += (noise(p / uBig * 5.) - .5) * s * .5;
      real = smoothstep(n - s, n + s, uHold * (1. + 2.6 * s) - 1.3 * s); rim = exp(-pow((real - .5) / .2, 2.)); }
    if (uIsleK > 0.) { vec3 d = p - uIsle.xyz; real *= smoothstep(uIsle.w + uIsleK, uIsle.w - uIsleK, length(d.xy) + abs(d.z) * .45);
      if (uHero.w > 0. && real < .999) { vec3 v = p - eye, h = uHero.xyz - eye; float hl = length(h), along = dot(v, h / hl); if (along < hl - uHero.w * .4 && p.z > uGround + .02 && length(v - h / hl * along) < (uHero.w * 1.35 * along / hl + .12) && real < .25 + .5 * grain(gl_FragCoord.xy)) discard; } }
  }
  if (uSide != 0.) { float k = abs(uSide); vec2 d = max(abs(gl_FragCoord.xy / uRes - uIris.xy) / (uIris.zw * k), 1e-4); float r = min(pow(pow(d.x, uIrisK.x) + pow(d.y, uIrisK.x), 1. / uIrisK.x), 1e3), e = (1. - r) * k * min(uIris.z * uRes.x, uIris.w * uRes.y) / uIrisK.y;
    real *= smoothstep(-1., 1., e * sign(uSide)); rim = max(rim, exp(-e * e * 1.6) * uIrisK.z); }
  if (real <= .002 && uInk <= .004) discard; return real;
}
#else
#define PART (uHold < 1.)
float remains(vec3 p, vec3 eye, out float rim) {
  rim = 0.; vPen = 1.; if (uHold >= 1.) return 1.; if (dot(uCut.xyz, p) + uCut.w > 0. || distance(p, eye) < uNear || p.x < uBound.x || p.x > uBound.y || p.y < uBound.z || p.y > uBound.w) discard; // what the camera passes through on its way, and the wall it has stepped behind
  float real = wave(p, rim);
  if (uHold > 0.) { float n = noise(p / uBig * 9.) * .62 + noise(p / uBig * 31.) * .38, h = smoothstep(n - .1, n + .1, uHold * 1.2 - .1); rim = max(rim * (1. - h), exp(-pow((h - .5) / .16, 2.)) * .6); real = max(real, h); }
  if (uHero.w > 0. && real < .999) {
    vec3 v = p - eye, h = uHero.xyz - eye; float hl = length(h), along = dot(v, h / hl);
    if (along < hl - uHero.w * .4 && p.z > uGround + .02) { // the floor never hides anything
      float off = length(v - h / hl * along) / (uHero.w * 1.35 * along / hl + .12); vPen = smoothstep(1., 2.1, off); if (off < 1. && real < .25 + .5 * grain(gl_FragCoord.xy)) discard; }
    if (real <= .002 && uInk <= .004) discard;
  }
  return real;
}
#endif
`;

/** How a piece comes into being. uCome: how (1 its parts fly together, 2 turned on a lathe, 3 it fills like a cushion), how far (0..1), and its own size. */
const COME = /* glsl */ `
#ifdef PIECE
in float unit; uniform vec4 uCome;
vec3 come(vec3 p, vec3 n) {
  if (uCome.y >= 1.) return p; float h = clamp((p.z - uLo.z) / uSpan.z, 0., 1.), t = uCome.y, s = uCome.z;
  if (uCome.x < 1.5) { float k = clamp(t * 1.9 - unit * .55 - (uCome.w > 0. ? 1. - h : h) * .35, 0., 1.), e = 1. - k * k * (3. - 2. * k), a = unit * 251.; vec3 d = normalize(vec3(sin(a * 2.3), cos(a * 1.7), .55 + sin(a * 3.1))); return p + d * e * e * s * 1.3 + vec3(-p.y, p.x, 0.) * e * .9; }
  if (uCome.x < 2.5) { float k = smoothstep(h * .72, h * .72 + .28, t), a = (1. - k) * 7.; return vec3(mat2(cos(a), sin(a), -sin(a), cos(a)) * p.xy * k, mix(uLo.z, p.z, .25 + .75 * k)); }
  float k = smoothstep(h * .45, h * .45 + .55, t), over = 1. + .10 * sin(k * PI) ; return vec3(mix(vec2(uLo.x + uSpan.x * .5, uLo.y + uSpan.y * .5), p.xy, mix(.86, 1., k) * over), uLo.z + (p.z - uLo.z) * mix(.04, 1., k) * over) - n * (1. - k) * s * .02;
}
#endif
`;

export const vertex = HEAD + /* glsl */ `
in vec3 position; in vec2 nor;
#ifdef UV
in vec2 uv; uniform vec4 uUv; centroid out vec2 vUv;
#endif
#ifdef LMAP
in vec2 luv; centroid out vec2 vLuv;
#else
in vec3 day, eve; centroid out vec3 vDay, vEve;
  #ifdef LAMPS
in vec3 lamps; centroid out vec3 vLamps;
  #endif
#endif
#ifdef PIECE
in vec4 open; centroid out vec4 vOpen; flat out float vUnit;
#endif
#ifdef OWN
in vec3 own; centroid out vec3 vOwn;
#endif
#ifdef TINT
in vec4 tint; centroid out vec4 vTint; uniform int uAway;
#endif
uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uLo, uSpan;
centroid out vec3 vP; out vec3 vN, vO, vON; // vP inside the surface also at its very edge: a point beyond the wall would stand in the sun and draw a bright line
` + COME + /* glsl */ `
#ifdef SHEER
uniform float uTime;
#endif
void main() {
  vec3 p = position * uSpan + uLo;
  vec2 e = nor * 2. - 1.; vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  vO = p; vON = n = normalize(n);
#ifdef PIECE
  p = come(p, n); vUnit = unit;
#endif
#ifdef OWN
  vOwn = own;
#endif
#ifdef TINT
  vTint = tint;
#endif
  vec4 w = modelMatrix * vec4(p, 1.);
#ifdef TINT
  { int k = int(unit * 255. + .5); if (k < 31 && ((uAway >> k) & 1) == 1) w.xyz = modelMatrix[3].xyz - vec3(0., 0., 500.); }
#endif
  vP = w.xyz; vN = mat3(modelMatrix) * n;
#ifdef UV
  vUv = uv * uUv.zw + uUv.xy;
#endif
#ifdef LMAP
  vLuv = luv;
#else
  vDay = day; vEve = eve;
  #ifdef LAMPS
  vLamps = lamps;
  #endif
#endif
#ifdef PIECE
  vOpen = open;
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const depthVertex = HEAD + `in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uLo, uSpan; out float vZ;
#ifdef AWAY
uniform int uAway;
#endif
` + COME + `
void main() { vec3 p = position * uSpan + uLo;
#ifdef PIECE
  p = come(p, vec3(0.));
#endif
  vec4 w = modelMatrix * vec4(p, 1.);
#ifdef AWAY
  { int k = int(unit * 255. + .5); if (k < 31 && ((uAway >> k) & 1) == 1) w.xyz = modelMatrix[3].xyz - vec3(0., 0., 500.); }
#endif
  gl_Position = projectionMatrix * viewMatrix * w; vZ = gl_Position.z * .5 + .5; }`;
export const depthFragment = HEAD + `in float vZ; out vec4 o; void main() { o = vec4(vZ, 0., 0., 1.); }`;

export const fragment = HEAD + COMMON + WAVE + /* glsl */ `
uniform vec3 cameraPosition; uniform mat4 viewMatrix;
uniform vec3 uColor; uniform float uRough, uMetal, uCoat, uSheen, uBias, uSpec;
uniform float uDay, uEve;                          // how much of each baked light burns now
uniform vec3 uBoxLo, uBoxHi, uBoxAt; uniform vec2 uRoomLum;
uniform vec3 uGold; uniform float uFlip, uRim, uDim;
centroid in vec3 vP; in vec3 vN, vO, vON;
#ifdef UV
centroid in vec2 vUv;
#endif
#ifdef LMAP
centroid in vec2 vLuv; uniform sampler2D uLDay, uLEve, uLLamps;
#else
centroid in vec3 vDay, vEve;
  #ifdef LAMPS
centroid in vec3 vLamps;
  #endif
#endif
#ifdef LAMPS                                   // up to three lamps that can be switched: where each one is and how far its light has come; its light inside that distance and still outside it
uniform vec4 uLampAt[3]; uniform vec3 uLampNow[3], uLampWas[3];
vec3 lampLight(vec3 q, vec3 p) { vec3 c = vec3(0.); for (int i = 0; i < 3; i++) { float w = .5 + uLampAt[i].w * .22; c += q[i] * mix(uLampWas[i], uLampNow[i], smoothstep(w, -w, distance(p, uLampAt[i].xyz) - uLampAt[i].w)); } return c; }
#endif
#ifdef PIECE
uniform float uBurn;                           // how much of its own light a lamp gives just now
#define BURN uBurn
#else
#define BURN uEve
#endif
#ifdef PIECE
centroid in vec4 vOpen; flat in float vUnit; uniform float uIn; uniform mat4 uRigObj; uniform mat3 uStageRot; uniform float uGlow, uBulb, uWarm;
#endif
#ifdef OWN
centroid in vec3 vOwn;                             // light from the piece's own lamps
#endif
#ifdef SPREAD
uniform sampler2D uSpread, uSpreadOwn; uniform vec4 uSpreadAt;   // a floor's own picture of light: lower left corner, one over its size
#endif
#ifdef TINT
centroid in vec4 vTint;                            // colour and metal, point by point: a whole floor in one go
#endif
#ifdef TILE
uniform sampler2D uTile; uniform float uTileSize;
#endif
#ifdef PHOTO
uniform sampler2D uPhoto;
#endif
#ifdef WEAVE
uniform sampler2D uWeave; uniform float uWeaveSize, uWeaveK, uLinen;
#endif
#ifdef CLOTH                                   // a fabric from the stock, tried on: A lies there now, B comes over it
#ifndef WEAVE
uniform sampler2D uWeave;
#endif
uniform sampler2D uDyeA, uDyeB; uniform vec4 uFabA, uFabB;   // size of the pattern in metres (0: the piece's own cloth), gloss, relief
uniform vec4 uSpill; uniform float uGlint;                     // where the new cloth begins and how far it has come; its shining edge
vec3 dyed(sampler2D t, vec4 f, vec2 q, vec2 gx, vec2 gy, out vec2 slope) {
  vec2 k = 1. / f.xy; q *= k; gx *= k; gy *= k; vec3 c = textureGrad(t, q, gx, gy).rgb; float e = 1.4 / 512., h = lum(c);
  slope = vec2(h - lum(textureGrad(t, q + vec2(e, 0.), gx, gy).rgb), h - lum(textureGrad(t, q + vec2(0., e), gx, gy).rgb)) * f.w * sign(f.xy); return c;
}
#endif
#ifdef PARQUET
uniform sampler2D uParquet;
#endif
out vec4 oColor;   // light, and how far away it is

vec2 brdf(float r, float nv) { vec4 c0 = vec4(-1., -.0275, -.572, .022), c1 = vec4(1., .0425, 1.04, -.04), q = r * c0 + c1; float a = min(q.x * q.x, exp2(-9.28 * nv)) * q.x + q.y; return vec2(-1.04, 1.04) * a + q.zw; }
vec3 roomMirror(vec3 r, float ro) {
  vec3 a = (uBoxHi - vP) / r, b = (uBoxLo - vP) / r, m = max(a, b); float d = min(min(m.x, m.y), m.z);
  vec3 q = normalize(vP + r * max(d, .05) - uBoxAt); vec2 u = pano(q); float l = level(ro);
  vec3 c = vec3(0.);
  if (uDay > 0.) c += textureLod(uMirDay, u, l).rgb * uDay;
  if (uEve > 0.) c += textureLod(uMirEve, u, l).rgb * uEve;
  return c;
}
float ggx(float nh, float a) { float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (PI * d * d); }

void main() {
  vec3 N0 = normalize(vN), V = normalize(cameraPosition - vP), On = normalize(vON);
  if (gl_FrontFacing == (uFlip > .5)) { N0 = -N0; On = -On; }
  vec3 N = N0, alb = uColor; float rough = uRough, ao = 1., metal = uMetal;
#ifdef TINT
  float burns = smoothstep(.86, .94, vTint.a); alb = vTint.rgb * vTint.rgb; metal = min(vTint.a * 1.25, 1.) * (1. - burns); rough = mix(uRough, .30, metal);
#endif
#ifdef PIECE
  vec4 seen_ = vOpen;
  #ifdef SPREAD
  vec2 su = (vO.xy - uSpreadAt.xy) * uSpreadAt.zw; seen_ = texture(uSpread, su);
  #endif
#endif

  float rim, real = remains(vP, cameraPosition, rim);

  vec3 px = dFdx(vO), py = dFdy(vO), a3 = abs(On);
  bool zz = a3.z > a3.x && a3.z > a3.y, xx = !zz && a3.x > a3.y;
#ifdef TILE
  #ifdef LAID                                  // the pattern runs with the cloth, as it was cut
  { vec2 ts = vec2(textureSize(uTile, 0)), up = vec2(1., -ts.x / ts.y), q = vUv * up, gx = dFdx(q), gy = dFdy(q);
  #else
  { vec2 q = zz ? vO.xy : xx ? vO.yz : vO.xz, gx = zz ? px.xy : xx ? px.yz : px.xz, gy = zz ? py.xy : xx ? py.yz : py.xz;
  #endif
  #ifdef PARQUET
    const mat2 T = mat2(.70710678, .70710678, -.70710678, .70710678); q = T * q; gx = T * gx; gy = T * gy;
  #endif
    q /= uTileSize; gx /= uTileSize; gy /= uTileSize;
    alb = textureGrad(uTile, q, gx, gy).rgb;
  #ifdef PARQUET
    vec3 m = textureGrad(uParquet, q, gx, gy).rgb; rough = m.b; vec2 t = (m.xy * 2. - 1.) * .22; t = vec2(t.x * .7071 + t.y * .7071, -t.x * .7071 + t.y * .7071); N = normalize(N0 + vec3(t, 0.) * (zz ? 1. : 0.));
  #endif
  }
#endif
#ifdef GILT                                    // leaf over carving: warm, uneven, the red ground showing in the hollows, rubbed bright on the heights
  { float a = noise(vO * 38.), b = noise(vO * 150.), c = noise(vO * 8.); alb *= mix(vec3(.80, .73, .60), vec3(1.07, 1.05, 1.02), a * .55 + b * .45); rough = clamp(rough + (b - .5) * .20 + (c - .5) * .12, .07, 1.);
  #ifdef PIECE
    alb *= mix(mix(vec3(.24, .23, .21), mix(vec3(.40, .23, .13), vec3(.30, .43, .40), smoothstep(.80, .92, uColor.g / max(uColor.r, .01))), smoothstep(.15, .45, 1. - uColor.b / max(uColor.r, .01))), vec3(1.), smoothstep(.10, .62, vOpen.x * 1.25));   // silver goes grey in the depth, gold red-brown, gold rubbed over green paint green
  #endif
  }
#endif
#ifdef PHOTO
  { vec4 c = texture(uPhoto, vUv, uBias); alb = c.rgb * uColor; }
#endif
#ifdef WEAVE
  { // threads: slope and tone, laid along the cloth where it was unfolded, else along the nearest axis
    vec3 g; float tone; vec2 l;
  #if defined(UV) && !defined(PHOTO)
    vec2 q = vUv / uWeaveSize; vec3 m = texture(uWeave, q).rgb; vec2 s = m.xy * 2. - 1.; tone = m.z; l = q;
    vec3 dp1 = dFdx(vP), dp2 = dFdy(vP); vec2 d1 = dFdx(vUv), d2 = dFdy(vUv); vec3 p2 = cross(dp2, N0), p1 = cross(N0, dp1), T = p2 * d1.x + p1 * d2.x, B = p2 * d1.y + p1 * d2.y;
    float im = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12)); g = (T * s.x + B * s.y) * im;
  #else
    vec3 w = pow(a3, vec3(6.)); w /= w.x + w.y + w.z; vec3 q = vO / uWeaveSize;
    vec3 mx = texture(uWeave, q.yz).rgb, my = texture(uWeave, q.xz).rgb, mz = texture(uWeave, q.xy).rgb; tone = mx.z * w.x + my.z * w.y + mz.z * w.z; l = zz ? q.xy : xx ? q.yz : q.xz;
    g = vec3(0., mx.xy * 2. - 1.) * w.x + vec3(my.x * 2. - 1., 0., my.y * 2. - 1.) * w.y + vec3(mz.xy * 2. - 1., 0.) * w.z; g -= On * dot(g, On);
  #ifdef PIECE
    g = transpose(uStageRot) * g; // object to world: only a turn about the upright axis
  #endif
  #endif
  #ifdef LINEN
    tone += (texture(uWeave, l * vec2(.071, .47)).z + texture(uWeave, l.yx * vec2(.083, .53) + .37).z - 1.43) * uLinen;   // thicker threads here and there, seen from across a room
  #endif
    N = normalize(N0 + g * uWeaveK); alb *= mix(.80, 1.12, tone); ao = mix(1., .78 + .3 * tone, .6);
  }
#endif
#ifdef CLOTH
  float satin = 0., gleam = 0., tried = 0.;
  #ifdef UNCUT                                 // this piece has no pattern of its cloth: the fabric is laid on from the nearest side
  { vec2 q = zz ? vO.xy : xx ? vO.yz : vO.xz, gx = zz ? px.xy : xx ? px.yz : px.xz, gy = zz ? py.xy : xx ? py.yz : py.xz, s0 = vec2(0.), s1 = vec2(0.); vec3 c0 = alb, c1 = alb; q.y = -q.y; gx.y = -gx.y; gy.y = -gy.y;
  #else
  { vec2 q = vUv, gx = dFdx(q), gy = dFdy(q), s0 = vec2(0.), s1 = vec2(0.); vec3 c0 = alb, c1 = alb;
  #endif
    float far = distance(vP, uSpill.xyz) + (noise(vP * 2.3) - .5) * .55 + (noise(vP * 11.) - .5) * .13, m = smoothstep(uSpill.w - .05, uSpill.w + .05, far), a = step(1e-4, uFabA.x), b = step(1e-4, uFabB.x);   // m: 1 = still the old cloth
    gleam = uSpill.w > 0. ? exp(-pow((far - uSpill.w) / .035, 2.)) : 0.;
    if (a > 0. && m > 0.) c0 = dyed(uDyeA, uFabA, q, gx, gy, s0); if (b > 0. && m < 1.) c1 = dyed(uDyeB, uFabB, q, gx, gy, s1);
    tried = mix(b, a, m); satin = mix(b * uFabB.z, a * uFabA.z, m); vec2 slope = mix(s1, s0, m);
    vec3 dp1 = dFdx(vP), dp2 = dFdy(vP), p2 = cross(dp2, N0), p1 = cross(N0, dp1), Tu = p2 * gx.x + p1 * gy.x, Tv = p2 * gx.y + p1 * gy.y; float im = inversesqrt(max(max(dot(Tu, Tu), dot(Tv, Tv)), 1e-12)); Tu *= im; Tv *= im;
    vec3 thread = texture(uWeave, q / .052).rgb; vec2 t = (thread.xy * 2. - 1.) * .26 + slope;
    alb = mix(c1, c0, m) * mix(1., mix(.82, 1.12, thread.z), .7 * tried); N = normalize(mix(N, normalize(N0 + Tu * t.x + Tv * t.y), tried)); rough = mix(rough, mix(.88, .44, satin), tried); }
#endif
  float nv = clamp(dot(N, V), 1e-3, 1.);
  vec3 dN = dFdx(N0), eN = dFdy(N0); rough = clamp(sqrt(rough * rough + min(.18, (dot(dN, dN) + dot(eN, eN)) * .35)), .03, 1.);  // tiny round edges glitter less

  // light in the room: baked, plus the live sun
  vec3 L;
#ifdef LMAP
  L = vec3(0.); if (uDay > 0.) L += litMap(texture(uLDay, vLuv).rgb) * uDay; if (uEve > 0.) L += litMap(texture(uLEve, vLuv).rgb) * uEve;
  #ifdef LAMPS
  L += lampLight(litMap(texture(uLLamps, vLuv).rgb), vP);
  #endif
#else
  L = lit(vDay) * uDay + lit(vEve) * uEve;
  #ifdef LAMPS
  L += lampLight(lit(vLamps), vP);
  #endif
#endif
  vec3 room = L; float lr = lum(L);
  float bend = (1. + .55 * dot(N, vec3(0., -.35, .75))) / (1. + .55 * dot(N0, vec3(0., -.35, .75))); room *= bend; // baked light does not know the threads
  float nl = dot(N, -uSunDir), sh = 0.;
  if (uSunCol.r > 0. && nl > 0. && real > .002
#ifdef PIECE
      && uIn < 1.
#endif
  ) { sh = shade(uSunDepth, uSunTest, uSunMat, vP, N0, -uSunDir, uSunK, uTaps); room += uSunCol * nl * sh / PI; }

  vec3 f0 = mix(vec3(.08 * uSpec), alb, metal), R = reflect(-V, N);
  float lod = rough, so = clamp(lr / max(uRoomLum.x * uDay + uRoomLum.y * uEve, .001) * 1.15, .10, 1.15);
  vec2 ab = brdf(rough, nv);
  float under_ = 1.; vec3 fr = f0 * ab.x + ab.y * min(1., uSpec * 2.);
  if (uCoat > 0.) { vec2 c = brdf(.06, nv); under_ = 1. - uCoat * (.04 * c.x + c.y); }   // what the clear coat throws back does not reach the colour below
  vec3 spec = roomMirror(R, lod) * fr * so * under_;
  if (uCoat > 0.) { vec2 c = brdf(.06, nv); spec += roomMirror(R, .06) * (.04 * c.x + c.y) * uCoat * so; }
  if (sh > 0.) { vec3 H = normalize(V - uSunDir); float nh = sat(dot(N, H)), a = max(rough * rough, .012); spec += uSunCol * sh * nl * min(ggx(nh, a), 60.) * (f0 + (1. - f0) * pow(1. - sat(dot(V, H)), 5.)) * .25 / max(nv, .2); }
#ifdef MIRRORFLOOR
  if (uGlossy > 0. && zz) { vec2 u = gl_FragCoord.xy / uRes + N.xy * vec2(.03, .05); vec4 m = textureLod(uGlass, u, 1. + rough * 5.); float f = .035 + .75 * pow(1. - nv, 5.); spec = mix(spec, m.rgb * (f + .02), uGlossy * m.a * (1. - rough * .55)); }
#endif
  float fuzz = uSheen > 0. ? uSheen * pow(1. - nv, 3.2) * .55 : 0.;
  vec3 body_ = alb * (1. - metal) * (1. - fr) * under_, col = body_ * room * ao + spec + fuzz * room * mix(vec3(1.), alb * 2., .5);

#ifdef CLOTH                                    // satin gathers the light of windows and lamps into long soft streaks; every cloth has a pale edge against the light
  { vec3 white = mix(vec3(1.), alb / max(lum(alb), .02), .45); col += tried * (white * roomMirror(R, mix(.72, .42, satin)) * so * satin * (.05 + .55 * pow(1. - nv, 2.6)) + room * alb * pow(1. - nv, 3.) * .30 * (1. - satin * .5)) + uGold * uGlint * gleam; }
#endif
#ifdef PIECE
  // light in the studio: how this spot sees the lamps all round, plus the one large lamp that throws a shadow
  if (uIn > 0.) {
    vec4 T = vec4(seen_.x * 1.25, (seen_.yzw - .5) * 4.);
  #ifdef SPREAD
    T = vec4(seen_.a * 1.25, (seen_.rgb - .5) * 4.);
  #endif
    vec3 even = uRigObj[0].rgb;
    vec3 S = even * T.x + uRigObj[1].rgb * T.y + uRigObj[2].rgb * T.z + uRigObj[3].rgb * T.w; S = max(S, even * T.x * .12);
    vec3 no = uStageRot * N, n1 = uStageRot * N0; // world to object
    vec3 e1 = even + .667 * (uRigObj[1].rgb * no.x + uRigObj[2].rgb * no.y + uRigObj[3].rgb * no.z), e0 = even + .667 * (uRigObj[1].rgb * n1.x + uRigObj[2].rgb * n1.y + uRigObj[3].rgb * n1.z);
    S *= clamp(e1 / max(e0, vec3(.02)), .5, 1.8);
    float kl = dot(N, -uKeyDir), kw = sat((dot(N0, -uKeyDir) + .12) / 1.12), ks = kw > 0. ? keyShade(vP, N0) : 0.;
    S += uKeyCol * mix(sat(kl), kw, .5) * ks;
    S += vec3(1., .70, .40) * uWarm * T.x * (.62 + .38 * N0.z);
    vec3 ro = uStageRot * R; float seen = sat(T.x * .9 + dot(T.yzw, ro) * .75 + .08);
    vec3 rs = vec3(R.x * uStageDir.y - R.y * uStageDir.x, R.x * uStageDir.x + R.y * uStageDir.y, R.z);
    vec3 st = textureLod(uMirStudio, pano(rs), level(lod)).rgb * fr * under_ * mix(.25, 1., seen);
    if (uCoat > 0.) { vec2 c = brdf(.06, nv); st += textureLod(uMirStudio, pano(rs), level(.06)).rgb * (.04 * c.x + c.y) * uCoat * mix(.2, 1., seen); }
  #ifdef MIRROR                                // a looking-glass shows a room, not the photographer's lamps
    st = textureLod(uMirDay, pano(rs), level(lod)).rgb * fr * 1.15;
  #endif
    vec3 cs = body_ * S * ao + st + fuzz * S * mix(vec3(1.), alb * 2., .5);
  #ifdef OWN
    #ifdef SPREAD
    cs += body_ * lit(texture(uSpreadOwn, su).rgb) * uBulb;
    #else
    cs += (body_ + fr * .35) * lit(vOwn) * uBulb;
    #endif
  #endif
  #ifdef TINT
    cs += alb * vec3(1., .82, .56) * burns * uBulb * 3.4;
  #endif
    col = mix(col, cs, uIn);
  }
  col *= 1. + .16 * uGlow; col += uGold * uGlow * pow(1. - nv, 3.) * .3;   // under the pointer: a little more light, a thin warm rim
#endif
  float clear_ = 1.;
#if defined(CRYSTAL) || defined(GLASS)
  { // light goes in, meets the far side and comes out again somewhere else; each colour takes a slightly different way
    vec3 v = V, n = N0, d; float bend = .012;
  #ifdef CRYSTAL
    vec3 cut = floor(On * 5.7 + .5), h = vec3(hash(cut + 1.7), hash(cut + 5.1), hash(cut + 9.2)) - .5, i = refract(-v, n, .645), b = normalize(n + h * 1.5); d = reflect(i, b); d = dot(d, n) > .2 ? d : i; bend = .05; vec3 tint = uColor;
  #else
    d = normalize(refract(-v, n, .69) * .75 - v * .25); vec3 tint = pow(uColor, vec3(.55 + 1.35 * pow(1. - nv, 1.6)));
  #endif
    float fz = .045 + .955 * pow(1. - nv, 5.);
  #ifdef GLASS
    clear_ = clamp(.16 + .62 * (1. - min(uColor.r, min(uColor.g, uColor.b))) + .85 * pow(1. - nv, 2.6), 0., 1.);
  #endif
    float lg = max(uRough, .02); vec3 e = normalize(cross(d, vec3(.31, .57, .76))) * bend, c;
    c = vec3(roomMirror(normalize(d + e), lg).r, roomMirror(d, lg).g, roomMirror(normalize(d - e), lg).b) * tint * (.85 + .3 * so) + roomMirror(R, .02) * fz;
  #ifdef PIECE
    if (uIn > 0.) { vec3 q; vec2 k = uStageDir.xy;
      #define TURNED(a_) vec3(a_.x * k.y - a_.y * k.x, a_.x * k.x + a_.y * k.y, a_.z)
      float l = level(lg); vec3 a0 = normalize(d + e), a1 = normalize(d - e); q = vec3(textureLod(uMirStudio, pano(TURNED(a0)), l).r, textureLod(uMirStudio, pano(TURNED(d)), l).g, textureLod(uMirStudio, pano(TURNED(a1)), l).b) * tint + textureLod(uMirStudio, pano(TURNED(R)), level(.02)).rgb * fz;
    #ifdef CRYSTAL
      q = pow(max(q, 0.), vec3(1.75)) * 1.3;   // cut stones gather light: dark facets darker, bright ones burning
    #endif
      float o = vOpen.x * 1.25; q *= mix(.55, 1.05, smoothstep(.15, .8, o)); q += uColor * vec3(1., .85, .61) * uBulb * .5; c = mix(c, q, uIn); }
  #endif
    col = c + uColor * vec3(1., .80, .52) * BURN * .10;
  #ifdef GLASS
    clear_ = clamp(clear_ + max(lum(col) - 1.4, 0.) * .5, 0., 1.);
  #endif
  #ifdef PIECE
    col *= 1. + .16 * uGlow;
  #endif
  }
#endif
#ifdef WINDOW
  { // by day dark glass with the sky in it, in the evening somebody is at home, window after window
    float h = fract(vUnit * 61.7), g = fract(vUnit * 17.3), y = fract(vO.z * uSpec), on = smoothstep(h * .72, h * .72 + .16, uBulb), fold = .5 + .5 * sin(dot(vO.xy, vec2(1., 1.3)) * uSpec * 88. + sin(vO.z * uSpec * 9.) * .8), drape = smoothstep(.35, .75, fold);
    vec3 glassy = textureLod(uMirStudio, pano(vec3(R.x * uStageDir.y - R.y * uStageDir.x, R.x * uStageDir.x + R.y * uStageDir.y, max(R.z, .02))), 1.2).rgb * (.045 + .5 * pow(1. - nv, 4.)) * vec3(.80, .92, 1.08), warm = mix(vec3(1., .54, .20), vec3(1., .70, .38), g) * (.75 + 1.1 * h);
    col = uColor * mix(.55, 1.25, drape) + glassy + warm * on * mix(.55, 1.1, drape) * (.7 + .5 * nv);
    #ifdef DIALIN
      // A cool upper reflection, warm drapery and the silhouettes of the
      // opposite rooftops move across the glass with the viewer.
      vec2 direction = R.xy / max(length(R.xy),.001);
      float az = atan(direction.y,direction.x);
      float ridge = floor((az+.003*vP.x)*17.);
      float roof = .055+.21*fract(sin(ridge*45.29)*632.13);
      float sky = smoothstep(roof-.008,roof+.008,R.z+vP.z*.008);
      float blind = smoothstep(.22,.79,fold)*smoothstep(.52,.79,g);
      vec3 reflected = mix(vec3(.015,.018,.018),vec3(.043,.089,.145),sky);
      reflected += vec3(.19,.128,.071) * blind;
      col = mix(col + reflected * (.48+.53*h) * (.56+.44*y), col*(.58+.52*g), on);
    #endif
  }
#endif
#ifdef SHADE
  vec3 pane = uColor;
  #ifdef TILE
  pane = alb;                                    // woven or drawn into the glass: the light comes through the pattern
  #endif
  col = pane * (room * 1.05 + vec3(1., .74, .44) * BURN * (.62 + .62 * nv));   // the cloth glows from the bulb inside
  #ifdef PIECE
  if (uIn > 0.) { vec4 T = vec4(vOpen.x * 1.25, (vOpen.yzw - .5) * 4.); vec3 S = uRigObj[0].rgb * T.x + uRigObj[1].rgb * T.y + uRigObj[2].rgb * T.z + uRigObj[3].rgb * T.w;
    vec3 wet = vec3(0.); if (uCoat > 0.) { vec2 c = brdf(.08, nv); wet = textureLod(uMirStudio, pano(vec3(R.x * uStageDir.y - R.y * uStageDir.x, R.x * uStageDir.x + R.y * uStageDir.y, R.z)), level(.08)).rgb * (.04 * c.x + c.y) * uCoat; }   // glass, not cloth
    col = mix(col, pane * (S + uKeyCol * .35 * sat(dot(N, -uKeyDir) * .5 + .5)) + pane * vec3(1., .85, .61) * uBulb * (3.6 + 1.6 * nv) + wet, uIn); }
  #endif
#endif
#ifdef GLOW
  col = uColor * mix(.9, 14., min(BURN, 1.));
  #ifdef PIECE
  { // off: a pearl glass bulb with a soft edge and one highlight; on: light
    float on_ = min(max(BURN, uBulb * uIn), 1.), hi = pow(sat(dot(reflect(-V, N), -uKeyDir)), 70.);
    vec3 off_ = uColor * (.50 + .42 * nv + .10 * sat(N.z)) + vec3(.95, .97, 1.) * (hi * 1.3 + .34 * pow(1. - nv, 2.6)); col = mix(off_ * mix(.55, 1., uIn), uColor * 14., on_); }
  #endif
#endif
  #ifdef DIALIN
    #ifdef SHADE
      // The raised Dialin lettering is bronze by day and backlit at dusk.
      col = mix(col * vec3(.093,.055,.027), col, smoothstep(.08,.74,uBulb));
    #elif !defined(WINDOW)
      float west = smoothstep(-.25,1.,dot(N,normalize(vec3(-.69,-.52,.38))));
      col *= mix(vec3(.84,.88,.96),vec3(1.12,1.015,.92),west);
    #endif
  #endif
  float alpha = 1.;
#ifdef SHEER
  col = uColor * room * 1.12; alpha = 1. - pow(.34, 1. / max(abs(dot(N0, V)), .28));
#endif

  if (PART) {
    col *= mix(uDim, 1., uHold);
    if (real < .999) {
      vec3 rd = -V; float k = floorKey(cameraPosition, rd);
      col = mix(studio(cameraPosition, rd, k), col, real);
  #ifdef SHEER
      alpha *= real;
  #endif
    }
    col += uGold * rim * uRim;
  }
#ifdef GLASS
  alpha = clear_ * (PART ? real : 1.); 
#endif
#if defined(SHEER) || defined(GLASS)
  oColor = vec4(col, alpha);
#else
  oColor = vec4(col, uFlip > .5 ? 1. : -(viewMatrix * vec4(vP, 1.)).z);
#endif
}`;

// the same surfaces once more, only while the room is a drawing: which way they face, how far they are, how much pen they carry
export const inkVertex = HEAD + `in vec3 position; in vec2 nor; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uLo, uSpan; out vec3 vP, vN, vV;
#ifdef AWAY
in float unit; uniform int uAway;
#endif
void main() { vec2 e = nor * 2. - 1.; vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y)); if (n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  vec4 w = modelMatrix * vec4(position * uSpan + uLo, 1.);
#ifdef AWAY
  { int k = int(unit * 255. + .5); if (k < 31 && ((uAway >> k) & 1) == 1) w.xyz = modelMatrix[3].xyz - vec3(0., 0., 500.); }
#endif
  vP = w.xyz; vN = mat3(viewMatrix) * mat3(modelMatrix) * n; vec4 v = viewMatrix * w; vV = v.xyz; gl_Position = projectionMatrix * v; }`;
export const inkFragment = HEAD + COMMON + WAVE + `uniform vec3 cameraPosition; in vec3 vP, vN, vV; out vec4 o;
void main() { float rim, real = remains(vP, cameraPosition, rim); vec3 n = normalize(vN); if (dot(n, vV) > 0.) n = -n; o = vec4(n.xy, -vV.z, (1. - real) * vPen); }`;

// everything behind the last surface: the street view through the windows, or the studio
export const backVertex = HEAD + `in vec3 position; uniform mat4 uUnproject; out vec3 vD; void main() { vec4 a = uUnproject * vec4(position.xy, 1., 1.); vD = a.xyz / a.w; gl_Position = vec4(position.xy, 1., 1.); }`;
export const backFragment = HEAD + COMMON + WAVE + /* glsl */ `
uniform vec3 cameraPosition; uniform sampler2D uViewDay, uViewEve; uniform float uDay, uEve, uIvory, uFlip; uniform vec3 uBoxLo, uBoxHi, uBoxAt, uGold; uniform float uDim, uRim;
in vec3 vD; out vec4 oColor;
float speck_(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 57.); }
float soft_(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(speck_(i), speck_(i + vec2(1., 0.)), f.x), mix(speck_(i + vec2(0., 1.)), speck_(i + vec2(1.)), f.x), f.y); }
uniform vec2 uOpenAir;     // x: the room stands behind the others, so whatever is seen of the street is seen through its windows; y: how far east it lies
bool window_(vec3 rd, out vec3 p) { // does this ray leave the house through a window (or the front door)?
  bool street = rd.y < 0.; float t = ((street ? 0. : 7.) - cameraPosition.y) / (abs(rd.y) < 1e-4 ? 1e-4 : rd.y); p = cameraPosition + rd * t; float d; if (uOpenAir.x > .5 && street) return true;
  if (street) d = min(min(abs(p.x - 7.9), abs(p.x - 10.9)), min(min(abs(p.x - 13.9), abs(p.x - 17.7)), min(abs(p.x - 21.5), abs(p.x - 3.) - .28))) - .75;
  else d = min(min(abs(p.x - 7.93), abs(p.x - 13.87)), min(abs(p.x - 3.), min(abs(p.x - 17.32), abs(p.x - 21.88)))) - .65;
  return d < 0. && p.z > .2 && p.z < 3.6 && t > 0.;
}
void main() {
  vec3 rd = normalize(vD - cameraPosition), c = vec3(0.);
  float iv = uIvory;
  if (iv < 1.) { // it melts together with the walls it is seen between
    vec3 p; bool open = window_(rd, p); if (!open && uBound.x > -9e2) iv = 1.; /* seen from above, past the walls: the page */ if (!open) { vec3 a = (uBoxHi - cameraPosition) / rd, b = (uBoxLo - cameraPosition) / rd, m = max(a, b); p = cameraPosition + rd * max(min(min(m.x, m.y), m.z), .1); }
    float rim, real = wave(p, rim); iv = max(iv, 1. - real);
  if (iv < 1. && !open) { // a hairline between two pieces of wall: the wall's own colour, from the panorama of the room
    vec2 u = pano(normalize(p - uBoxAt));
    c = textureLod(uMirDay, u, 1.).rgb * uDay + textureLod(uMirEve, u, 1.).rgb * uEve;
  } else if (iv < 1.) {
    if (rd.y < 0.) { // the street side: mountains, far away
      float t = (-26. - cameraPosition.y) / rd.y; vec3 p = cameraPosition + rd * t; vec2 u = vec2(.5 - (p.x - 10.9 - uOpenAir.y) / 52., (p.z + 7.5) / 26.);
      u = clamp(u, 0.002, .998); c = textureLod(uViewDay, u, 1.5).rgb * 2.1 * uDay + textureLod(uViewEve, u, 1.5).rgb * .55 * uEve;
    } else { // the garden side: bright and soft, paler towards the sky
      vec2 q = cameraPosition.xz + rd.xz / max(rd.y, .02) * (27. - cameraPosition.y); // trees twenty metres away, out of focus
      float m = soft_(q * .21 + 3.), n = soft_(q * .62 + 11.), o = soft_(q * 1.5), crown = smoothstep(.42, .66, m * .5 + n * .32 + o * .18 + (6.4 - q.y) * .045), lawn = smoothstep(1.4, .2, q.y);
      vec3 leaf = mix(vec3(.22, .27, .12), vec3(.86, .88, .50), smoothstep(.28, .78, n * .5 + o * .5));
      c = mix(vec3(1., .985, .95) * 1.55, mix(leaf, vec3(.72, .76, .42), lawn) * .92, max(crown, lawn) * .86) * uDay + mix(vec3(.05, .10, .24), vec3(.012, .022, .03), max(crown, lawn) * .8) * .55 * uEve;
    }
  }
    c = c * uDim + uGold * rim * uRim;
  }
  if (iv > 0.) c = mix(c, studio(cameraPosition, rd, floorKey(cameraPosition, rd)), iv);
  oColor = vec4(c, uFlip > .5 ? 1. : 60.);
}`;

export const quadVertex = HEAD + `in vec3 position; out vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`;
const quad = (body) => HEAD + `in vec2 vUv; out vec4 o;\n` + body;
export const copyFragment = quad(`uniform sampler2D uA; uniform float uMix; void main() { o = vec4(texture(uA, vUv).rgb, uMix); }`);
export const brightFragment = quad(/* glsl */ `uniform sampler2D uA; uniform vec2 uPx; uniform vec2 uK;
vec3 t(vec2 d) { vec3 c = min(texture(uA, vUv + d * uPx).rgb, vec3(40.)); float l = max(c.r, max(c.g, c.b)); return c * max(l - uK.x, 0.) / max(l, 1e-4) / (1. + l * .15); }
void main() { o = vec4((t(vec2(-1, -1)) + t(vec2(1, -1)) + t(vec2(-1, 1)) + t(vec2(1, 1))) * .25, 1.); }`);
export const downFragment = quad(/* glsl */ `uniform sampler2D uA; uniform vec2 uPx;
void main() { vec2 p = uPx; vec3 c = texture(uA, vUv).rgb * 4.; c += texture(uA, vUv + vec2(-p.x, -p.y)).rgb + texture(uA, vUv + vec2(p.x, -p.y)).rgb + texture(uA, vUv + vec2(-p.x, p.y)).rgb + texture(uA, vUv + vec2(p.x, p.y)).rgb; o = vec4(c / 8., 1.); }`);
export const upFragment = quad(/* glsl */ `uniform sampler2D uA; uniform vec2 uPx; uniform float uMix;
void main() { vec2 p = uPx; vec3 c = texture(uA, vUv + vec2(-p.x * 2., 0.)).rgb + texture(uA, vUv + vec2(p.x * 2., 0.)).rgb + texture(uA, vUv + vec2(0., -p.y * 2.)).rgb + texture(uA, vUv + vec2(0., p.y * 2.)).rgb;
c += (texture(uA, vUv + vec2(-p.x, p.y)).rgb + texture(uA, vUv + vec2(p.x, p.y)).rgb + texture(uA, vUv + vec2(p.x, -p.y)).rgb + texture(uA, vUv + vec2(-p.x, -p.y)).rgb) * 2.; o = vec4(c / 12., uMix); }`);

// lens blur: every point gathers from a disc as wide as it, or what lies before it, is out of focus
export const lensFragment = quad(/* glsl */ `uniform sampler2D uA; uniform vec2 uPx; uniform vec4 uLens; // focus distance, strength, widest blur in points, sample step
float coc(float z) { return clamp(abs(1. / uLens.x - 1. / max(z, .05)) * uLens.y, 0., uLens.z); }
void main() { vec4 a0 = texture(uA, vUv); float z0 = a0.a, c0 = coc(z0); vec3 c = a0.rgb; float n = 1., r = uLens.w;
  for (float a = 0.; r < uLens.z; a += 2.3999632) { vec2 q = vUv + vec2(cos(a), sin(a)) * uPx * r; vec4 t = textureLod(uA, q, 0.); vec3 s = min(t.rgb, vec3(12.)); float z = t.a, k = coc(z); if (z > z0) k = clamp(k, 0., c0 * 2.);
    c += mix(c / n, s, smoothstep(r - .5, r + .5, k)); n += 1.; r += uLens.w / r; }
  o = vec4(c / n, c0); }`);

// the last step: pen lines, glow, Blender's own film curve, a breath of grain, the page round the picture
export const finalFragment = quad(/* glsl */ `precision highp sampler3D;
uniform sampler2D uA, uB, uBloom, uLensed; uniform sampler3D uGrade; uniform vec2 uPx, uRes; uniform vec3 uJit; uniform float uCrisp, uGlow, uExposure, uPen, uInk, uUseLens, uSeed, uDust; uniform vec3 uInkCol, uPaper; uniform vec4 uFrame; uniform float uFrameK, uFrameR, uOpen;
vec3 film(vec3 c) { c = (log2(max(c * uExposure, vec3(1e-6))) + 9.) / 15.; return texture(uGrade, clamp(c, 0., 1.) * (31. / 32.) + .5 / 32.).rgb; }
vec4 g(vec2 d) { return texture(uB, vUv + uJit.xy + d * uPx); }
float pen(float w) { // edges of form (depth) and of surface (normal); an outline belongs to whatever stands in front
  vec4 q[5]; q[0] = g(vec2(0.)); q[1] = g(vec2(-w, 0.)); q[2] = g(vec2(w, 0.)); q[3] = g(vec2(0., w)); q[4] = g(vec2(0., -w));
  float z = 1e4, ink = 0.; for (int i = 0; i < 5; i++) { if (q[i].z < .02) q[i].z = 60.; if (q[i].z < z - .01) { z = q[i].z; ink = q[i].a; } else if (q[i].z < z + .01) ink = max(ink, q[i].a); }
  if (ink < .003) return 0.;
  float dz = abs(q[1].z + q[2].z - 2. * q[0].z) + abs(q[3].z + q[4].z - 2. * q[0].z), dn = length(q[1].xy - q[2].xy) + length(q[3].xy - q[4].xy);
  return ink * clamp(smoothstep(.012, .05, dz / z) + smoothstep(.16, .7, dn) * .85, 0., 1.) * clamp(1.25 - z * .035, .35, 1.);
}
void main() {
  // The room may be drawn smaller than the page. At rest every point of the page gathers its own samples; in motion the enlarged picture is made a little crisper.
  vec2 a = vUv + uJit.xy; vec3 c;
  if (uJit.z > 0.) c = texelFetch(uA, ivec2(clamp(a, 0., .99999) * vec2(textureSize(uA, 0))), 0).rgb;
  else { c = texture(uA, a).rgb; if (uCrisp > 0.) { vec3 n = texture(uA, a + vec2(0., uPx.y)).rgb, s = texture(uA, a - vec2(0., uPx.y)).rgb, e = texture(uA, a + vec2(uPx.x, 0.)).rgb, w = texture(uA, a - vec2(uPx.x, 0.)).rgb; c = clamp(c + (c - (n + s + e + w) * .25) * uCrisp, min(c, min(min(n, s), min(e, w))), max(c, max(max(n, s), max(e, w)))); } }
  if (uUseLens > 0.) { vec4 b = texture(uLensed, a); c = mix(c, b.rgb, smoothstep(.6, 1.6, b.a) * uUseLens); }
  if (uPen > 0.) c = mix(c, uInkCol, pen(uPen) * uInk * .82);
  c += texture(uBloom, vUv).rgb * uGlow;
  c = film(c);
  if (uFrameK > 0.) { // the picture stands on the page like a view through an opening: arched at first, then square
    vec2 p = vUv * uRes; vec4 f = uFrame; float top = step((f.y + f.w) * .5, p.y), R = uFrameR * top; vec2 q = abs(p - (f.xy + f.zw) * .5) - (f.zw - f.xy) * .5 + R; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - R;
    if (uOpen < 1.) { float w = f.z - f.x; vec2 h = p - (f.xy + f.zw) * .5 + vec2(-.10, .07) * w; vec2 e = vec2(abs(h.x), h.y) - (f.zw - f.xy) * .5 + R; float k = length(max(vec2(e.x, h.y > 0. ? e.y : -1e4), 0.)) + min(max(e.x, h.y > 0. ? e.y : -1e4), 0.) - R; c = mix(uPaper * (1. - .115 * smoothstep(-.26 * w, .06 * w, k) - .03), c, uOpen); }
    c = mix(c, uPaper, smoothstep(-.6, .6, d) * uFrameK);
  }
  float n = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453) - .5;
  o = vec4(c + n * (1. / 255.) * 1.2, 1.);
}`);
