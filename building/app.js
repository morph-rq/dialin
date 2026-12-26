// The page of the house: words, buttons, addresses. What moves in the picture is stage.js, what things are is stock.js.
import { STOCK } from "./stock.js"; import { gallery } from "./gallery.js"; import { cards as passport, pen } from "./passport.js";
const $ = (s, o = document) => o.querySelector(s), body = document.body, root = document.documentElement, q = new URLSearchParams(location.search), nb = "\u00a0", calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a private window keeps nothing */ } } };
const el = (tag, o = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (v != null && v !== false) k.startsWith("on") ? n.addEventListener(k.slice(2), v) : n.setAttribute(k, v === true ? "" : v); n.append(...kids.flat().filter((x) => x != null && x !== false)); return n; };
const arrow = (left) => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 22 12" aria-hidden="true"><path d="${left ? "M22 6H1M6 1 1 6l5 5" : "M0 6h21M16 1l5 5-5 5"}"/></svg>`; return t.content.firstChild; };
let lang = q.get("lang") || store.get("dialin-lang", "ru"); const say = (ru, en) => (lang === "en" ? en : ru), name = (id) => STOCK[id][lang] || STOCK[id].ru;
const group = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, nb), price = (s) => (s.kzt ? `${group(s.kzt)}${nb}₸` : say("Цена по запросу", "Price on request"));
const ORDER = Object.keys(STOCK).filter((id) => STOCK[id]), picked = new Set(store.get("dialin-pick", [])), count = () => { $("[data-count]").textContent = picked.size || ""; };
const wa = (id) => "https://wa.me/77770998477?text=" + encodeURIComponent(say("Здравствуйте! Интересует вещь с сайта:\n", "Hello! I am interested in this piece:\n") + `${name(id)}, ${STOCK[id].maker || ""} (${id})`);
const plain = (id) => id.split(/[~^]/)[0]; let touched = ""; // a second piece of the same kind is "F4-033~2"
let stage = null, came = "", tour = ORDER; const HERE = new URL(".", import.meta.url).href, up = (f) => new URL(`../${f}`, HERE).href; // the page may lie elsewhere, its files lie here

/* ---- words that depend on the language ---- */
const FLOORS = [["4", "Четвёртый этаж", "Fourth floor", 4], ["3", "Третий этаж", "Third floor", 3], ["1", "Ковры, ткани, халаты", "Carpets, fabrics, robes", 1]];
function words() {
  root.lang = lang; for (const n of document.querySelectorAll("[data-ru]")) n.textContent = n.dataset[lang]; for (const n of document.querySelectorAll("[data-ru-label]")) n.setAttribute("aria-label", n.dataset[lang + "Label"]); for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", b.dataset.lang === lang);
  document.title = say("Дом Dialin", "The Dialin house"); count(); const makers = (f) => { const m = {}; for (const s of Object.values(STOCK)) if (s.f === f && s.maker) m[s.maker] = (m[s.maker] || 0) + 1; return Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 4).join(", "); };
  const cabin = document.createElement("template"); cabin.innerHTML = '<svg class="cabin" viewBox="0 0 27 42" aria-hidden="true"><path class="in" d="M2 40V13.500a11.500 11.500 0 0 1 23 0V40z"/><path class="door" d="M2 40V13.500A11.500 11.500 0 0 1 13.500 2V40z"/><path class="door r" d="M25 40V13.500A11.500 11.500 0 0 0 13.500 2V40z"/><path class="frame" d="M2 40V13.500a11.500 11.500 0 0 1 23 0V40z"/></svg>';
  $("#lift").replaceChildren(cabin.content.firstChild, ...FLOORS.map(([n, ru, en, f]) => el("a", { href: `#${n}`, "data-floor": n }, el("b", {}, n), el("span", {}, say(ru, en)), el("small", {}, f === 1 ? say("Двери в другие залы", "Doors to the other rooms") : `${makers(f)}. ${say("Вещей", "Pieces")}: ${ORDER.filter((id) => STOCK[id].f === f).length}`))));
  // the windows of a floor light up as soon as somebody points at it, reaches it with the keyboard or puts a finger on it
  for (const a of $("#lift").querySelectorAll("a")) { const on = () => { cabinTo(a); if (stage) stage.glowTo = a.dataset.floor; }, off = () => { cabinTo(); if (stage) stage.glowTo = null; }; for (const k of ["pointerenter", "pointerdown", "focus"]) a.addEventListener(k, on); for (const k of ["pointerleave", "pointercancel", "blur"]) a.addEventListener(k, off); }
  cabinTo(); hint();
}
/** The cabin goes to the floor one points at, and stands with open doors where one is. */
function cabinTo(a) { const lift = $("#lift"), now = stage?.open_ || (stage?.where === "house" && stage.street ? 1 : 0), at = a || $(`[data-floor="${now || 1}"]`, lift); if (!at) return; lift.style.setProperty("--at", at.offsetTop + at.offsetHeight / 2 - 21); $(".cabin", lift).classList.toggle("open", !!now && at.dataset.floor === String(now)); for (const x of lift.querySelectorAll("a")) x.dataset.floor === String(now) ? x.setAttribute("aria-current", "true") : x.removeAttribute("aria-current"); }
function hint() {
  const s = body.dataset.scene;
  $("#hint").textContent = s === "floor" ? say("План этажа условный. Войдите в комнату или поверните этаж.", "The floor plan is schematic. Step into a room or turn the floor.")
    : s === "room" ? say("Нажмите на вещь, чтобы рассмотреть её.", "Choose a piece to look at it closely.")
    : stage?.street ? say("Выберите дверь.", "Choose a door.")
    : body.hasAttribute("data-overview") ? say("Перетащите карту. Нажмите на дом, чтобы вернуться.", "Drag to pan. Select the house to return.")
    : say("Потяните, чтобы повернуть. Колёсико меняет масштаб.", "Drag to rotate. Scroll to zoom.");
}
const scene = (s) => { body.dataset.scene = s; hint(); requestAnimationFrame(() => cabinTo()); };
/** What was pressed says so at once and keeps saying it until the way begins, however long its files take. */
let pressed = null; const press = (a) => { if (pressed !== a) pressed?.removeAttribute("data-pressed"); pressed = a; a?.setAttribute("data-pressed", ""); };
document.addEventListener("click", (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a && a.getAttribute("href") !== location.hash) press(a); });
/** Whoever goes by keyboard finds himself in the new panel, on the same button if it is there again. */
let keys = false, held = ""; addEventListener("keydown", (e) => { keys = true; held = document.activeElement?.rel || ""; }, true); addEventListener("pointerdown", () => { keys = false; }, true);
const attend = (o) => { if (keys && (document.activeElement === body || !document.activeElement?.checkVisibility?.({ visibilityProperty: true }))) ((held && $(`[rel=${held}]`, o)) || $(".back,a,button", o))?.focus({ preventScroll: true }); };
const reveal = (o) => { o.hidden = false; o.classList.add("off"); void o.offsetWidth; o.classList.remove("off"); attend(o); };

