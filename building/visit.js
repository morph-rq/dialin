// The visit stays on top of the current floor or piece. Only "Go to the house" changes it.
const box = document.querySelector("#visit");
const surface = box.querySelector(".visit-surface");
const controls = box.querySelector(".visit-controls");
const pin = box.querySelector(".visit-pin");
const labels = box.querySelector(".visit-labels");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const bearing = () => surface.clientWidth < 550 ? -0.16 : 0.26;
const language = () => document.documentElement.lang === "en" ? 1 : 0;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
let instance, request, generation = 0, frame, readiness;
let zoom, angle, pitch;
const fingers = new Map();

function draw() {
  if (instance) instance.draw(angle, pitch, zoom);
}
const resize = new ResizeObserver(draw);
function fly(to, duration = 320) {
  cancelAnimationFrame(frame);
  const start = performance.now(), from = [angle, pitch, zoom];
  const step = now => {
    const t = reduced.matches ? 1 : clamp((now - start) / duration, 0, 1);
    [angle, pitch, zoom] = to.map((v, i) => v + (from[i] - v) * (1 - t) ** 3);
    draw();
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}
function change(action) {
  if (action === "reset") fly([bearing(), 0.82, 1], 480);
  else fly([angle, pitch, clamp(zoom * (action === "near" ? 1.5 : 1 / 1.5), 0.84, 3.6)]);
}
function clear() {
  generation++;
  cancelAnimationFrame(frame);
  clearTimeout(readiness);
  resize.disconnect();
  fingers.clear();
  instance?.dispose();
  instance = null;
  surface.replaceChildren();
  labels.replaceChildren();
  controls.hidden = pin.hidden = true;
  box.querySelector(".visit-hint").hidden = true;
  delete box.dataset.map;
}
async function openVisit(type) {
  clear();
  const current = generation;
  box.showModal();
  box.scrollTop = 0;
  angle = bearing(); pitch = 0.82; zoom = type === "info" ? 2.1 : 1;
  try {
    request ??= Promise.all([import("./neighborhood.js"), fetch(new URL("almaty.json", import.meta.url)).then(r => {
      if (!r.ok) throw new Error("Map unavailable");
      return r.json();
    })]);
    const [{ neighborhood }, data] = await request;
    if (!box.open || current !== generation) return;
    instance = neighborhood(surface, labels, pin, data, language());
    pin.hidden = false;
    resize.observe(surface);
    draw();
    const connect = async () => {
      if (!box.open || current !== generation) return;
      if (!window.stage && !window.ready) {
        readiness = setTimeout(connect, 200);
        return;
      }
      if (!window.stage) return;
      const { T } = await import("./engine.js");
      if (!box.open || current !== generation) return;
      if (!instance.attach(T, window.stage.e.pieces)) return;
      box.dataset.map = "3d";
      controls.hidden = box.querySelector(".visit-hint").hidden = false;
      const end = zoom;
      zoom = reduced.matches ? end : Math.min(3.5, end * 1.65);
      draw();
      fly([angle, pitch, end], 1100);
    };
    await connect();
  } catch (err) {
    request = null;
    if (!box.open || current !== generation) return;
    if (!surface.querySelector("canvas")) {
      surface.textContent = ["Карта недоступна. Откройте маршрут по ссылке.", "Map unavailable. Use the directions link."][language()];
    }
  }
}
for (const b of document.querySelectorAll("[data-visit]")) {
  b.addEventListener("click", () => {
    const district = window.stage?.district;
    if (b.dataset.visit === "map" && district?.active()) district.toggle();
    else openVisit(b.dataset.visit);
  });
}
box.addEventListener("close", clear);
box.querySelector(".visit-close").onclick = () => box.close();
box.querySelector(".visit-enter").onclick = pin.onclick = () => {
  box.close();
  if (location.hash && window.stage) location.hash = "";
  else window.stage?.district?.focus();
};
window.addEventListener("hashchange", () => { if (box.open) box.close(); });
box.addEventListener("keydown", e => {
  e.stopPropagation(); // Escape must close the dialog without also leaving a product.
  if (!box.dataset.map) return;
  if (["+", "=", "-", "Home"].includes(e.key)) {
    e.preventDefault();
    change(e.key === "Home" ? "reset" : e.key === "-" ? "far" : "near");
  } else if (e.target === surface && e.key.startsWith("Arrow")) {
    e.preventDefault();
    const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
    const dy = Number(e.key === "ArrowUp") - Number(e.key === "ArrowDown");
    fly([angle + dx * 0.35, clamp(pitch + dy * 0.12, 0.52, 1.43), zoom]);
  }
});
for (const b of controls.children) b.onclick = () => change(b.dataset.map);
surface.addEventListener("wheel", e => {
  if (!box.dataset.map || e.ctrlKey) return;
  e.preventDefault();
  cancelAnimationFrame(frame);
  zoom = clamp(zoom * Math.exp(-e.deltaY * 0.0016), 0.84, 3.6);
  draw();
}, { passive: false });
surface.onpointerdown = e => {
  if (!box.dataset.map) return;
  cancelAnimationFrame(frame);
  surface.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, e);
};
surface.onpointermove = e => {
  const last = fingers.get(e.pointerId);
  if (!last) return;
  const other = [...fingers.values()].find(p => p.pointerId !== e.pointerId);
  if (other) {
    const distance = p => Math.hypot(p.clientX - other.clientX, p.clientY - other.clientY);
    zoom = clamp(zoom * distance(e) / Math.max(1, distance(last)), 0.84, 3.6);
  } else {
    angle += (e.clientX - last.clientX) * 0.008;
    pitch = clamp(pitch + (e.clientY - last.clientY) * 0.005, 0.52, 1.43);
  }
  fingers.set(e.pointerId, e);
  draw();
};
surface.onlostpointercapture = surface.onpointercancel = surface.onpointerup = e => fingers.delete(e.pointerId);
