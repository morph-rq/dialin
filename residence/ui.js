// The page round the picture: words, prices, buttons, markers, dimension lines. It listens to the director and tells it what was chosen.
import { cards as passport, pen, PAGE } from "../building/passport.js";
import { rooms, room as first, roomOf, current, living, companions, thumb as thumbOf, interior, roomURL, mountStill, limitTag } from "./rooms.js";
import { DOOR, ORDER, PIECES, STATIONS } from "./pieces.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], STOCK = window.STOCK, ask = new URLSearchParams(location.search), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = (tag, attrs = {}, ...kids) => { const e = tag === "svg" || tag === "path" ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag); for (const [k, v] of Object.entries(attrs)) k.startsWith("on") ? e.addEventListener(k.slice(2), v) : v === true ? e.setAttribute(k, "") : v != null && v !== false && e.setAttribute(k, v); e.append(...kids.flat().filter((k) => k != null && k !== false)); return e; };
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } } };
let lang = (ask.get("lang") || store.get("dialin-lang", "ru")) === "en" ? "en" : "ru";
const say = (ru, en) => (lang === "ru" ? ru : en), its = (o) => o[lang], nb = "\u00a0", group = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, nb), kzt = (n) => group(n) + nb + "₸", eur = (n) => group(n) + nb + "€";
const nameOf = (id) => STOCK[id][lang], priceOf = (id) => (STOCK[id].kzt ? kzt(STOCK[id].kzt) : say("Цена по запросу", "Price on request"));
const comma = (s) => (lang === "en" ? s.replace(/(\d),(\d)/g, "$1.$2") : s);

/* ---- the rooms behind this one (../rooms/page.js); until they are there, and in the light version, everything is as in one room ---- */
let room = first, house = null; const more = { first, words: [], markOf: (q) => PIECES[q].mark }, thumb = (q) => STOCK[q]?.thumb && !first.ids.includes(q) ? STOCK[q].thumb : thumbOf(q), markOf = (q) => more.markOf(q), stations = () => director?.stations || STATIONS;

/* ---- what is known about each piece: sizes, material, photographs, the maker's page (the same as in the house) ---- */
let FACTS = {}, SHOTS = {}, ruled = store.get("dialin-lines", true), ruler = null;
const HOUSE = "../building/", VIEW = { front: ["Спереди", "Front"], three: ["Под углом", "At an angle"], side: ["Сбоку", "Side"], back: ["Сзади", "Back"], detail: ["Вблизи", "Close up"], room: ["В интерьере", "In a room"], drawing: ["Чертёж", "Drawing"], top: ["Сверху", "From above"], below: ["Снизу", "From below"], set: ["В наборе", "In a set"] }, TURN = { front: [0, 5], three: [-34, 9], side: [-88, 4], back: [180, 6], top: [0, 46], below: [0, -20] };
const learn = Promise.all([import(HOUSE + "stock.js").then((m) => { FACTS = m.STOCK; }), document.querySelector('meta[name="maker-photos"]') ? import(document.querySelector('meta[name="maker-photos"]').content).then((m) => { SHOTS = m.PHOTOS; }, () => {}) : null]).catch(() => {});
/** Sizes of a carpet or a painting stand in one word in the list; those of the furniture are known side by side. */
function facts(q) {
  const s = FACTS[q], p = STOCK[q], P = PIECES[q]; if (s) return s;
  const n = !P?.sizeNote && p.size?.match(/[\d.,]+/g), flat = P?.kind === "carpet" ? ["x", "y"] : ["x", "z"], dim = n?.length === 2 ? { [flat[0]]: [n[0], "l"], [flat[1]]: [n[1], "l"], unit: p.unit } : null;
  return { dim, mat: p.mru ? [p.mru, p.men].map((x) => x[0].toUpperCase() + x.slice(1)) : null, maker: p.maker, spots: [] };
}
/** All pictures of a piece: the maker's first, where they are allowed; our own photograph is always there. */
function pictures(q) {
  const own = { src: STOCK[q].pic || !STOCK[q].photoAt ? `../house/p/${q}.webp` : STOCK[q].photoAt, own: true, word: STOCK[q].cat ? say("Фото из каталога", "Catalogue photo") : say("Фото из салона", "Showroom photo") }, theirs = (SHOTS[q]?.pics || []).map((x) => ({ src: `${HOUSE}maker/${x.f}.webp`, small: `${HOUSE}maker/${x.f}-s.webp`, word: say(...(VIEW[x.v] || VIEW.front)), by: x.by, page: x.page, other: x.other, turn: Array.isArray(x.turn) ? x.turn : TURN[x.v] }));
  return theirs.length && STOCK[q].cat ? theirs : STOCK[q].nophoto ? theirs : [own, ...theirs];
}
const measured = () => {
  const o = $("#object"); if (!ruled || !id || director.mode !== "object" || director.dir < 0 || !o.classList.contains("free") || tab === "photo" || tab === "parts" || director.near.x > 0.04) return null;
  const P = director.pieces.get(id), D = facts(id).dim, c = director.last?.cam; if (!P || !D || !c) return null; const at = (x, y, z) => { const q = director.project(director.on3d(id, [x, y, z])); return q.z > 0.02 ? [q.x, q.y] : null; }, O = director.on3d(id, [0, 0, 0]), X = director.on3d(id, [1, 0, 0]).sub(O), Y = director.on3d(id, [0, 1, 0]).sub(O), f = [c.l.x - c.p.x, c.l.y - c.p.y];
  return { id, D: lang === "en" ? D : D, P: { lo: P.lo, hi: P.hi, stands: P.hang ? "wall" : P.stands }, at, look: [f[0] * X.x + f[1] * X.y, f[0] * Y.x + f[1] * Y.y] };
};

/* ---- selection: one for the whole site ---- */
const picked = new Set(store.get("dialin-pick", []));
addEventListener("pageshow", e => {
  if (!e.persisted) return;
  picked.clear();
  store.get("dialin-pick", []).forEach(q => picked.add(q));
  count();
  if (id) updateHold();
});
const count = () => { $("[data-count]").textContent = picked.size || ""; };
const toggle = (id) => { picked.has(id) ? picked.delete(id) : picked.add(id); store.set("dialin-pick", [...picked]); count(); };
const wa = (ids) => "https://wa.me/77770998477?text=" + encodeURIComponent(say("Здравствуйте! Интересуют вещи с сайта:\n", "Hello! I am interested in these pieces:\n") + ids.map((id) => `• ${STOCK[id] ? nameOf(id) : id} (${[STOCK[id]?.maker, id].filter(Boolean).join(", ")})`).join("\n"));