/* ---- one piece ---- */
const shots = gallery({ el, say, STOCK, HERE, name, stage: () => stage, live: () => !!stage && !body.hasAttribute("data-still") });
function panel(id) {
  const s = STOCK[id], o = $("#object"), i = tour.indexOf(id), at = (k) => tour[(i + k + tour.length) % tour.length], light = s.g === "light", live = !!stage && !body.hasAttribute("data-still"), home = stage?.places[id], from = came || (!live ? "#all" : home ? `#${home.f}-${home.r}` : s.f ? `#${s.f}` : "#"), room = from.match(/^#([34])-(\d+)$/); o.scrollTop = 0; body.removeAttribute("data-near");
  const hold = () => (picked.has(id) ? say("В подборке", "In your selection") : say("Отложить на 48 часов", "Hold for 48 hours")), views = el("div", { class: "views", role: "group", "aria-label": say("Виды", "Views") });
  const press = (b, x) => { for (const q of views.querySelectorAll("[data-spot]")) q.setAttribute("aria-pressed", q === b); body.toggleAttribute("data-near", !!x); stage?.detail(x || null); };
  const seenClose = (k) => press(views.querySelectorAll("[data-spot]")[k + 1], s.spots[k]);
  if (live && s.spots?.length) views.append(el("button", { "data-spot": "", "aria-pressed": "true", onclick: (e) => press(e.currentTarget) }, thumb(id), el("span", {}, say("Целиком", "Whole"))), ...s.spots.map((x, k) => el("button", { "data-spot": "", "aria-pressed": "false", onclick: (e) => press(e.currentTarget, x) }, el("img", { src: `${HERE}d/${id}-${k + 1}.webp`, alt: "", width: 480, height: 360, loading: "lazy", decoding: "async" }), el("span", {}, x[lang] || x.ru))));
  if (light && live) views.append(el("button", { class: "lamp", "aria-pressed": "true", onclick: (e) => { const b = e.currentTarget, on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); b.textContent = on ? say("Выключить", "Switch off") : say("Включить", "Switch on"); dusk(on || evening()); stage.lamp(on); } }, say("Выключить", "Switch off")));
  const cards_ = passport({ id, S: s, el, say, HERE, thumbs: shots.thumbs(id), count: shots.count(id), live, shown: ruled, near: seenClose, open: (i, from) => shots.show(id, i, from), lines: (on) => { ruled = on; store.set("dialin-lines", on); rules?.again(); if (on) press(views.querySelector("[data-spot]")); } });
  shots.ready.then(() => { const o = $(".photos", cards_), n = shots.count(id); if (o && n > 1 && o.isConnected) o.replaceWith($(".photos", passport({ id, S: s, el, say, HERE, thumbs: shots.thumbs(id), count: n, live, open: (i, from) => shots.show(id, i, from) }))); });
  o.replaceChildren(...[
    el("a", { class: "back", href: from }, arrow(true), from === "#all" ? say("Все вещи", "All pieces") : room ? roomName(stage.rooms[room[1]][room[2] - 1]) : from === "#" ? say("Дом", "The house") : say(`${from[1]} этаж`, `Floor ${from[1]}`)),
    live ? null : still(id), el("p", { class: "who" }, s.maker || say("Изготовитель не указан", "Maker not stated")), el("h2", {}, name(id)), el("hr"),
    el("p", { class: "price" }, el("b", {}, price(s)), s.eur ? el("span", {}, `${group(s.eur)}${nb}€`) : null),
    s.qty ? el("p", { class: "fact" }, `${say(`${s.qty}${nb}в наличии в Алматы`, `${s.qty} in stock in Almaty`)}, ${say(`${s.f}${nb}этаж салона`, `floor ${s.f} of the showroom`)}`) : null, s.clash ? el("p", { class: "fact" }, s.clash[lang === "en" ? 1 : 0]) : null,
    live ? el("p", { class: "fact" }, say("Модель приблизительная, сделана по фотографии.", "An approximate model, shaped from the photograph.")) : null,
    s.note ? el("p", { class: "fact" }, s.note[lang === "en" ? 1 : 0]) : null,
    el("div", { class: "acts" }, el("button", { class: "act", "aria-pressed": picked.has(id), onclick: (e) => { picked.has(id) ? picked.delete(id) : picked.add(id); store.set("dialin-pick", [...picked]); count(); e.currentTarget.setAttribute("aria-pressed", picked.has(id)); e.currentTarget.textContent = hold(); } }, hold()), el("a", { class: "act quiet", href: wa(id), target: "_blank", rel: "noopener" }, say("Спросить в WhatsApp", "Ask on WhatsApp"))),
    cards_, views.firstChild ? views : null, el("div", { class: "near" }, el("a", { href: `#${at(-1)}`, rel: "prev", "aria-label": say(`Предыдущая вещь: ${name(at(-1))}`, `Previous piece: ${name(at(-1))}`) }, arrow(true), el("span", {}, name(at(-1)))), el("a", { href: `#${at(1)}`, rel: "next", "aria-label": say(`Следующая вещь: ${name(at(1))}`, `Next piece: ${name(at(1))}`) }, el("span", {}, name(at(1))), arrow(false)))].filter(Boolean));
}
/** Size lines stand round the model while one looks at the whole of it. */
let ruled = store.get("dialin-lines", true), rules = null;
const measured = () => {
  const id = stage?.id, h = location.hash.slice(1), s = STOCK[h]; if (!ruled || !s?.dim || body.dataset.scene !== "object" || $("#object").classList.contains("off") || body.hasAttribute("data-near") || body.hasAttribute("data-real") || stage.run || stage.where !== "piece" || plain(id || "") !== h) return null;
  const p = stage.e.pieces.get(stage.on.has(id) ? id : id + "^") || stage.e.pieces.get(id); if (!p) return null; const V = p.group.matrixWorld.elements, c = stage.e.cam.matrixWorld.elements, f = [-c[8], -c[9]]; // the way the camera looks, turned into the axes of the piece
  return { id: h, D: s.dim, P: p, at: (x, y, z) => stage.project([V[0] * x + V[4] * y + V[8] * z + V[12], V[1] * x + V[5] * y + V[9] * z + V[13], V[2] * x + V[6] * y + V[10] * z + V[14]]), look: [f[0] * V[0] + f[1] * V[1], f[0] * V[4] + f[1] * V[5]] };
};
/** Without the live picture the photograph of the piece stands there at once, or else a picture of its model; each says what it is, and where there is neither, that is said too. */
function still(id) {
  const s = STOCK[id], f = el("figure", { class: "still" }), words_ = (t) => el("figcaption", {}, t), none = () => { f.classList.add("none"); f.replaceChildren(words_(say("Снимка этой вещи пока нет. Её можно посмотреть в салоне.", "There is no picture of this piece yet. It can be seen in the showroom."))); };
  const model = () => { const t = new Image(); t.onload = () => f.replaceChildren(el("div", { class: "turn", role: "img", "aria-label": name(id), style: `background-image:url(${t.src})` }), words_(say("Модель, приблизительная", "Approximate model"))); t.onerror = none; t.src = `${HERE}s/${id}.webp`; };
  if (s.photo) f.append(el("img", { src: `${HERE}f/${id}.webp`, width: s.photo[0], height: s.photo[1], alt: s.seen?.[lang === "en" ? 1 : 0] || name(id), fetchpriority: "high", onerror: model }), words_(s.cat ? say("Фото из каталога", "Catalogue photo") : say("Фото из салона", "Showroom photo"))); else model(); return f;
}
function photo(id) { const s = STOCK[id], d = $("#photo"); d.replaceChildren(el("img", { src: `${HERE}f/${id}.webp`, width: s.photo[0], height: s.photo[1], alt: s.seen?.[lang === "en" ? 1 : 0] || name(id) }), el("p", {}, s.seen?.[lang === "en" ? 1 : 0] || name(id)), el("button", { "aria-label": say("Закрыть", "Close"), onclick: () => d.close() }, "×")); d.showModal(); }

