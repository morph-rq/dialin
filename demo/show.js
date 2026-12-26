// A room shows itself: the page does what a visitor could do, one tap after another, and a gold ring shows where it taps.
// It starts when nobody has touched the page for a few seconds; the first touch ends it and leaves everything as it is.
// Loaded by the demo's living room and Atelier (pipeline/demo.py). The robes page has a show of its own.
const Q = new URLSearchParams(location.search), body = document.body, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const house = !!$("#lift"), living = !house && body.dataset.scene !== undefined, calm = matchMedia("(prefers-reduced-motion: reduce)").matches, STOP = Symbol("stop"), KEY = house ? "dialin-show-house" : living ? "dialin-show-living" : "dialin-show-atelier";
const words = () => (document.documentElement.lang === "en" ? ["Show", "Stop"] : ["Показ", "Стоп"]), said = { get: () => { try { return sessionStorage.getItem(KEY); } catch { return null; } }, set: () => { try { sessionStorage.setItem(KEY, "1"); } catch { /* storage may be closed */ } } };

document.head.append(Object.assign(document.createElement("style"), { textContent: `
#show { display:inline-flex; align-items:center; gap:7px; white-space:nowrap; position:relative }
#show svg { width:11px; height:12px; fill:var(--gold,#a87f3d); flex:none }
#show::after { content:""; position:absolute; left:0; right:0; bottom:7px; height:1.5px; background:var(--gold,#a87f3d); transform:scaleX(var(--k,0)); transform-origin:left; transition:transform .8s linear }
#stage #show { position:absolute; z-index:3; bottom:58px; right:var(--side); min-height:44px; color:#fdf8ee; text-shadow:0 1px 10px rgb(20 12 5/.55) }
#stage #show svg { fill:#e6c384 } #stage #show::after { background:#e6c384 }
#tap { position:fixed; z-index:60; left:-21px; top:-21px; width:42px; height:42px; border-radius:50%; border:2px solid #fffaf0; background:rgb(168 127 61/.34); box-shadow:0 0 0 1px rgb(70 48 16/.4),0 3px 16px rgb(40 25 5/.35); pointer-events:none; opacity:0; scale:1.5; transition:translate .72s cubic-bezier(.3,.05,.1,1),opacity .3s,scale .24s }
#tap.on { opacity:1; scale:1 } #tap.down { scale:.7; background:rgb(168 127 61/.62) }
#yours { position:fixed; z-index:59; left:50%; bottom:max(118px,calc(env(safe-area-inset-bottom) + 104px)); translate:-50% 12px; margin:0; padding:11px 18px 12px; width:max-content; max-width:calc(100vw - 40px); background:rgb(37 28 19/.86); color:#fdf8ee; font-size:16px; line-height:1.35; opacity:0; pointer-events:none; transition:opacity .5s,translate .7s cubic-bezier(.2,.72,.16,1) }
#yours.on { opacity:1; translate:-50% 0 }
@media (max-width:819px) { #stage #show { bottom:46px } #bar #show { min-width:44px; justify-content:center } #bar #show span { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%) } }
@media (prefers-reduced-motion:reduce) { #tap,#yours,#show::after { transition-duration:.01s } }
` }));
const ring = Object.assign(document.createElement("i"), { id: "tap" }), button = Object.assign(document.createElement("button"), { id: "show", type: "button" });
ring.setAttribute("aria-hidden", "true");
const yours = Object.assign(document.createElement("p"), { id: "yours" }); yours.setAttribute("role", "status"); // after the last step the visitor is invited
const invite = () => { const en = document.documentElement.lang === "en"; yours.textContent = house ? (en ? "Your turn: open a floor or any piece." : "Теперь вы: откройте этаж или любую вещь.") : en ? (living ? "Your turn: choose any piece." : "Your turn: choose any fabric.") : living ? "Теперь вы: нажмите на любую вещь." : "Теперь вы: нажмите на любую ткань."; yours.classList.add("on"); setTimeout(() => yours.classList.remove("on"), 5200); };