/* ---- start ---- */
let T, WAYS, ramp; // the 3D part arrives later than the words, the list and the buttons
const canvas = $("#view"), body = document.body, marks = new Map(); let engine, director, touch = null, wish = null, id = null, tab = null, part = 0, finish = "seen", shown = 0;
const scene = (s) => { if (body.dataset.scene !== s) body.dataset.scene = s; };
const box = (e) => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; };
const narrow = () => innerWidth <= 760 || innerWidth <= innerHeight;

function measure() { // where the picture, the arch and the free part of the page are
  if (!director) return; const W = innerWidth, H = innerHeight; director.room = box($("#window")); director.small = box($("#arch")); if (director.small.r <= director.small.l) director.small = { l: W * 0.4, r: W * 0.6, t: H * 0.2, b: H * 0.8 };
  const n = narrow(); director.safe = n ? { l: 14, r: W - 14, t: 92, b: H * 0.5 } : { l: Math.min(W * 0.47, 680) + W * 0.02, r: W - 34, t: 86, b: H - 196 };
  if (tab === "photo" && !n) director.safe = { ...director.safe, l: Math.min(W * 0.42, 620), r: W - Math.min(W * 0.24, 400) - W * 0.045 }; director.need = true;
}
const size = () => { engine.resize(innerWidth, innerHeight, engine.level); measure(); };

async function start() {
  texts(); count(); listen();
  if (!living || ask.has("flat")) return plain();
  rehearse();
  let Engine, Director; try { await window.arriving; [{ Engine, T }, { Director, WAYS, ramp }] = await Promise.all([import("./engine.js"), import("./director.js")]); engine = new Engine(canvas); } catch (e) { console.error(e); if (window.again?.(e)) return; return plain(); }
  const arch = $("#arch"); let done = 0; engine.resize(innerWidth, innerHeight, 1); engine.onEvening = () => { $("#time").disabled = false; };
  try { await engine.load((k) => { done = Math.max(done, k); arch.style.setProperty("--done", done.toFixed(3)); }); } catch (e) { console.error(e); if (window.again?.(e)) return; return plain(); }
  director = new Director(engine, { stations: STATIONS, door: { p: new T.Vector3(...DOOR.p), l: new T.Vector3(...DOOR.l), f: 0, sx: 0, sy: 0 }, kinds: PIECES, calm, on: heard });
  Object.assign(window, { engine, director }); if (ask.get("way") in WAYS) director.way = ask.get("way");
  director.ready(); measure(); aimDoor(); marksMade(); choose(); size(); warm(); requestAnimationFrame(loop);
  await new Promise((r) => setTimeout(r, 60)); import("./touch.js").then((m) => { touch = window.touch_ = m.begin({ engine, director, el, say, eur, group, store, picked, toggle, hint, narrow, calm, measure, open, marksMade, texts, lang: () => lang }); }).catch((e) => console.error(e)); const goal = location.hash.slice(1); furnish(goal); window.ready = true; if (ask.has("still")) return; // tests turn the clock themselves
  let seen = null; try { seen = sessionStorage.getItem("dialin-in"); sessionStorage.setItem("dialin-in", "1"); } catch { /* storage may be closed to an embedded page */ } const at = wish || ask.get("piece") || location.hash.slice(1);
  director.enter(ask.has("quick")); if (PIECES[at]) { if (!wish) home(); director.t = 0.999; setTimeout(() => open(at), 60); }
}
/** The rooms next door: they come in while people look at the first one. A link may lead straight into one of them, or to a piece that stands there. */
async function furnish(goal) {
  if (ask.has("one") || !living) return; try {
    Object.assign(more, { engine, director, el, say, its, STOCK, PIECES, narrow, calm, hint, open, back, interior, close: () => side.close(), sheet: (...a) => collectionPanel(...a), opened: () => !!id, touch: () => touch, reset: () => id_reset(), leaving: () => {},
      setRoom(r) { room = r.id === "living" ? { ...first, id: "living" } : r; marksMade(); touch?.enter(); $("#room").setAttribute("aria-label", its(room)); title(true); if (!id) history.replaceState(history.state, "", r.id === "living" ? location.pathname + location.search : "#" + r.id); } });
    house = window.house_ = await (await import("../rooms/page.js")).begin(more); touch?.enter();
    if (house.room(goal) && goal !== "living") { await house.go(goal); } else if (goal && !PIECES[goal]?.mark && house.holds(goal)) open(goal); house.start(goal);
  } catch (e) { console.error(e); }
}
function aimDoor() { // the arch of the page looks straight at the arch of the house
  const S = director.small, H = innerHeight, d = director.door; d.sx = (S.l + S.r) / innerWidth - 1; d.sy = 1 - (S.t + S.b) / H; // 2.95 m of the hall's wall fill the width of the page's arch
  d.f = Math.min(64, (2 * Math.atan((1.475 / (DOOR.arch - DOOR.p[0])) * (H / (S.r - S.l))) * 180) / Math.PI);
}
/** No 3D here (an old graphics chip, or data that did not arrive): the same room as a still picture, the same words, prices and buttons. */
let still;
async function plain() {
  const none = () => {}; body.classList.add("flat"); ramp ??= (a, b, x) => (x >= b ? 1 : 0); engine = { sharpen: none, page: () => "" };
  director = { flat: true, mode: "room", id: null, dir: 0, t: 1, glow: {}, kinds: PIECES, pieces: new Map(), rail: { x: 0 }, hover: null, keep: none, detail: none, touch: none, drag: none, wheel: none, pointer: none, go: none, pick: () => null, select(q) { this.mode = "object"; this.id = q; }, back() { this.mode = "room"; this.id = null; heard({ mode: "room" }); } };
  body.classList.toggle("still-room", !living);
  $("#hint").dataset.ru = "Модели приблизительны.";
  $("#hint").dataset.en = "Models are approximate.";
  $("#room .more").prepend(el("span", { class: "pan-hint", "data-ru": "↔ Осмотреться", "data-en": "↔ Pan room" }));
  marksMade(); texts(); scene("room");
  try {
    still = await mountStill($("#window"), el("img", { class: "still", alt: "" }), marks);
    $("#time").disabled = living;
  } catch (error) { console.error(error); all(); }
  window.ready = true;
  Object.assign(window, { director });
  const at = wish || ask.get("piece") || location.hash.slice(1);
  if (room.ids.includes(at)) { if (!wish) home(); open(at); }
}