/* ---- a room: its name, what stands in it, the rooms next door ---- */
const inRoom = (n, k) => Object.entries(stage.places).filter(([id, p]) => p.f === n && p.r === k && STOCK[plain(id)]).map(([id]) => plain(id)).filter((id, i, all) => all.indexOf(id) === i), roomName = (r) => r[lang] || r.ru;
const thumb = (id) => { const i = ORDER.indexOf(id), rows = Math.ceil(ORDER.length / 13), n = el("i", { "aria-hidden": "true" }); n.style.backgroundPosition = `${((i % 13) / 12) * 100}% ${(Math.floor(i / 13) / (rows - 1)) * 100}%`; return n; };
function roomPanel(n, k) {
  const all = stage.rooms[n], r = all[k - 1], o = $("#room"), next = (d) => all[(k - 1 + d + all.length) % all.length], way = (d) => el("a", { href: `#${n}-${next(d).n}`, rel: d < 0 ? "prev" : "next" }, d < 0 ? [arrow(true), el("span", {}, roomName(next(d)))] : [el("span", {}, roomName(next(d))), arrow(false)]);
  o.replaceChildren(...[el("a", { class: "back", href: `#${n}` }, arrow(true), say(`${n} этаж`, `Floor ${n}`)), el("h2", {}, roomName(r)),
    el("ul", { class: "things", onpointerover: (e) => light(e.target.closest("a")?.dataset.id, true), onfocusin: (e) => light(e.target.closest("a")?.dataset.id, true), onpointerleave: () => light(null) }, inRoom(n, k).map((id) => el("li", {}, el("a", { href: `#${id}`, "data-id": id }, thumb(id), el("b", {}, name(id)), el("span", {}, price(STOCK[id])))))),
    r.go ? el("a", { class: "act quiet step", href: up(r.go.replace(/(#.*)?$/, "/index.html$1")) }, r.id === "living" ? say("Войти в гостиную целиком", "Enter the full living room") : say("Войти в комнату целиком", "Enter the full room")) : null, r.rug ? el("a", { class: "aside", href: up("scale.html#model") }, say(`Ковёр на полу: ${r.rug[1]}`, `Carpet on the floor: ${r.rug[1]}`)) : null, el("div", { class: "near" }, way(-1), way(1))].filter(Boolean));
}
/** The piece under the pointer shines a little and says its name. */
let lit = null;
function light(id, byName) { id ||= null; if (!stage || lit === id) return; lit = id; stage.glow = Object.fromEntries((!id ? [] : id[0] === "R" || (stage.places[id] && !byName) ? [id] : Object.keys(stage.places).filter((k) => plain(k) === id)).flatMap((k) => [[k, 1], [k + "^", 1]])); stage.moved = true; for (const a of $("#room").querySelectorAll("[data-id]")) a.toggleAttribute("data-on", !!id && a.dataset.id === plain(id)); for (const m of hung) if (m.room) m.n.classList.toggle("on", `R${stage.open_}-${m.room}` === id); }

/* ---- everything ---- */
const GROUPS = [["all", "Все", "All"], ["seats", "Диваны и кресла", "Seating"], ["tables", "Столы", "Tables"], ["light", "Свет", "Light"], ["mirrors", "Зеркала и картины", "Mirrors and art"], ["storage", "Спальня и шкафы", "Bedroom and storage"], ["objects", "Вазы и предметы", "Vases and objects"]];
const sift = { g: "all", f: 0, t: "" }; let cards = [], seen = null;
function list() {
  const o = $("#list"), hit = (id) => { const s = STOCK[id]; return (sift.g === "all" || s.g === sift.g) && (!sift.f || s.f === sift.f) && (!sift.t || `${s.ru} ${s.en} ${s.maker} ${id}`.toLowerCase().includes(sift.t)); }, grid = el("ul", { class: "grid" });
  const fill = () => { const ids = ORDER.filter(hit); tour = ids.length ? ids : ORDER; cards = ids.map((id) => ({ id, n: el("a", { class: "card", href: `#${id}`, "data-id": id }, el("span", { class: "turn" }), el("b", {}, name(id)), el("small", {}, [STOCK[id].maker, price(STOCK[id])].filter(Boolean).join(", "))) })); grid.replaceChildren(...cards.map((c) => el("li", {}, c.n))); if (!ids.length) grid.replaceChildren(el("li", { class: "none" }, say("Ничего не нашлось. Попробуйте другое слово.", "Nothing found. Try another word."))); seen?.disconnect(); seen = new IntersectionObserver((es) => { for (const e of es) { const c = cards.find((x) => x.n === e.target); if (!c) continue; c.on = e.isIntersecting; if (c.on && !c.got) { c.got = true; $(".turn", c.n).style.backgroundImage = `url(${HERE}s/${c.id}.webp)`; } } }, { root: o, rootMargin: "300px" }); for (const c of cards) seen.observe(c.n); turnCards(true); };
  const bar = el("div", { class: "sift" }, GROUPS.map(([g, ru, en]) => el("button", { "aria-pressed": sift.g === g, onclick: (e) => { sift.g = g; for (const b of bar.querySelectorAll("[data-g]")) b.setAttribute("aria-pressed", b === e.currentTarget); fill(); }, "data-g": g }, say(ru, en))), [[4, "4 этаж", "Floor 4"], [3, "3 этаж", "Floor 3"]].map(([f, ru, en]) => el("button", { "aria-pressed": sift.f === f, "data-f": f, onclick: () => { sift.f = sift.f === f ? 0 : f; for (const b of bar.querySelectorAll("[data-f]")) b.setAttribute("aria-pressed", +b.dataset.f === sift.f); fill(); } }, say(ru, en))), el("input", { type: "search", placeholder: say("Название или марка", "Name or maker"), "aria-label": say("Поиск", "Search"), value: sift.t, oninput: (e) => { sift.t = e.target.value.trim().toLowerCase(); fill(); } }));
  o.replaceChildren(el("h2", {}, say("Все вещи", "All pieces")), bar, grid); fill();
}
/** Every piece in the list turns with the page: scroll and the whole collection turns under the finger. */
let turned = 0, turnTo = 0, turnRun = 0;
function turnCards(all) { const o = $("#list"), f = Math.round(turned); for (const c of cards) if (c.on || all) { const own = c.over ? Math.round(c.over) : 0, k = (((f + own) % 24) + 24) % 24; if (c.k !== k) { c.k = k; $(".turn", c.n).style.backgroundPosition = `${(k % 6) * 20}% ${Math.floor(k / 6) * (100 / 3)}%`; } } }
function rolling() { turnRun = 0; const o = $("#list"); if (o.hidden) return; turnTo = o.scrollTop / 34; turned += (turnTo - turned) * 0.16; let more = Math.abs(turnTo - turned) > 0.02; for (const c of cards) { if (c.hover) { c.over = (c.over || 0) + 0.22; more = true; } } turnCards(); if (more) turnRun = requestAnimationFrame(rolling); }
const roll = () => { if (!turnRun && !calm) turnRun = requestAnimationFrame(rolling); };
$("#list").addEventListener("scroll", roll, { passive: true });
$("#list").addEventListener("pointerover", (e) => { const n = e.target.closest?.(".card"); if (e.pointerType !== "mouse") return; for (const c of cards) c.hover = c.n === n; roll(); });
$("#list").addEventListener("pointerleave", () => { for (const c of cards) c.hover = false; });

/* ---- addresses: the page is wherever its address says ----
   The words change with the picture, not with a clock: the stage says when a way begins (start) and when the new thing is what one looks at (seen). Until then everything stays as it is.
   Only the latest wish counts; what an earlier one still wanted to say is no longer heard. */
let busy = 0; const evening = () => $("#time").getAttribute("aria-pressed") === "true", dusk = (on) => body.classList.toggle("dusk", on);
async function route() {
  const h = decodeURIComponent(location.hash.slice(1)), my = ++busy, mine = () => my === busy, was = body.dataset.scene, place = h.match(/^([34])(?:-(\d+))?$/); if ($("#photo").open) $("#photo").close();
  for (const a of document.querySelectorAll(".links a")) a.getAttribute("href") === "#" + h ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current");
  const begin = (s) => { press(null); light(null); tip(null); scene(s); $("#list").hidden = s !== "list"; for (const k of ["object", "room"]) $("#" + k).classList.add("off"); body.removeAttribute("data-near"); };
  if (h === "all" || (!stage && !STOCK[h])) { if (place && !cards.length) sift.f = +place[1]; came = "#all"; begin("list"); dusk(false); if (!cards.length) list(); attend($("#list")); return; }
  if (STOCK[h]) {
    if (was === "list") came = "#all"; else if (was === "room" || was === "floor") { came = "#" + stage?.open_ + (was === "room" ? "-" + stage.room_ : ""); tour = !stage?.places[h] ? ORDER : was === "room" ? inRoom(stage.open_, stage.room_) : ORDER.filter((id) => STOCK[id].f === stage.open_); } else if (was !== "object") { came = ""; tour = ORDER; } if (!tour.includes(h)) tour = ORDER;
    const start = () => { if (!mine()) return; begin("object"); dusk(!!stage && (evening() || STOCK[h].g === "light")); }, seen = () => { if (!mine()) return; panel(h); reveal($("#object")); }; if (!stage) { start(); seen(); return; }
    const there = was === "room" ? Object.keys(stage.places).filter((id) => plain(id) === h && stage.places[id].f === stage.open_ && stage.places[id].r === stage.room_) : [], one = there.includes(touched) ? touched : there[0] || h; touched = "";
    try { if (!(await stage.show(one, { quick: was === "list" || was === "wait", start: () => { body.removeAttribute("data-still"); start(); }, seen }))) return; } catch (e) { if (mine()) { console.error(e); body.setAttribute("data-still", ""); start(); dusk(false); seen(); } return; } // its files are lost: then its photograph has to do
    if (mine()) for (const k of [1, -1]) stage.bring(tour[(tour.indexOf(h) + k + tour.length) % tour.length], true).catch(() => {}); return;
  }
  const n = place && stage.rooms[place[1]] ? +place[1] : 0, k = n && stage.rooms[n][place[2] - 1] ? +place[2] : 0, street = h === "1", begin_ = () => { if (!mine()) return; begin(k ? "room" : n ? "floor" : "house"); dusk(evening()); body.removeAttribute("data-still"); body.toggleAttribute("data-street", street); hung = []; $("#marks").replaceChildren(); }, seen = () => { if (!mine()) return; if (k) { roomPanel(n, k); reveal($("#room")); } else marks(); };
  try { await (k ? stage.room(n, k, { start: begin_, seen }) : n ? stage.floor(n, { start: begin_, seen }) : stage.home(street, { start: begin_, seen })); } catch (e) { console.error(e); if (mine()) { press(null); location.hash = "#all"; } return; }
  if (mine()) { cabinTo(); hint(); marks(); if (!k) attend($("#lift")); }
}
addEventListener("hashchange", route);
for (const b of document.querySelectorAll("[data-lang]")) b.addEventListener("click", () => { lang = b.dataset.lang; store.set("dialin-lang", lang); cards = []; words(); marks(); if (body.dataset.scene === "list") list(); if (body.dataset.scene === "object" && STOCK[location.hash.slice(1)]) panel(location.hash.slice(1)); if (body.dataset.scene === "room") roomPanel(stage.open_, stage.room_); if (stage) free(); });
$("#time").addEventListener("click", (e) => { const on = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", on); Object.assign(e.currentTarget.dataset, on ? { ru: "День", en: "Daylight" } : { ru: "Вечер", en: "Evening" }); e.currentTarget.textContent = e.currentTarget.dataset[lang]; dusk(on); if (stage) stage.duskTo = on ? 1 : 0; });
addEventListener("keydown", (e) => { if (e.target.matches?.("input") || $("#photo").open) return; const s = body.dataset.scene; if (e.key === "Escape") { if (s === "object") $("#object .back")?.click(); else if (s === "room") location.hash = stage.open_; else if (s === "floor" || (s === "list" && stage)) location.hash = ""; } if (/object|room/.test(s) && (e.key === "ArrowLeft" || e.key === "ArrowRight")) $(`#${s} [rel=${e.key === "ArrowLeft" ? "prev" : "next"}]`)?.click(); });

/* ---- marks that hang on points of the house ---- */
let hung = [];
const DOORS = [["residence/index.html", "Гостиная", "Living room", [-10.9, -8.3, 12.6]], ["atelier/index.html", "Ателье", "Atelier", [10.9, -8.3, 12.6]], ["robes/index.html", "Халаты", "Robes", [-6.4, -8.4, 3.4]], ["scale.html#model", "Ковры", "Carpets", [6.4, -8.4, 3.4]]];
function marks() {
  const m = $("#marks"), s = body.dataset.scene; hung = []; if (stage && s === "house") hung = DOORS.map(([href, ru, en, at]) => ({ at: [at[0] - 2, at[1], at[2] + 0.62], n: el("a", { class: "mark", href: up(href), onclick: (e) => { e.currentTarget.firstChild.style.viewTransitionName = "arch"; }, "aria-label": say(ru, en) }, el("i"), el("span", {}, say(ru, en))) }));
  if (stage && s === "floor") hung = stage.rooms[stage.open_].map((r) => { const id = `R${stage.open_}-${r.n}`; return { room: r.n, x: r.mid[0], side: r.turn ? 1 : -1, n: el("a", { class: "mark name", href: `#${stage.open_}-${r.n}`, onpointerenter: () => light(id), onpointerdown: () => light(id), onfocus: () => light(id), onpointerleave: () => light(null), onblur: () => light(null) }, el("span", {}, roomName(r))) }; });
  m.replaceChildren(...hung.map((x) => x.n)); for (const x of hung) if (x.room) { const b = x.n.firstChild; x.w = b.offsetWidth; x.h = b.offsetHeight; } hang();
}
/** The doors sit on their arches. The names of the rooms stand outside the outer walls, on the side away from the room, so that no room is covered and no name lies on another. */
function hang() {
  if (!stage) return; const s = body.dataset.scene, r = stage.run, show = s === "house" ? !r : s === "floor" && stage.where === "floor" && (!r || r.t > 0.72), W = innerWidth, dir = [Math.sin(stage.cam.a), Math.cos(stage.cam.a)];
  for (const x of hung) {
    let p = null, front = true; if (show && x.room) { const z = stage.height(stage.open_) + (dir[1] * x.side > 0.15 ? 1.5 : -0.25), c = stage.project([x.x, x.side * 3.9, z]); p = stage.project([x.x, x.side * 7.8, z]); if (p && c) { const u = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(...u) || 1, a = Math.max(0.02, Math.abs(u[0] / l)), b = Math.max(0.02, Math.abs(u[1] / l)), k = Math.min(x.w / 2 / a, x.h / 2 / b) + 5; p = [Math.min(W - x.w / 2 - 4, Math.max(x.w / 2 + 4, p[0] + (u[0] / l) * k)), p[1] + (u[1] / l) * k]; } }
    else if (show) { p = stage.project(x.at); front = Math.cos(stage.cam.a) > 0.25; }
    const on = !!p && front; x.n.style.opacity = on ? 1 : 0; x.n.style.visibility = on ? "" : "hidden"; if (p) x.n.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
  }
}

function tip(hit, x, y) { const t = $("#tip"); if (!hit?.id || !STOCK[plain(hit.id)]) { t.hidden = true; return; } t.hidden = false; t.textContent = name(plain(hit.id)); t.style.transform = `translate(${Math.min(x + 16, innerWidth - 300)}px,${y + 18}px)`; }

/* ---- fingers and mouse ---- */
function hands(view) {
  const on = new Map(); let gap = 0, last = 0, tap = null, wait = 0;
  const over = (x, y) => { const hit = stage.pick(x, y); view.style.cursor = hit ? "pointer" : ""; light(hit?.id || (hit?.room && !(stage.where === "room") ? `R${stage.open_}-${hit.room}` : null)); return hit; };
  view.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || on.size || wait) return; wait = requestAnimationFrame(() => { wait = 0; if (stage && !stage.run) tip(over(e.clientX, e.clientY), e.clientX, e.clientY); }); }); view.addEventListener("pointerleave", () => { light(null); tip(null); });
  view.addEventListener("pointerdown", (e) => { view.setPointerCapture(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]); stage.held = true; stage.district?.touch(); stage.speed = [0, 0]; body.dataset.hold = ""; last = performance.now(); tap = on.size === 1 && !stage.run ? { x: e.clientX, y: e.clientY, t: last } : null; if (tap && e.pointerType !== "mouse") over(e.clientX, e.clientY); if (on.size === 2) { const [a, b] = [...on.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  view.addEventListener("pointermove", (e) => { const p = on.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; on.set(e.pointerId, [e.clientX, e.clientY]); if (on.size === 2) { const [a, b] = [...on.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap && !stage.run) stage.near(gap / g); gap = g; return; } if (stage.district?.active() && stage.district.overview() && !e.shiftKey) {
      stage.district.pan(dx, dy);
      return;
    }
    const k = 0.0062, now = performance.now(), dt = Math.max(8, now - last); last = now; stage.turn(dx * k, dy * k * 0.7); stage.speed = stage.run ? [0, 0] : [(dx * k * 16) / dt, (dy * k * 0.7 * 16) / dt]; if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) > 9) light(null); });
  const up = (e) => { on.delete(e.pointerId); if (tap && e.type === "pointerup" && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 9 && performance.now() - tap.t < 600) { if (stage.district?.active()) stage.district.tap(e.clientX,e.clientY);
    const hit = stage.pick(e.clientX, e.clientY); if (hit?.id) { touched = hit.id; location.hash = plain(hit.id); } else if (hit?.room && !(stage.where === "room" && hit.room === stage.room_)) location.hash = `${stage.open_}-${hit.room}`; else light(null); } else if (e.pointerType !== "mouse") light(null); tap = null; if (!on.size) { stage.held = false; delete body.dataset.hold; if (performance.now() - last > 80) stage.speed = [0, 0]; } gap = 0; }; view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
  function wheel(e) {
    if (stage.run || document.querySelector("dialog[open]")) return;
    e.preventDefault();
    const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    const factor = stage.district?.active() ? (e.ctrlKey ? 0.009 : 0.0019) : 0.0011;
    stage.near(Math.exp(e.deltaY * units * factor));
  }
  view.addEventListener("wheel", wheel, { passive: false });
  $("#marks").addEventListener("wheel", wheel, { passive: false });
  $("#district").addEventListener("wheel", wheel, { passive: false });
}

/* ---- opening ---- */
/** The layout says which part of the window is free for the picture, and the camera obeys: shares of the window. */
function free(s = stage) { const W = innerWidth, H = innerHeight, b = $("#place").getBoundingClientRect(), l = $("#lift").getBoundingClientRect(), t = $(".top").getBoundingClientRect(), sheet = Math.min(412, Math.max(318, H * 0.475)); s.free = { house: [b.left / W, b.top / H, b.right / W, b.bottom / H], top: t.bottom / H, foot: (l.top - 4) / H, sheet: 1 - sheet / H, room: 1 - 236 / H, cards: 1 - (H > 780 ? 206 : 168) / H }; }
async function start() {
  words(); const flat = q.has("flat"), first = decodeURIComponent(location.hash.slice(1)), still_ = q.has("still"); if (first === "all") { scene("list"); list(); $("#list").hidden = false; }
  try {
    if (flat) throw new Error("light version"); const { Stage } = await import("./stage.js"), s = new Stage($("#view"), STOCK, HERE), size = () => { free(s); s.resize(innerWidth, innerHeight, s.level); s.district?.fit(); marks(); }; s.calm = calm; s.level = q.has("q") ? +q.get("q") : /Intel|Mali|Adreno|PowerVR|Apple GPU|Basic|SwiftShader|Iris|UHD/i.test(s.e.chip) ? 0 : 1; s.e.resize(innerWidth, innerHeight, s.level); free(s);
    await s.open((k) => $("#wait").style.setProperty("--done", k)); Object.assign(s, await fetch(`${HERE}r/places.json`).then((r) => r.json())); if (still_) Object.assign(s.cam, s.houseCam()); stage = window.stage = s; const early = () => Promise.all([3, 4].map((n) => s.tray(n))).catch(() => {}); setTimeout(early, first ? 1500 : 300); rules = pen($("#lines"), measured, { calm }); s.after = () => { hang(); rules.draw(); }; { const c = s.e.pageColour(0.022).match(/\d+/g).slice(0, 3).join(" "); root.style.setProperty("--night", c); } addEventListener("resize", size); hands($("#view")); await s.e.gl.compileAsync(s.e.scene, s.e.cam).catch(() => {});
    if (!still_) {
      import("./district.js").then(m => m.district(s, HERE, hint)).then(block => { s.district = block; })
        .catch(err => console.warn("Neighborhood unavailable", err));
    }
    if (!still_) { let before = 0; const loop = (t) => { requestAnimationFrame(loop); if (document.hidden || body.dataset.scene === "list") { s.last = before = 0; return; } const moves = s.run || s.held || Math.abs(s.speed[0]) > 1e-3, d = before ? t - before : 0; before = t; s.frame(t); if (moves && d > 0 && d < 200) s.e.pace(d); }; requestAnimationFrame(loop); }
  } catch (e) { if (!flat) { console.error(e); if (window.again?.(e)) return; } body.classList.add("flat"); }
  await route(); window.ready = true; if (stage) requestAnimationFrame(() => { body.classList.add("open"); });
}
start();
