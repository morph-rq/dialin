// The neighborhood uses the same metre scale, lens, lighting and depth buffer as
// the showroom. The local street runs along X, with the entrance facing -Y.
import { T, get } from "./engine.js";
import { ground, landmarks } from "./neighborhood.js";
import { garden } from "./garden.js";
import { architecture, paving } from "./streets.js";
import { traffic } from "./traffic.js";

const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(n, b));
const lerp = (a, b, t) => a + (b - a) * t;
const radians = Math.PI / 180;
const bearing = Math.PI - 0.094;
const blockScale = 1.22; // fit the surveyed block to the model's wider paving
const minZoom = 0.54;

function relief(stage, data) {
  const scene = new T.Scene();
  const map = new T.CanvasTexture(ground(data, false));
  paving(map.image, blockScale, bearing);
  map.anisotropy = 4;
  const U = stage.e.U;
  const uniforms = {
    uRes: U.uRes, uPage: U.uPage, uPaper: U.uPaper, streets: { value: map },
    frame: { value: new T.Vector4() }, height: { value: 1 }, amount: { value: 0 },
    closeup: { value: 0 }, portrait: { value: false }
  };
  // Fade into the paper before the type, toolbar and floor selector. Use
  // the same linear paper color as the main scene before its film curve.
  const material = kind => new T.ShaderMaterial({
    uniforms, defines: { [kind]: 1 },
    vertexShader: `
      uniform float height;
      varying vec3 world;
      varying vec2 coords;
      varying float light;
      #ifdef GARDEN
        varying vec3 dye;
      #elif defined(BLOCK)
        attribute vec3 paint;
        attribute float kind;
        varying vec3 tint;
        varying float style;
      #endif
      void main(){
        vec4 p = vec4(position,1.);
        #ifdef GARDEN
          dye = instanceColor;
          if (dye.g > dye.r) {
            vec3 seed = fract((p.xyz + instanceMatrix[3].xyz) * vec3(34.71,51.23,19.56));
            p.xyz *= .9 + .21*fract(dot(seed,seed.yzx+17.));
          }
        #endif
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        #ifndef GARDEN
          p.z *= height;
        #endif
        vec3 n = normalize(mat3(modelMatrix) * normal);
        light = .36 + .67 * max(dot(n,normalize(vec3(-.58,-.46,.79))),0.);
        #ifdef BLOCK
          tint = paint;
          style = kind;
        #endif
        coords = uv;
        world = (modelMatrix * p).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
      }`,
    fragmentShader: `
      uniform vec3 uPaper;
      uniform float uPage, amount;
      uniform vec2 uRes;
      uniform vec4 frame;
      uniform sampler2D streets;
      varying vec3 world;
      varying vec2 coords;
      varying float light;
      #ifdef GARDEN
        varying vec3 dye;
        float grain(vec3 p){
          p = fract(p * vec3(.1061,.11369,.13787));
          p += dot(p,p.zxy+19.19);
          return fract((p.x + p.y)*p.z);
        }
      #elif defined(BLOCK)
        varying vec3 tint;
        varying float style;
        float rect(vec2 p,vec2 w,vec2 aa){
          vec2 inside = 1.-smoothstep(w-aa,w+aa,abs(p));
          return inside.x * inside.y;
        }
      #endif
      void main(){
        vec2 q = (gl_FragCoord.xy / uRes - frame.xy) / frame.zw;
        float mask = smoothstep(-.18,.15,q.x) * smoothstep(-.13,.09,1.-q.x)
                   * smoothstep(-.04,.17,q.y) * smoothstep(-.04,.19,1.-q.y);
        mask *= 1. - smoothstep(285.,405.,length(world.xy));
        vec3 color;
        float night = 1. - smoothstep(.026,.4,uPage);
        #if defined(ROAD) || defined(GARDEN)
          float x = abs(world.x-2.);
          vec2 lamp = vec2(min(abs(x-8.2),abs(x-27.1)),world.y+17.1);
          vec3 pool = night * vec3(1.8,.98,.38) * exp(-.047 * dot(lamp,lamp));
          vec2 street = world.xy - vec2(31.,-18.);
          vec2 gap = street - 27.*clamp(floor(street/27.+.5),vec2(0.),vec2(2.,3.));
          vec2 ave = vec2(world.x+29.2,gap.y), curb = vec2(gap.x,world.y+23.4);
          float dist = min(dot(ave,ave),dot(curb,curb));
          pool += night * vec3(1.29,.88,.46)*exp(-.024*dist);
        #endif
        #ifdef GARDEN
          mask = smoothstep(-.12,.06,q.x) * smoothstep(-.09,.04,1.-q.x)
               * smoothstep(.005,.105,q.y) * smoothstep(-.01,.12,1.-q.y)
               * (1. - smoothstep(265.,400.,length(world.xy)));
          float sun = .16 + .68 * light;
          color = dye * sun * sun;
          if (dye.g > dye.r) {
            float sharp = 1. - smoothstep(.11,.47,length(fwidth(world)));
            float leaf = grain(floor(world*3.7)) + grain(floor(world*9.8)) - 1.;
            color *= (.62 + .49*sharp*leaf) * vec3(.87,.99,.88);
          }
          color += night * (.78*dye + vec3(.07,.085,.095)) + pool * dye;
          if (dye.r > 1.5) color = dye * (.75 + 2.1*night/uPage);
        #elif defined(ROAD)
          vec3 t = texture2D(streets,coords).rgb;
          color = pow(t / vec3(.95,.935,.905),vec3(5.2));
          vec2 d = max(abs(world.xy - vec2(2.,-1.4))-vec2(23.,12.),vec2(0.));
          color *= 1. - .35 * exp(-length(d)*.18);
          color += pool;
        #else
          vec2 aa=clamp(.5*fwidth(coords),vec2(.007),vec2(.36));
          float detail=1.-smoothstep(.09,.35,max(aa.x,aa.y));
          vec3 face=tint;
          if(style<4.5){
            vec2 bay=fract(coords)-.5;
            bool ribbon=abs(style-1.)<.2, historic=abs(style-2.)<.2;
            vec2 w=historic ? vec2(.218,.31) : ribbon ? vec2(.42,.285) :
                   style>3.5 ? vec2(.325,.34) : vec2(.26,.275);
            float trim=rect(bay,w+vec2(.06,.055),aa);
            float glass=rect(bay,w,aa);
            float seed=fract(sin(dot(floor(coords),vec2(41.21,17.03)))*4521.54);
            float split=abs(fract((bay.x/w.x+1.)*(ribbon ? 2.:1.))-.5);
            float bars=1.-smoothstep(.435,.51,split);
            bars*=smoothstep(.006,.036,abs(bay.y-.11));
            vec3 frame=historic ? vec3(1.16) : mix(tint,vec3(1.),.5);
            vec3 reflection=mix(vec3(.062,.097,.115),vec3(.27,.35,.39),seed*.52+.43+bay.y*.67);
            reflection+=night*step(.51,seed)*vec3(2.7,1.64,.65);
            vec3 window=mix(frame,reflection,mix(.88,bars,detail));
            // Slightly recessed glazing, a cast shadow from the lintel
            // and pale vertical piers on the concrete office fronts.
            window*=1.-.38*smoothstep(w.y-.105,w.y,bay.y);
            if(style<.5){
              float pier=smoothstep(.37,.395,abs(bay.x));
              face*=mix(1.,bay.x>0.?1.23:.71,pier);
              face*=.76+.24*smoothstep(-.48,-.42,bay.y);
            }
            face=mix(face,frame,trim);
            face=mix(face,window,glass);
            face*=1.-.19*rect(bay+vec2(0.,w.y+.09),vec2(w.x+.065,.032),aa);
            face=mix(tint*.83,face,detail);
          }
          // Sun-washed stone recedes to the paper at the map perimeter.
          color = face * light * vec3(1.08,1.07,1.06);
          color *= .65 + .35*smoothstep(-.2,3.1,world.z);
          color = mix(vec3(.98,.94,.88),color,.978-.63*smoothstep(55.,218.,length(world.xy)));
        #endif
        gl_FragColor = vec4(uPaper * uPage * mix(vec3(1.),color,mask * amount),1./gl_FragCoord.w);
      }`
  });
  const streets = new T.Mesh(new T.PlaneGeometry(1024, 1024), material("ROAD"));
  scene.add(garden(T, map.image, blockScale, bearing, material("GARDEN"), data.trees));
  const block = new T.Group();
  block.add(streets, architecture(T, data, material("BLOCK")));
  block.rotation.z = bearing;
  block.position.z = -0.23;
  block.scale.set(blockScale, blockScale, 1);
  scene.add(block);
  // Keep the close-up clear of the page copy and floor buttons, including
  // during the transition between daylight and evening.
  const border = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
      uniform vec3 uPaper;
      uniform float uPage, closeup;
      uniform vec2 uRes;
      uniform vec4 frame;
      uniform bool portrait;
      void main(){
        vec2 q = (gl_FragCoord.xy / uRes - frame.xy) / frame.zw;
        float clear = smoothstep(.012,.14,q.y) * smoothstep(.0,.13,1.-q.y);
        if (!portrait) clear *= smoothstep(-.025,.11,q.x);
        gl_FragColor = vec4(uPaper * uPage, (1. - clear) * closeup);
      }`
  }));
  border.frustumCulled = false;
  scene.add(border);
  return { scene, uniforms, border };
}

export async function district(stage, base, hint) {
  const data = await get(base + "almaty.json", "json");
  const { scene, uniforms, border } = relief(stage, data);
  const animate = traffic(T, stage, uniforms);
  const ui = document.querySelector("#district");
  const motion = ui.querySelector("[data-motion]");
  let paused = stage.calm;
  motion.setAttribute("aria-pressed",String(!paused));
  motion.onclick = () => {
    paused = !paused;
    motion.setAttribute("aria-pressed",String(!paused));
  };
  const pin = ui.querySelector(".district-pin");
  const mapButton = document.querySelector("[data-visit=map]");
  const zoomIn = ui.querySelector("[data-zoom=in]");
  const zoomOut = ui.querySelector("[data-zoom=out]");
  // Reuse the localized address and exact directions URLs from the visit
  // panel. Keeping the space fixed prevents a jump in the camera on phones.
  const hall = document.querySelector("#hall");
  const details = document.createElement("div");
  details.className = "district-visit";
  details.inert = true;
  for (const el of document.querySelectorAll("#visit .visit-address, #visit .visit-directions")) {
    details.append(el.cloneNode(true));
  }
  hall.append(details);
  function showDetails(on) {
    if (hall.hasAttribute("data-directions") === on) return;
    hall.toggleAttribute("data-directions", on);
    details.inert = !on;
  }
  const project = (x, y) => stage.project([
    blockScale * (Math.cos(bearing) * x - Math.sin(bearing) * y),
    blockScale * (Math.sin(bearing) * x + Math.cos(bearing) * y), 0
  ]);
  const points = landmarks(data).map(([[x,y], title, dir]) => {
    const el = document.createElement("span");
    if (!dir) el.className = "metro";
    el.dataset.ru = title[0];
    el.dataset.en = title[1];
    el.textContent = title[document.documentElement.lang === "en" ? 1 : 0];
    ui.querySelector(".district-labels").append(el);
    return { el, x, y, dir };
  });
  let target = 1, reset = false, fade = 0, enabled = false;
  let panX = 0, panY = 0, far = 6, elevation = 0;
  const active = () => stage.where === "house" && !stage.street && !stage.run &&
    document.body.dataset.scene === "house";
  const overview = () => stage.zoom > 2;
  function fit() {
    if (!active()) return;
    const safe = stage.safe("house");
    const span = 2 * stage.cam.d * Math.tan(stage.cam.fov * radians / 2);
    const width = span * (safe[2] - safe[0]) * innerWidth / innerHeight;
    far = clamp(Math.max(490 / width, 470 / (span * (safe[3] - safe[1]))), 4, 11);
    target = Math.min(far, target);
    uniforms.portrait.value = !!stage.tall;
  }
  function change(k) {
    if (!active()) return;
    reset = false;
    target = clamp(target * k, minZoom, far);
    stage.moved = true;
  }
  function focus(wide = false) {
    if (!active()) return;
    reset = true;
    target = wide ? far : 1;
    stage.speed = [0, 0];
    stage.moved = true;
  }
  function toggle() { focus(target < 2); }
  function pan(dx, dy) {
    const { cam } = stage;
    const units = 2 * cam.d * stage.zoom * Math.tan(cam.fov * radians / 2) / innerHeight;
    const a = cam.a, rise = dy / Math.max(.45, Math.sin(cam.e));
    const bound = Math.min(165, 0.28 * units * Math.min(ui.clientWidth, ui.clientHeight));
    panX = clamp(panX - units * (dx * Math.cos(a) - rise * Math.sin(a)), -bound, bound);
    panY = clamp(panY + units * (dx * Math.sin(a) + rise * Math.cos(a)), -bound, bound);
    reset = false;
    stage.speed = [0, 0];
    stage.moved = true;
  }
  function setOverview(on) {
    document.body.toggleAttribute("data-overview", on);
    hint();
    pin.hidden = !on;
    mapButton.setAttribute("aria-pressed", String(on));
    document.querySelector("#marks").inert = on;
  }
  function update(dt) {
    const on = active();
    if (enabled !== on) {
      enabled = on;
      ui.hidden = !on;
      setOverview(false);
      if (!on) {
        showDetails(false);
        target = 1; panX = panY = elevation = 0; reset = false;
        mapButton.setAttribute("aria-haspopup", "dialog");
        mapButton.setAttribute("aria-controls", "visit");
        mapButton.removeAttribute("aria-pressed");
      } else {
        mapButton.removeAttribute("aria-haspopup");
        mapButton.setAttribute("aria-controls", "district");
        fit();
      }
    }
    const next = stage.calm ? Number(on) : clamp(fade + dt * (on ? 2.6 : -5.2));
    if (fade !== next) { fade = next; stage.moved = true; }
    uniforms.amount.value = fade;
    if (!on) { border.visible = false; return; }
    const cam = stage.cam;
    const blend = stage.calm ? 1 : 1 - Math.exp(-dt * (reset ? 6.5 : 13));
    const distance = Math.log(target / stage.zoom);
    if (Math.abs(distance) > .0001) {
      stage.zoom = Math.abs(distance) < .002 ? target : stage.zoom * Math.exp(distance * blend);
      stage.moved = true;
    }
    const t = clamp(Math.log(stage.zoom) / Math.log(far));
    // Small dead band for trackpads hovering at the threshold.
    showDetails(stage.zoom > (details.inert ? 1.13 : 1.07));
    const lift = t * (2 - t);
    const close = clamp((1 - stage.zoom) / (1 - minZoom));
    const rise = (lift * 40 - close * 6) * radians;
    cam.e = clamp(cam.e + rise - elevation, (10 + 30 * t) * radians, (38 + 37 * lift) * radians);
    elevation = rise;
    if (reset) {
      const aim = (target > 1 ? (stage.tall ? 8 : -9) : (stage.tall ? -19 : -17)) * radians;
      const a = Math.atan2(Math.sin(aim - cam.a), Math.cos(aim - cam.a));
      cam.a += a * blend;
      cam.e = lerp(cam.e, 18 * radians + rise, blend);
      panX *= 1 - blend; panY *= 1 - blend;
      if (Math.abs(distance) + Math.abs(a) + Math.abs(cam.e - 18 * radians - rise) + Math.hypot(panX, panY) < .001) {
        cam.a = aim; cam.e = 18 * radians + rise; panX = panY = 0; reset = false;
      }
      stage.moved = true;
    }
    const offset = clamp((stage.zoom - 1) / (far - 1));
    if (stage.zoom <= 1) panX = panY = 0;
    const k = clamp(stage.zoom - 1);
    cam.c = [1.2 + offset * 23 + k * panX, -.8 - offset * 52 + k * panY, 21.6 - offset * 9 - close * 12];
    border.visible = close > 0;
    uniforms.closeup.value = clamp(close * 6);
    if (overview() === pin.hidden) setOverview(overview());
    if (zoomIn.disabled !== (target <= minZoom)) zoomIn.disabled = target <= minZoom;
    if (zoomOut.disabled !== (target >= far)) zoomOut.disabled = target >= far;
    uniforms.height.value = (.81 + .19 * lift) * fade;
  }
  function layer() {
    if (fade <= 0) return null;
    const [l, t, r, b] = stage.safe("house");
    uniforms.frame.value.set(l, 1 - b, r - l, b - t);
    return scene;
  }
  function labels() {
    if (!enabled) return;
    const { left, top, width: w, height: h } = ui.getBoundingClientRect();
    const roof = stage.project([0, 0, 49]);
    const middle = stage.project([0, 0, 22]);
    const foot = stage.project([0, 0, 0]);
    if (!roof || !middle || !foot) return;
    const cx = middle[0] - left, cy = middle[1] - top;
    const reach = Math.abs(foot[1]-roof[1]) * .52 + 5;
    const used = [[w-56,h*.5-82,w,h*.5+82],
      [cx-reach,roof[1]-top-4,cx+reach,foot[1]-top+10]];
    if (overview()) {
      const x = clamp(roof[0] - left, 48, w - 48);
      const y = clamp(roof[1] - top - 10, 43, h - 38);
      pin.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
      used.push([x-48,y-44,x+48,y+12]);
    }
    for (const {el, x, y, dir} of points) {
      const p = project(x,y);
      if (!p) { el.style.visibility = "hidden"; continue; }
      const l = p[0] - left, t = p[1] - top;
      let a = 0;
      if (dir) {
        const q = project(x + dir[0], y + dir[1]);
        if (!q) { el.style.visibility = "hidden"; continue; }
        a = Math.atan2(q[1]-p[1],q[0]-p[0]);
        if (Math.abs(a) > Math.PI/2) a -= Math.sign(a)*Math.PI;
      }
      const cw = Math.abs(Math.cos(a)), sw = Math.abs(Math.sin(a));
      const rw = (el.offsetWidth*cw + el.offsetHeight*sw)/2 + 4;
      const rh = (el.offsetHeight*cw + el.offsetWidth*sw)/2 + 3;
      if (l < rw || l+rw > w || t < rh || t+rh > h-25 ||
          used.some(([x0,y0,x1,y1]) => l+rw>x0 && l-rw<x1 && t+rh>y0 && t-rh<y1)) {
        el.style.visibility = "hidden";
        continue;
      }
      el.style.visibility="visible";
      el.style.transform = `translate(${Math.round(l)}px,${Math.round(t)}px) translate(-50%,-50%) rotate(${a}rad)`;
      used.push([l-rw,t-rh,l+rw,t+rh]);
    }
  }

  zoomIn.onclick = () => change(1/1.5);
  zoomOut.onclick = () => change(1.5);
  pin.onclick = ui.querySelector("[data-zoom=home]").onclick = () => focus();
  window.addEventListener("keydown", event => {
    if (!active() || event.ctrlKey || event.metaKey || event.altKey ||
        document.querySelector("dialog[open]") || event.target.closest?.("input,textarea")) return;
    switch (event.key) {
      case "+": case "=": change(1/1.5); break;
      case "-": change(1.5); break;
      case "Escape": case "Home": focus(); break;
      default: return;
    }
    event.preventDefault();
  });
  stage.moved = true;
  return { active, change, toggle, focus, overview, pan, layer, update, labels, fit,
    streetLife(time, drawn) {
      if (enabled && !stage.e.lost)
        animate(time, drawn, paused || !!document.querySelector("dialog[open]"));
    },
    touch() { reset = false; },
    tap(x, y) {
      if (!overview()) return;
      const center = stage.project([0, 0, 23]);
      if (center && Math.hypot(center[0]-x,center[1]-y) < Math.max(50, innerHeight/stage.zoom*.48)) focus();
    }
  };
}