function photo(big) {
  const q = id, all = pictures(q), web = facts(q).web; let k = 0; const card = el("figure", { class: big ? "print big" : "print" });
  const image = () => el("img", { src: all[k].src, alt: `${nameOf(q)}: ${all[k].word.toLowerCase()}`, decoding: "async" });
  const expand = () => { const zoom = $("#zoom"); zoom.replaceChildren(el("button", { class: "x", "aria-label": say("Закрыть", "Close"), onclick: () => zoom.close() }), image(), el("p", {}, `${nameOf(q)}. ${all[k].word}`)); zoom.setAttribute("aria-label", nameOf(q)); zoom.showModal(); };
  const go = (n) => { k = (n + all.length) % all.length; const at = all[k].turn; if (!big && at) director.detail({ turn: at[0], pitch: at[1] }); draw_(); };
  const draw_ = () => { const x = all[k]; card.replaceChildren(el("button", { class: "main", onclick: expand, "aria-label": say("Увеличить фото", "Enlarge photo") }, image()),
    ...(big ? [] : [el("button", { class: "x", "aria-label": say("Закрыть фото", "Close the photo"), onclick: () => { show(null); $(".pass.photos")?.focus({ preventScroll: true }); } })]),
    el("figcaption", {}, el("span", {}, x.word, x.other ? say(", другая отделка", ", other finish") : ""), x.by ? el("a", { href: x.page.startsWith("http") ? x.page : null, target: "_blank", rel: "noopener noreferrer" }, x.by) : ""),
    ...(all.length > 1 ? [el("div", { class: "sides", role: "group", "aria-label": say("Стороны", "Views") }, all.map((y, n) => el("button", { "aria-pressed": String(n === k), "aria-label": y.word, onclick: () => go(n) }, el("img", { src: y.small || y.src, alt: "", loading: "lazy" }))))] : []),
    ...(web ? [el("a", { class: "official", href: web.url, target: "_blank", rel: "noopener noreferrer" }, say(...(PAGE[web.kind] || PAGE.maker)), el("span", { "aria-hidden": "true" }, "↗"))] : [])); };
  card.go = go; draw_(); return card;
}
/** Try the room at the usual quality and settle for what this computer draws in time. */
function choose() {
  const want = ask.get("q"); if (want) { engine.level = +want; engine.scale = +(ask.get("scale") || 1); return; }
  const v = { ...director.picture({ ...director.state(), cam: director.roomCam(0, 0), frame: 1, open: 1 }), moved: true }, gl = engine.gl.getContext(), px = new Uint8Array(4), once = () => { engine.draw(v); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  once(); once(); const t0 = performance.now(); let n = 0; while (n < 6 && performance.now() - t0 < 260) { once(); n++; } const ms = (performance.now() - t0) / n; engine.ms = ms;
  if (ms < 3.6) engine.level = 2; else if (ms > 13) { engine.level = 0; engine.scale = Math.max(0.62, Math.min(1, Math.sqrt(17 / ms))); }
}

/** Go once, unseen, through what a flight needs, so that the first real one does not stumble. */
function warm() {
  director.start = director.roomCam(0, 0); director.last = null; director.warming = true; director.select("F3-006"); for (const t of [0.3, 0.45, 0.95]) { director.t = t; engine.draw(director.picture(director.state())); }
  director.warming = false; director.mode = "wait"; director.id = null; director.dir = 0; director.t = 0; director.speed = 0; director.need = true; for (const p of engine.pieces.values()) engine.place(p.id, null, p.homeTurn); engine.sunDirty = true; engine.draw(director.picture(director.state()));
}

/** While the data arrives, the words of a piece make their entrance once, as good as invisible: what the browser has to prepare for them is ready when the first flight needs it. */
async function rehearse() {
  const o = $("#object"), wait = (ms) => new Promise((r) => setTimeout(r, ms)); id = "F3-006"; sheet(); id = null; o.style.opacity = ".004"; o.inert = true; await wait(40); if (!id) o.classList.add("in", "free"); await wait(1900);
  o.removeAttribute("style"); o.inert = false; if (!id) { o.classList.remove("in", "free"); o.hidden = true; o.replaceChildren(); }
}

/* ---- every frame ---- */
let before = 0, late = 0, frames = 0, changed = 0, roof = 1, struck = 0, tried = null, probe = null, calmUntil = 0, limit = 22, good = 0, view = null;
function loop(now) {
  requestAnimationFrame(loop); if (window.paused) return; const gap = now - before; before = now; step(Math.min(0.05, gap / 1000)); director.clock = now / 1000;
  if (view?.moved && gap < 250) adapt(now, gap);
}
/** Draw the room smaller while the computer cannot keep up, at once as small as needed; larger again when it can, but not back to a size that was too much a moment ago.
    A smaller picture that does not help is taken back: a phone saving its battery shows 30 pictures a second whatever is drawn. */
function adapt(now, gap) {
  late += gap; if (++frames < 16 || (frames < 40 && late / frames < 30)) return; const ms = late / frames, s = engine.scale || 1, was = tried, up = probe; late = frames = 0; if (now - changed < 700) return;
  const set = (to) => { engine.scale = to; changed = now; engine.resize(innerWidth, innerHeight, engine.level); director.need = true; }; tried = probe = null; if (now > calmUntil) limit = 22;
  if (was && ms > was.ms * 0.88) { calmUntil = now + 40000; limit = was.ms * 1.4; roof = 1; if (was.s < 1) probe = { ms: was.ms, s: was.s }; return set(1); }
  if (up && ms > up.ms * 1.15) return set(up.s);
  if (ms > limit && s > 0.5) { roof = Math.max(0.5, s * 0.95); struck = now; if (good && good < s) return set(good); tried = { ms, s }; return set(Math.max(0.5, s * Math.max(0.6, Math.sqrt(14 / ms)))); }
  const to = Math.min(now - struck > 90000 ? 1 : roof, s * 1.15); if (ms < 17.2) { good = s; if (now - changed > 5000 && to - s > 0.02) set(to); }
}
function step(dt) { const v = director.tick(dt); if (v) { view = v; engine.draw(v); overlay(); if (calm) canvas.style.opacity = v.fade.toFixed(3); } else if (view) { view.moved = false; engine.draw(view); } }
window.film = (t, o = {}) => { window.paused = true; Object.assign(director, o); director.t = t; director.dir = 0; director.need = true; director.melt = null; for (const f of [director.near, director.eve, director.turn, director.pitch, director.zoom, director.rail, director.yaw, director.tilt]) f.set(f.goal); step(0.0001); if (id) reveal(t); return t; };
window.thumb = (q) => { body.classList.add("bare"); director.safe = { l: 0, t: 0, r: innerWidth, b: innerHeight }; if (id) { id = null; director.mode = "room"; director.dir = 0; director.id = null; } id = q; director.select(q); const K = director.kinds[q]; K.fill = 0.86; film(1, { room: null }); const v = view; v.frame = null; v.stage.arch = 0; v.page = 1; Object.assign(v.stage, { lift: 1, key: 1, bulb: 0 }); v.moved = true; engine.draw(v); rest(40); id = null; return q; };
/** One frame of a recording: the clock, the shot and the page's own transitions all move on by the same step. */
window.frame = (dt, n = 3) => { window.paused = true; director.clock = (director.clock || 0) + dt; step(dt); if (view) { view.moved = false; for (let i = 0; i < n; i++) engine.draw(view); }
  for (const a of document.getAnimations()) { if (a.playState === "finished") continue; if (a.playState !== "paused") { a.pause(); a.at = +a.currentTime || 0; } a.at += dt * 1000; const end = a.effect.getComputedTiming().endTime; if (a.at >= end) a.finish(); else a.currentTime = a.at; } return director.t; };
/** For the light version and the cover: the room without the page round it; says where the pieces are. */
window.still_ = () => { body.classList.add("bare"); id_reset(); director.mode = "room"; director.rail.set(0); film(0, { room: null }); const at = Object.fromEntries(ORDER.map((q) => { const p = director.project(director.on3d(q, PIECES[q].mark)); return [q, [+(p.x / innerWidth).toFixed(4), +(p.y / innerHeight).toFixed(4)]]; })); rest(50); return JSON.stringify(at); };
window.rest = (n = 30) => { view.moved = false; for (let i = 0; i < n; i++) engine.draw(view); return engine.rested; };

/* ---- markers in the room ---- */
function marksMade() {
  marks.clear();
  $("#marks").replaceChildren(...room.ids.map(q => {
    const b = el("button", { class: "mark", "data-id": q,
      onclick: e => open(q, null, e.detail ? "" : "keys"),
      onpointerenter: () => director.touch(q), onpointerleave: () => director.touch(null),
      onfocus: () => director.touch(q), onblur: () => director.touch(null) },
      el("i"), el("span", { class: "tag", "aria-hidden": "true" },
        el("img", { src: thumb(q), alt: "" }), el("span", { class: "label" }, el("small"), el("b"), el("span"))));
    marks.set(q, b);
    return b;
  }));
  if (director.flat) {
    $("#places").replaceChildren(...Object.keys(rooms).map(key =>
      el("button", { "data-room": key, "aria-current": String(key === current),
        onclick: () => { if (current !== key) location.assign(roomURL(key, lang)); } })));
  } else {
    $("#places").replaceChildren(...stations().map((s, i) => el("button", { onclick: () => { director.go(i); hint(); } }, its(s))));
  }
  words();
  if (director.flat) $("#places [aria-current=true]").scrollIntoView({ block: "nearest", inline: "nearest" });
}
function words() {
  for (const [q, b] of marks) {
    $("small", b).textContent = STOCK[q].maker || its(room);
    $("b", b).textContent = nameOf(q);
    $(".label span", b).textContent = priceOf(q);
    b.setAttribute("aria-label", `${nameOf(q)}, ${priceOf(q)}`);
  }
  $$("#places button").forEach((b, i) => { b.textContent = its(b.dataset.room ? rooms[b.dataset.room] : stations()[i]); }); for (const f of more.words) f();
}
const hint = () => $("#hint").classList.add("done");
function overlay() {
  const R = director.room; if (!R) return; touch?.overlay(); const at = director.mode === "room" ? director.rail.x : -1;
  if (director.mode === "room") { for (const [q, b] of marks) { const p = director.project(director.on3d(q, markOf(q))), ok = p.z > 0.8 && p.x > R.l + 20 && p.x < R.r - 20 && p.y > R.t + 20 && p.y < R.b - 16; b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; if (ok && (director.hover === q || b.matches(":focus-visible,:hover"))) limitTag(b, p.x, p.y); if (ok !== b.classList.contains("in")) { b.classList.toggle("in", ok); } b.classList.toggle("on", director.hover === q); } $$("#places button").forEach((b, i) => b.setAttribute("aria-current", Math.round(at) === i)); }
  else if (id) { const b = marks.get(id), p = director.project(director.on3d(id, markOf(id))); if (b) b.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; }
  if (id) reveal(director.t); draw(); ruler ||= pen($("#ruler"), measured, { calm, need: () => { director.need = true; } }); ruler.draw();
}

/* ---- from interior to object ---- */
/** The colour a visitor tried out belongs to the visit, not to the room. */
const unpaint = () => { if (id && finish !== "seen") { finish = "seen"; paint(); } };
/** The address of the room itself, so that "back" from a piece opened by a link leads into the room. */
function home() {
  const url = new URL(location.href);
  url.hash = "";
  url.searchParams.delete("piece");
  if (!living) url.searchParams.set("room", current);
  history.replaceState(null, "", url);
}
function open(q, spot, by) {
  if (house && !room.ids.includes(q) && (house.holds(q) || first.ids.includes(q))) return house.fetchPiece(q, spot, by);
  if (!room.ids.includes(q) && roomOf.has(q)) return location.assign(roomURL(roomOf.get(q), lang, q));
  if (!room.ids.includes(q) || (id === q && director?.dir >= 0)) return; if (!director) { wish = q; $("#wait span").textContent = say("Комната открывается, потом сразу: ", "The room is opening, then straight to: ") + nameOf(q); return; } hint(); const b = marks.get(q); director.touch(null); if (!id) { b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit"); setTimeout(() => b.classList.remove("hit"), 900); } /* from piece to piece the next one is not in view yet */ if (director.glow[q]) { director.glow[q].x = 1.5; director.glow[q].goal = 0; }
  unpaint(); $("#object").removeAttribute("style"); $("#object").inert = false; id = q; tab = null; body.dataset.tab = ""; part = 0; $("#lines").replaceChildren(); $$(".print").forEach((e) => e.replaceWith()); measure(); director.select(q, spot); engine.sharpen(q); sheet(); scene("object"); title(); if (by !== "history") { if (history.state?.piece) history.replaceState({ piece: q }, "", "#" + q); else history.pushState({ piece: q }, "", "#" + q); } if (director.flat) { reveal(1); body.append(photo(true)); } if (by === "keys") $(".back").focus({ preventScroll: true });
}
function back() { if (!id) return; if (history.state?.piece) history.back(); else leave(); }
function leave() { if (!id) return; if (tab) show(null); unpaint(); director.back(); $("#object").classList.remove("in"); if (location.hash) history.replaceState(null, "", location.pathname + location.search + (room.id && room.id !== "living" ? "#" + room.id : "")); title(true); }
const title = (inRoom) => { document.title = inRoom || !id ? its(room) + " · Dialin" : `${nameOf(id)}, Dialin`; };
addEventListener("popstate", () => { const q = location.hash.slice(1); if (house && !id && (q || "living") !== director.at && house.room(q || "living")) return house.go(q || "living"); if (PIECES[q] || roomOf.has(q)) open(q, null, "history"); else leave(); });
function heard(s) {
  if (s.mode === "walk") scene("walk"); if (s.mode === "enter") setTimeout(() => { if (director.mode === "enter") scene("enter"); }, calm ? 0 : 650); if (s.mode === "room") scene("room"); if (s.mode === "room" && id) { body.removeAttribute("data-dusk"); body.removeAttribute("data-night"); body.style.removeProperty("--paper"); unpaint(); const was = id; still?.reveal(was); id = null; tab = null; body.dataset.tab = ""; $("#object").hidden = true; $("#object").replaceChildren(); $(".print")?.remove(); $("#lines").replaceChildren(); if (document.activeElement === body) marks.get(was)?.focus({ preventScroll: true, focusVisible: false }); director.touch(null); }
}
/** The words are there almost at once; the ivory behind them grows with the shot. */
function reveal(t) { const night = !!id && director.way === "stage" && director.mode === "object" && !calm && t > 0.08 && t < 0.54 ? (t < 0.4 ? "all" : "late") : ""; if (night !== (body.dataset.night || "")) { if (night) body.dataset.night = night; else delete body.dataset.night; } const dusk = !!id && !director.flat && /^(lamp|chandelier|sconce)$/.test(PIECES[id].kind) && t > 0.62 && director.mode !== "room"; if (dusk !== body.hasAttribute("data-dusk")) { body.toggleAttribute("data-dusk", dusk); body.style.setProperty("--paper", dusk ? engine.page(0.34) : ""); } const o = $("#object"), on = director.dir >= 0 ? t > (director.mode === "cross" ? 0.012 : director.way === "stage" ? 0.13 : 0.05) : t > 0.8; if (o.classList.contains("in") !== on) o.classList.toggle("in", on); const free = t > 0.72; if (o.classList.contains("free") !== free) o.classList.toggle("free", free); }

const lineOf = (i, ...k) => el("div", { class: "s", style: `--i:${i}` }, ...k);
function sheet() {
  const p = STOCK[id], P = PIECES[id], o = $("#object"), W = nameOf(id).split(" ");
  const hold = el("button", { class: "act", onclick: () => { toggle(id); updateHold(); } });
  const names = { parts: say("Материалы", "Materials"), size: say("Размеры", "Dimensions"), finish: say("Цвет", "Colour"), photo: say("Фотография", "Photograph") }, tabs = P ? [P.parts?.length && "parts", P.size && "size", !director?.flat && P.finish && "finish", !director?.flat && !p.nophoto && !p.cat && "photo"].filter(Boolean) : [];
  const others = house && !first.ids.includes(id) ? house.near(id) : companions(id);
  o.classList.remove("in", "free"); o.replaceChildren(
    el("button", { class: "back s", style: "--i:0", onclick: back }, el("svg", { viewBox: "0 0 22 12", "aria-hidden": "true" }, el("path", { d: "M22 6H1M6 1 1 6l5 5" })), its(room)),
    el("p", { class: "who s", style: "--i:1" }, [p.maker || its(room), id].join("  ·  ")),
    el("h2", { "aria-label": nameOf(id) }, W.flatMap((w, i) => [el("span", { "aria-hidden": "true" }, el("em", { style: `--w:${i}` }, w)), " "])), el("hr"),
    el("p", { class: "price s", style: "--i:3" }, el("b", {}, priceOf(id)), p.eur && el("span", {}, eur(p.eur)), p.kzt && p.qty > 1 && el("span", {}, say("за штуку", "each"))),
    el("p", { class: "stock s", style: "--i:4" }, p.qty ? say(`${p.qty} в наличии в Алматы`, `${p.qty} in stock in Almaty`) : say("Наличие уточняется", "Availability to be confirmed")),
    el("div", { class: "acts s", style: "--i:5" }, hold, p.kzt ? el("button", { class: "act quiet", onclick: buy }, say("Купить онлайн", "Buy online")) : el("a", { class: "act quiet", href: wa([id]), target: "_blank", rel: "noopener" }, say("Узнать цену", "Ask for price"))),
    ...(P?.finish && !director?.flat ? [el("div", { class: "tabs s", style: "--i:7" }, el("button", { "data-tab": "finish", "aria-expanded": "false", onclick: () => show(tab === "finish" ? null : "finish") }, names.finish))] : []),
    passportOf(tabs),
    el("div", { class: "tab s", style: "--i:8", id: "tab" }),
    el("p", { class: "fine s", style: "--i:9" }, director?.flat ? say("В интерьере показана приблизительная модель.", "The room shows an approximate model.") : p.exact ? say("На модель наложена фотография самой вещи.", "The model carries a photograph of the piece itself.") : say("Модель сделана по фотографии и приблизительна. Судите о вещи по снимку.", "The model was made from the photograph and is approximate. Judge the piece by its photo."), " ", p.kzt && say("Цена в тенге предварительная.", "Tenge prices are provisional.")),
    el("div", { class: "near", role: "group", "aria-label": say("Сочетается с", "Pairs well with") }, others.map((q) => el("button", { onclick: (e) => open(q, null, e.detail ? "" : "keys") }, el("i", { class: "glow" }), el("img", q[0] === "F" ? { class: "cut", src: `${HOUSE}c/${q}.webp`, alt: "" } : { class: /^L131[23]$/.test(q) ? "flat oval" : "flat", src: `../house/p/${q}.webp`, alt: "" }), el("span", {}, nameOf(q), el("span", {}, priceOf(q)))))));
  o.hidden = false; o.scrollTop = 0; updateHold(); resting();
}
/** The four cards under the piece: sizes, material, photographs, maker. */
function passportOf(tabs) {
  const q = id, shots = tabs.includes("photo") || director?.flat ? pictures(q) : [], o = passport({ id: q, S: { cat: STOCK[q].cat, ...facts(q) }, el, say, HERE: HOUSE, live: !director?.flat, shown: ruled, thumbs: shots.map((x) => x.small || x.src), count: director?.flat ? 0 : shots.length,
    near: () => { if (tabs.includes("parts")) show(tab === "parts" ? null : "parts"); }, open: () => show(tab === "photo" ? null : "photo"), lines: (on) => { ruled = on; store.set("dialin-lines", on); if (on && tab) show(null); ruler?.again(); director.need = true; } });
  o.classList.add("s"); o.style.setProperty("--i", 6); return o;
}
/** With no tab open the space tells the basic facts. */
function resting() {
  const p = STOCK[id], P = PIECES[id], fact = p[lang === "ru" ? "mru" : "men"], note = p[lang === "ru" ? "nru" : "nen"];
  if (!P) {
    const size = p.size && comma(p.size) + nb + (p.unit === "m" ? say("м", "m") : say("см", "cm"));
    const field = (key, value) => [el("dt", {}, key), el("dd", {}, value || say("Уточняется", "On request"))];
    $("#tab").replaceChildren(el("dl", { class: "facts" },
      !p.maker && field(say("Производитель", "Maker"), null),
      field(p.colour ? say("Цвет", "Colour") : say("Материал", "Material"), fact),
      field(say("Размер", "Size"), size)),
      ...(note ? [el("p", { class: "dim" }, note)] : []),
      ...[]);
    return;
  }
  $("#tab").replaceChildren(...[P.seen && el("p", { class: "seen" }, its(P.seen)), fact && el("p", {}, fact[0].toUpperCase() + fact.slice(1)), p.size ? el("p", { class: "dim" }, comma(p.size) + nb + (p.unit === "m" ? say("м", "m") : say("см", "cm"))) : id !== "F3-010" && el("p", { class: "dim" }, say("Размер в списке не указан. Измерим по вашей просьбе.", "The list gives no size. We will measure it if you ask.")), note && el("p", { class: "dim" }, note), P.more && el("p", {}, el("a", { href: P.more.href }, its(P.more)))].filter(Boolean));
}
function show(k) {
  if (k === "size") { ruled = true; ruler?.again(); k = null; }
  tab = k; body.dataset.tab = k || ""; $$("button[data-tab]").forEach((b) => b.setAttribute("aria-expanded", String(b.dataset.tab === k))); const P = PIECES[id], p = STOCK[id], t = $("#tab"); $(".print:not(.big)")?.remove(); $("#lines").replaceChildren(); shown = performance.now(); director.keep(0.8); measure();
  if (!k) { director.detail(null); return resting(); }
  if (k === "parts") return choosePart(part);
  director.detail(k === "photo" ? P.photo || null : null);
  if (k === "size") t.replaceChildren(el("p", {}, P.size ? (P.sizeNote ? its(P.sizeNote) : say("Размеры из списка салона, в сантиметрах.", "Sizes from the showroom's list, in centimetres.").replace(p.unit === "m" ? say("сантиметрах", "centimetres") : "\u0000", say("метрах", "metres"))) : say("Размера в списке нет, поэтому мы его не показываем. Измерим вещь по вашей просьбе.", "The list gives no size, so none is shown. We will measure the piece if you ask.")), ...(P.size && !P.sizeNote && p.size ? [el("p", { class: "dim" }, comma(p.size) + nb + (p.unit === "m" ? say("м", "m") : say("см", "cm")))] : []));
  if (k === "photo") { body.append(photo()); t.replaceChildren(el("p", {}, p.exact ? say("Это сама вещь. Её снимок лежит и на модели.", "This is the piece itself. The same picture lies on the model.") : say("По этому снимку сделана модель. Мелкие детали и оттенки могут отличаться.", "The model was made from this picture. Small details and shades may differ."))); }
  if (k === "finish") { const F = P.finish, draw = () => t.replaceChildren(el("div", { class: "parts" }, ["seen", "list"].map((f) => el("button", { "aria-pressed": String(finish === f), onclick: () => { finish = f; paint(); draw(); refocus(); } }, its(F[f])))), el("p", {}, its(P.parts[0][finish === "seen" ? "seen" : "list"])), el("p", { class: "dim" }, F[lang])); draw(); }
}
const refocus = () => $("#tab [aria-pressed=true]")?.focus({ preventScroll: true });
function choosePart(i) {
  part = i; const P = PIECES[id], q = P.parts[i], t = $("#tab"), held = t.contains(document.activeElement); shown = performance.now(); director.detail(q);
  t.replaceChildren(el("div", { class: "parts" }, P.parts.map((r, j) => el("button", { "aria-pressed": String(j === i), onclick: () => choosePart(j) }, its(r)))), ...[its(q.list) && el("p", {}, its(q.list)), its(q.seen) && el("p", { class: "dim" }, its(q.seen))].filter(Boolean)); if (held) refocus();
}
/** Paint the table white, as the list has it, or dark, as the photograph has it. */
function paint() {
  const swap = PIECES[id].finish.swap, piece = director.pieces.get(id); for (const o of piece.meshes) { const c = swap[o.userData.mat]; if (!c) continue; const u = o.material.uniforms.uColor.value; o.userData.own ??= u.clone(); const to = finish === "list" ? new T.Vector3(...c) : o.userData.own, from = u.clone(), t0 = performance.now(), mine = (o.userData.painting = {}); const go = () => { if (o.userData.painting !== mine) return; const k = calm ? 1 : ramp(0, 1, (performance.now() - t0) / 700); u.lerpVectors(from, to, k); director.need = true; if (k < 1) requestAnimationFrame(go); }; go(); }
}

/** Dimension lines stand where the visitor can read them: on the near sides of the piece, the height at its outer edge. */
function sizeLines() {
  const D = PIECES[id].size, P = director.pieces.get(id), { lo, hi } = P, m = 0.055 + Math.max(hi[0] - lo[0], hi[2] - lo[2]) * 0.05, w = (...a) => director.on3d(id, a), out = [], low = (a, b) => (director.project(a).y > director.project(b).y ? 0 : 1);
  if (P.hang) { if (D.x) out.push([w(lo[0], lo[1], lo[2] - m), w(hi[0], lo[1], lo[2] - m), D.x]); if (D.z) out.push([w(hi[0] + m, lo[1], lo[2]), w(hi[0] + m, lo[1], hi[2]), D.z]); return out; }
  const z = D.at ? D.at + 0.05 : 0, near = [low(w(0, lo[1], 0), w(0, hi[1], 0)) ? hi[1] + m : lo[1] - m, low(w(lo[0], 0, 0), w(hi[0], 0, 0)) ? hi[0] + m : lo[0] - m], c = director.last.cam, t = Math.atan2(c.l.y - c.p.y, c.l.x - c.p.x);
  if (D.x) out.push([w(lo[0], near[0], z), w(hi[0], near[0], z), D.x]); if (D.y) out.push([w(near[1], lo[1], z), w(near[1], hi[1], z), D.y]);
  if (D.d) { const r = (hi[0] - lo[0]) / 2, q = (s, f) => new T.Vector3(P.pos.x + Math.sin(t) * r * s - Math.cos(t) * (r + m) * f, P.pos.y - Math.cos(t) * r * s - Math.sin(t) * (r + m) * f, 0); out.push([q(-1, 1), q(1, 1), D.d]); }
  if (D.z) { let best = null, far = -1e9; for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) { const q = w(x, y, 0), s = director.project(q).x; if (s > far) { far = s; best = q; } } if (D.d || D.at) best = new T.Vector3(P.pos.x + Math.sin(t) * hi[0], P.pos.y - Math.cos(t) * hi[0], 0); best.x += Math.sin(t) * m; best.y -= Math.cos(t) * m; out.push([best, best.clone().setZ(hi[2]), D.z]); }
  return out;
}

/* ---- pen lines over the picture ---- */
const NS = "http://www.w3.org/2000/svg", put = (tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); return e; };
function draw() {
  const g = $("#lines"), k = Math.min(1, (performance.now() - shown) / 900); if (!id || !tab || director.mode !== "object" || director.dir < 0) { if (g.firstChild) g.replaceChildren(); return; }
  if (tab === "never") { // the size lines are drawn by passport.js
    const out = []; sizeLines().forEach(([A, B, n], i) => { const e = calm ? 1 : ramp(0.12 * i + 0.1, 0.12 * i + 0.75, k), a = director.project(A), b = director.project(B), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, tx = (-dy / l) * 6, ty = (dx / l) * 6; if (e <= 0) return;
      out.push(put("line", { x1: mx - (dx / 2) * e, y1: my - (dy / 2) * e, x2: mx + (dx / 2) * e, y2: my + (dy / 2) * e })); if (e > 0.96) for (const q of [a, b]) out.push(put("line", { x1: q.x - tx, y1: q.y - ty, x2: q.x + tx, y2: q.y + ty })); const t = put("text", { x: mx, y: my, opacity: ramp(0.4, 1, e) }); t.textContent = comma(n); out.push(t); });
    g.replaceChildren(...out); if (k < 1) director.need = true;
  } else if (tab === "parts" && !narrow()) {
    const q = PIECES[id].parts[part], a = director.project(director.on3d(id, q.at)), b = $(".parts button:last-child")?.getBoundingClientRect(), e = calm ? 1 : ramp(0.35, 1, k); if (!b || e <= 0) { g.replaceChildren(); if (k < 1) director.need = true; return; } const x0 = b.right + 14, y0 = b.top + b.height / 2, r = 7, mx = x0 + (a.x - x0) * 0.42, len = Math.hypot(a.x - x0, a.y - y0) + 80;
    g.replaceChildren(put("path", { class: "gold", d: `M${x0} ${y0}H${mx.toFixed(1)}L${(a.x - r).toFixed(1)} ${a.y.toFixed(1)}`, "stroke-dasharray": len, "stroke-dashoffset": len * (1 - e) }), ...(e > 0.94 ? [put("circle", { cx: a.x, cy: a.y, r })] : [])); if (k < 1) director.need = true;
  } else if (g.firstChild) g.replaceChildren();
}