let run = 0, playing = false, touched = false, at = null;
const face = () => { button.innerHTML = (playing ? '<svg viewBox="0 0 11 12" aria-hidden="true"><path d="M1 1h3v10H1zM7 1h3v10H7z"/></svg>' : '<svg viewBox="0 0 11 12" aria-hidden="true"><path d="M1 .6 10.6 6 1 11.4z"/></svg>') + `<span>${words()[+playing]}</span>`; button.setAttribute("aria-pressed", String(playing)); };

/* ---- time: a wait ends early when the show is stopped, and stands still while the page is hidden ---- */
const until = (test, most = 9000) => new Promise((ok, no) => { const my = run; let left = most, last = performance.now(); const look = () => { const now = performance.now(); if (!document.hidden) left -= now - last; last = now; if (run !== my) no(STOP); else if (!document.hidden && (left <= 0 || test())) ok(left > 0); else setTimeout(look, 50); }; look(); });
const wait = (ms) => until(() => false, ms);

/** Move the ring to an element and tap it. Something that is not there, or out of view, is passed over. */
async function tap(what, note = 0) {
  const e = typeof what === "function" ? what() : typeof what === "string" ? $(what) : what; if (!e || e.disabled) return false;
  const bar = e.closest(".places,#places,.near"); if (bar && bar.scrollWidth > bar.clientWidth) { e.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); await wait(320); }
  const b = e.getBoundingClientRect(), x = b.left + Math.min(b.width / 2, 60), y = b.top + b.height / 2; if (!b.width || x < 0 || x > innerWidth || y < 0 || y > innerHeight) return false;
  if (!at) { ring.style.transition = "none"; ring.style.translate = `${innerWidth * 0.5}px ${innerHeight * 0.86}px`; void ring.offsetWidth; ring.style.transition = ""; } at = [x, y];
  ring.style.translate = `${x}px ${y}px`; ring.classList.add("on"); if (living && e.dataset.id) director.touch(e.dataset.id); await wait(860); ring.classList.add("down"); await wait(170);
  e.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window, detail: 1 })); ring.classList.remove("down"); await wait(240); ring.classList.remove("on"); if (note) await wait(note); return true;
}

/* ---- the living room ---- */
const inRoom = () => body.dataset.scene === "room" && director.mode === "room" && !director.dir && !director.rail.busy, onPiece = () => director.mode === "object" && director.dir >= 0 && director.t > 0.985;
const mark = (id) => () => { const m = $(`.mark[data-id="${id}"]`); return m?.classList.contains("in") ? m : null; };
async function turn(way, ms) { let gone = 0; const from = performance.now(); await until(() => { const k = Math.min(1, (performance.now() - from) / ms), e = k * k * (3 - 2 * k); director.drag(way * (e - gone), 0); gone = e; return k >= 1; }, ms + 4000); }
const evening = (on) => () => { const b = $("#time"); return b && (b.getAttribute("aria-pressed") === "true") !== on ? b : null; };
const LIVING = [
  async () => { if (body.dataset.scene === "object") await tap(".back"); await until(inRoom); await tap(() => $("#places button")); await until(inRoom, 3000); },
  async () => { if (await tap(mark("F3-006"))) { await until(onPiece); await wait(500); } },
  async () => { await turn(-250, 2300); await wait(300); },
  async () => { await wait(1500); if (await tap(".pass.photos")) { await wait(2600); if (await tap(".print .x")) await wait(900); } }, // the size lines are there by themselves
  async () => { if (await tap(() => $$(".near button").find((b) => /Nix/.test(b.textContent)))) { await until(onPiece); await wait(700); } },
  async () => { if (await tap('[data-tab="finish"]')) { await wait(300); await tap("#tab .parts button:nth-child(2)", 1500); } },
  async () => { await tap(".back"); await until(inRoom); await wait(500); },
  async () => { await tap("#places button:nth-child(2)"); await until(inRoom, 3500); await wait(700); },
  async () => { await until(() => !$("#time")?.disabled, 5000); if (await tap(evening(true))) { await wait(2600); if (await tap(".touch.light.in", 1300)) await tap(".touch.light.in", 1300); } }, // on a slow line the evening arrives a little later
  async () => { await tap("#places button:nth-child(1)"); await until(inRoom, 3500); if (await tap(mark("F3-010"))) { await until(onPiece); await wait(2400); await tap(".back"); await until(inRoom); } },
  async () => { await tap(evening(false)); await wait(1500); },
];

/* ---- the Atelier ---- */
let fabrics = null; const resting = () => { const a = window.atelier; return a && !a.wave && !a.cam?.busy; };
/** Bring the sample into view, have its cloth ready, and tap it. */
async function cloth(id, hold = 1500) {
  const a = window.atelier, b = $(`#wall [data-id="${id}"]`), w = $("#wall"); if (!b) return; fabrics ??= (await import("../atelier/fabrics.js")).FABRICS; const f = fabrics.find((x) => x.id === id), ready = a.cloth(f).catch(() => {});
  const box = w.scrollHeight > w.clientHeight + 4 ? w : null, to = b.offsetTop - (box || w).clientHeight * 0.4; if (box) box.scrollTo({ top: to, behavior: "smooth" }); await wait(650); await Promise.race([ready, wait(7000)]);
  if (!(await tap(b))) return; await wait(500); await until(resting, 6000); await wait(hold);
}
const lamp = (on) => () => { const b = $("#light button"); return b && (b.getAttribute("aria-pressed") === "true") !== on ? b : null; };
const ATELIER = [
  async () => { if ($("#pair")?.getAttribute("aria-pressed") !== "true") await tap("#pair", 1200); },
  () => cloth("L0423"), () => cloth("L0075"), () => cloth("L1100"),
  async () => { await tap('#places [data-slot="bed"]'); await wait(700); await until(resting, 4000); await wait(500); },
  () => cloth("L0136", 1700),
  async () => { await tap("#pair"); await wait(800); await until(resting, 5000); await wait(600); },
  async () => { if (await tap(lamp(true))) await wait(1900); },
  () => cloth("L1122", 1900),
  async () => { await tap(lamp(false)); await wait(1200); }, () => cloth("L0493", 800),
];

/* ---- the house: a floor, two rooms, a lamp that is lit, a sofa, and out again ---- */
const calmHouse = (where) => () => { const s = window.stage; return s && !s.run && s.where === where; };
/** Tap something that lies in the picture and has no element of its own. */
async function touch(id) { const s = window.stage, p = s?.places[id], q = p && s.project([p.at[0], p.at[1], p.at[2] + s.height(p.f) + (p.lo[2] + p.hi[2]) / 2]); if (!q) return; const e = Object.assign(document.createElement("a"), { href: `#${id}` }); e.style.cssText = `position:fixed;left:${q[0] - 4}px;top:${q[1] - 4}px;width:8px;height:8px`; body.append(e); await tap(e); e.remove(); }
async function look(way, ms) { let gone = 0; const from = performance.now(); await until(() => { const k = Math.min(1, (performance.now() - from) / ms), e = k * k * (3 - 2 * k); window.stage.turn(way * (e - gone), 0); gone = e; return k >= 1; }, ms + 4000); }
const HOUSE = [
  async () => { if (window.stage.where !== "house") { location.hash = ""; await until(calmHouse("house")); } await tap('#lift [data-floor="3"]'); await until(calmHouse("floor"), 14000); await wait(500); },
  async () => { await look(0.7, 2400); await look(-0.7, 1800); },
  async () => { await tap('.marks a[href="#3-3"]'); await until(calmHouse("room")); await wait(2600); },
  async () => { await touch("F3-086"); await until(calmHouse("piece")); await wait(900); await look(0.9, 2200); },
  async () => { await tap("#object [rel=next]"); await until(calmHouse("piece")); await wait(900); await look(-0.8, 2000); },
  async () => { await tap("#object .back"); await until(calmHouse("room")); await wait(700); await tap("#room [rel=next]"); await until(calmHouse("room")); await wait(1700); },
  async () => { await tap(() => { const b = $("#time"); return b.getAttribute("aria-pressed") === "true" ? null : b; }); await wait(3600); },
  async () => { await tap("#room .back"); await until(calmHouse("floor")); await wait(900); await tap('#lift [data-floor="4"]'); await until(calmHouse("floor")); await wait(1500); await look(0.5, 2000); },
  async () => { await tap(() => { const b = $("#time"); return b.getAttribute("aria-pressed") === "true" ? b : null; }); await wait(1200); location.hash = ""; await until(calmHouse("house")); await wait(400); },
];