/* ---- side panel ---- */
const side = $("#side"), close = () => side.close(), panel = (title, ...k) => { side.classList.remove("collection"); side.setAttribute("aria-label", title); side.replaceChildren(el("button", { class: "x", "aria-label": say("Закрыть", "Close"), onclick: close }), el("h2", {}, title), ...k.flat().filter(Boolean)); if (!side.open) side.showModal(); side.scrollTop = 0; };
const row = (q, go) => el(go ? "button" : "div", { class: "row", onclick: go || (() => {}) }, el("img", { src: STOCK[q]?.thumb && !first.ids.includes(q) ? STOCK[q].thumb : PIECES[q] ? `w/thumb-${q}.webp` : STOCK[q] ? `../house/p/${q}.webp` : "../logo/mark-gold.svg", alt: "" }), el("span", {}, el("b", {}, STOCK[q] ? nameOf(q) : q.startsWith("cloth:") ? `Frette ${q.slice(6)}` : say("Ковёр ", "Carpet ") + q), el("span", {}, STOCK[q] ? priceOf(q) : say("Из другого раздела", "From another section"))));
function collectionPanel(title, ...content) {
  panel(title, ...content);
  side.classList.add("collection");
  const heading = el("div", { class: "collection-head" }, $(".x", side), $("h2", side));
  side.prepend(heading);
}
function roomMenu() {
  if (house) return house.menu();
  const links = Object.entries(rooms).map(([key, r]) =>
    el("a", { href: roomURL(key, lang), "aria-current": key === current ? "page" : null },
      el("img", { src: interior(key), alt: "" }), el("span", {}, its(r)), el("small", {}, String(r.ids.length).padStart(2, "0"))));
  collectionPanel(say("Комнаты", "Rooms"),
    el("div", { class: "room-grid" }, links));
}
function all() {
  const grid = el("div", { class: "piece-grid" });
  const filters = el("div", { class: "filters" });
  function render(whole) {
    const ids = !whole ? room.ids : house ? house.rooms.flatMap((r) => r.lines.filter((q) => STOCK[q])) : [...roomOf.keys()], roomName = (q) => its(house?.rooms.find((r) => r.lines.includes(q)) || rooms[roomOf.get(q)] || room);
    $$("button", filters).forEach((b, i) => b.setAttribute("aria-pressed", String(i === Number(whole))));
    grid.replaceChildren(...ids.map(q => {
      const p = STOCK[q];
      const maker = whole ? roomName(q) : p.maker || q;
      return el("button", { "data-piece": q, onclick: e => { close(); open(q, null, e.detail ? "" : "keys"); } },
        el("span", { class: "mount" }, el("img", { src: thumb(q), alt: "", loading: "lazy" })),
        el("small", {}, maker), el("b", {}, nameOf(q)), el("span", {}, priceOf(q)));
    }));
  }
  if (Object.keys(rooms).length > 1) filters.append(el("button", { onclick: () => render(false) }, its(room), " · ", room.ids.length),
    el("button", { onclick: () => render(true) }, say("Весь дом", "Whole house"), " · ", house ? house.rooms.reduce((n, r) => n + r.lines.filter((q) => STOCK[q]).length, 0) : roomOf.size));
  render(false);
  collectionPanel(say("Все предметы", "All pieces"), filters, grid,
    el("p", { class: "fine" }, say("Модели приблизительны. Цены в тенге предварительные.", "Models are approximate. Tenge prices are provisional.")));
}
function picks() {
  const ids = [...picked], sum = ids.reduce((s, q) => s + (STOCK[q]?.kzt || 0), 0), open_ = ids.filter((q) => !STOCK[q]?.kzt).length; panel(say("Подборка", "Selection"), ids.length ? el("ul", {}, ids.map((q) => el("li", {}, row(q, (roomOf.has(q) || house?.rooms.some((r) => r.lines.includes(q))) && ((e) => { close(); open(q, null, e.detail ? "" : "keys"); })), el("button", { class: "drop", "aria-label": `${say("Убрать", "Remove")}: ${STOCK[q] ? nameOf(q) : q}`, onclick: () => { toggle(q); picks(); if (id === q) updateHold(); } }, say("Убрать", "Remove"))))) : el("p", {}, say("Нажмите на вещь в комнате и отложите её. Она появится здесь.", "Choose a piece in the room and hold it. It will appear here.")),
    sum > 0 && el("p", { class: "sum" }, el("span", {}, open_ ? say("Итого, где цена известна", "Total of the prices known") : say("Итого", "Total")), el("span", {}, kzt(sum))), sum > 0 && open_ > 0 && el("p", { class: "fine" }, say(`Не вошло в сумму, цена по запросу: ${open_}`, `Not in this sum, price on request: ${open_}`)), ids.length > 0 && el("a", { class: "act", href: wa(ids), target: "_blank", rel: "noopener" }, say("Отправить подборку в WhatsApp", "Send the selection on WhatsApp")), ids.length > 0 && el("p", { class: "fine" }, say("Это макет сайта, бронь пока не отправляется в салон.", "This is a mock-up of the site, so holds do not reach the showroom yet.")));
}
function buy() {
  const q = id, hold = el("button", { class: "act", onclick: () => { if (!picked.has(q)) toggle(q); close(); updateHold(); } }, say("Отложить на 48 часов", "Hold for 48 hours"));
  panel(say("Купить онлайн", "Buy online"), row(q), el("p", {}, say("Оплата картой и через Kaspi заработает, когда сайт откроется. Пока вещь можно отложить на 48 часов или спросить о ней в салоне.", "Payment by card and Kaspi starts when the site opens. Until then you can hold the piece for 48 hours or ask the showroom about it.")), hold, el("a", { class: "act quiet", href: wa([q]), target: "_blank", rel: "noopener" }, say("Спросить в WhatsApp", "Ask on WhatsApp")));
}
function updateHold() {
  const button = $(".object .act");
  if (!button) return;
  button.textContent = picked.has(id) ? say("Отложено", "On hold") : say("Отложить на 48 часов", "Hold for 48 hours");
  button.setAttribute("aria-pressed", String(picked.has(id)));
}
function ways() {
  const W = { drawing: [say("Чертёж", "Drawing"), say("Комната превращается обратно в рисунок архитектора, линии гаснут.", "The room turns back into the architect's drawing, then the lines fade.")], light: [say("Свет", "Light"), say("Дневной свет заливает комнату, пока не останется слоновая кость.", "Daylight floods the room until only ivory is left.")], stage: [say("Сцена", "Stage"), say("В зале гаснет свет, вещь остаётся в луче, потом открывается белая сцена.", "The house lights go down, the piece stays in its beam, then the ivory stage opens.")] };
  panel(say("Как комната уступает место вещи", "How the room makes way for a piece"), Object.entries(W).map(([k, [a, b]]) => el("button", { class: "way", onclick: () => { close(); director.way = k; if (id) { director.t = 0; back(); } setTimeout(() => open("F3-006"), 350); } }, el("b", {}, a, director.way === k && el("i", {}, say("включён", "active"))), el("span", {}, b))));
}