async function play() {
  const steps = house ? HOUSE : living ? LIVING : ATELIER; playing = true; at = null; said.set(); face(); const my = ++run; button.style.setProperty("--k", 0);
  try { for (let i = 0; i < steps.length; i++) { button.style.setProperty("--k", ((i + 0.6) / steps.length).toFixed(3)); await steps[i](); if (run !== my) throw STOP; } } catch (e) { if (e !== STOP) console.warn("the show ended early:", e); }
  if (run === my) { end(); invite(); }
}
function end() { run++; playing = false; at = null; ring.classList.remove("on", "down"); button.style.setProperty("--k", 0); face(); if (living) window.director?.touch(null); }

/* ---- while the living room loads: how far it is, and a word when the connection is slow ---- */
const wait_ = $("#wait"); if (living && wait_) {
  const part = document.createElement("b"), slow = document.createElement("span"), from = performance.now(), first = $("span", wait_); let wide = 0; part.setAttribute("aria-hidden", "true"); wait_.style.position = "relative"; first.after(part);
  slow.style.cssText = "position:absolute;left:0;right:0;bottom:calc(100% + 8px)"; // above the line, and the number stands in the place of the words: nothing moves when they appear
  const look = () => { if (body.dataset.scene !== "wait") return; const en = document.documentElement.lang === "en", k = Math.round((parseFloat($("#arch").style.getPropertyValue("--done")) || 0) * 100);
    if (k) { wide ||= first.offsetWidth; part.style.cssText = `display:inline-block;min-width:${wide}px;white-space:nowrap;font-weight:inherit;font-variant-numeric:tabular-nums`; part.textContent = `${en ? "Opening" : "Открывается"} ${k}\u00a0%`; first.style.display = "none"; }
    if (performance.now() - from > 12000) { slow.textContent = en ? "The connection is slow. Next time the room opens at once." : "Связь медленная. В следующий раз комната откроется сразу."; if (!slow.isConnected && "serviceWorker" in navigator) wait_.append(slow); } setTimeout(look, 300); }; look();
}

/* ---- beginning and end ---- */
for (const t of ["pointerdown", "keydown", "wheel", "touchstart"]) addEventListener(t, (e) => { if (!e.isTrusted) return; touched = true; yours.classList.remove("on"); if (playing && !e.target.closest?.("#show")) end(); }, { passive: true, capture: true });
button.addEventListener("click", () => (playing ? end() : play()));
new MutationObserver(face).observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
(async () => {
  const ready = () => (house ? window.ready && window.stage && body.dataset.scene === "house" && !window.stage.run : living ? window.ready && window.director && !director.flat && body.dataset.scene === "room" && director.mode === "room" : body.classList.contains("ready")); await new Promise((ok) => { const look = () => (ready() ? ok() : setTimeout(look, 200)); look(); });
  body.append(ring, yours); face(); if (house) $("#bar").insertBefore(button, $("#time")); else if (living) { $(".more").prepend(button); } else $("#stage").append(button);
  const plain = !location.hash && !["piece", "still", "quick", "flat", "noshow"].some((k) => Q.has(k)); if (calm || !plain || said.get()) return;
  const from = performance.now(), look = () => { if (touched || playing || $("dialog[open]")) return; if (!document.hidden && performance.now() - from > (house ? 7000 : 3600)) return play(); setTimeout(look, 200); }; look();
})();
window.show = { play, end };