/* ---- hands ---- */
function listen() {
  $$("[data-lang]").forEach((b) => b.addEventListener("click", () => { lang = b.dataset.lang; store.set("dialin-lang", lang);
    const url = new URL(location.href); url.searchParams.set("lang", lang); history.replaceState(history.state, "", url);
    texts(); if (director) { words(); if (id) { const k = tab; sheet(); $("#object").classList.add("in"); if (director.flat) { $(".print")?.remove(); body.append(photo(true)); } if (k) show(k); } } }));
  $("#rooms").addEventListener("click", roomMenu);
  $("#picks").addEventListener("click", picks); $("#list").addEventListener("click", all); $("#ways").addEventListener("click", ways);  $("#early").addEventListener("click", all);
  $("#time").addEventListener("click", (e) => { if (!director) return; const on = e.target.getAttribute("aria-pressed") !== "true";
    if (director.flat) still.light(on);
    else { if (on && !engine.evening) return; director.eve.goal = on ? 1 : 0; director.need = true; }
    e.target.setAttribute("aria-pressed", String(on)); e.target.dataset.ru = on ? "День" : "Вечер"; e.target.dataset.en = on ? "Day" : "Evening"; e.target.textContent = e.target.dataset[lang]; });
  addEventListener("resize", () => { if (!director || director.flat) return; size(); aimDoor(); director.reframe(); }); document.fonts.addEventListener("loadingdone", measure);
  const P = new Map(); let moved = 0, pinch = 0;
  canvas.addEventListener("pointerdown", (e) => { if (!director) return; canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); moved = P.size > 1 ? 99 : 0; body.dataset.hold = ""; if (director.mode === "enter") director.rush = 3.2; });
  canvas.addEventListener("pointermove", (e) => {
    if (!director) return;
    if (e.pointerType === "mouse") director.pointer(e.clientX, e.clientY); const p = P.get(e.pointerId);
    if (!p) { if (director.mode === "room" && e.pointerType === "mouse") { const other = inside(e) && touch?.over(e.clientX, e.clientY), q = inside(e) && !other ? director.pick(e.clientX, e.clientY) : null; director.touch(q); body.toggleAttribute("data-over", !!(q || other)); } return; }
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) director.wheel((pinch - d) * (director.mode === "room" ? -2 : 5)); pinch = d; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 5) { director.drag(dx, dy); hint(); }
  });
  const up = (e) => { if (!P.delete(e.pointerId)) return; pinch = 0; if (!P.size) delete body.dataset.hold; if (e.type === "pointerup" && moved <= 5 && !P.size && inside(e) && (director.mode === "room" || (director.mode === "enter" && director.t > 0.6))) { if (touch?.tap(e.clientX, e.clientY)) return; const q = director.pick(e.clientX, e.clientY); if (q) open(engine.pieces.get(q).twin || q); } else if (e.type === "pointerup" && moved <= 5 && director.mode === "walk") director.turnRound(); };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("pointerleave", () => { if (director && !P.size) director.touch(null); });
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); if (!director) return; director.wheel(e.deltaMode ? e.deltaY * 30 : e.deltaY); hint(); }, { passive: false }); canvas.addEventListener("dblclick", () => { if (director.mode === "object") director.detail(null); });
  addEventListener("keydown", (e) => { if (!director || side.open || $("#zoom").open || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === "Escape") { if (tab) show(null); else back(); } const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return; if (director.mode === "room" && d[0]) director.go(Math.round(director.rail.goal) + d[0]); else if (director.mode === "object") director.drag(d[0] * 46, d[1] * 30); else return; e.preventDefault(); });
}
const inside = (e) => { const R = director.room; return e.clientX > R.l && e.clientX < R.r && e.clientY > R.t && e.clientY < R.b; };
function texts() { document.documentElement.lang = lang; $("#room").setAttribute("aria-label", its(room)); title(); $$("[data-ru]").forEach((e) => { e.textContent = e.dataset[lang]; }); $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang))); touch?.words(); }
window.id_reset = () => { if (!id) return; id = null; tab = null; director.mode = "room"; director.id = null; director.dir = 0; director.t = 0; director.near.set(0); $(".print")?.remove(); $("#lines").replaceChildren(); };
Object.assign(window, { open_: open, back_: back, show_: show, marks_: marks }); start();
