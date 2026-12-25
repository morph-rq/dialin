// The page of the house: words, buttons, addresses. What moves in the picture is stage.js, what things are is stock.js.
import { STOCK } from "./stock.js";
import { KINDS } from "./stage.js";
const $ = (s, o = document) => o.querySelector(s), body = document.body, root = document.documentElement, q = new URLSearchParams(location.search), nb = "\u00a0", calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a private window keeps nothing */ } } };
const el = (tag, o = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (v != null && v !== false) k.startsWith("on") ? n.addEventListener(k.slice(2), v) : n.setAttribute(k, v === true ? "" : v); n.append(...kids.flat().filter((x) => x != null && x !== false)); return n; };
const arrow = (left) => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 22 12" aria-hidden="true"><path d="${left ? "M22 6H1M6 1 1 6l5 5" : "M0 6h21M16 1l5 5-5 5"}"/></svg>`; return t.content.firstChild; };
let lang = q.get("lang") || store.get("dialin-lang", "ru"); const say = (ru, en) => (lang === "en" ? en : ru), name = (id) => STOCK[id][lang] || STOCK[id].ru;
const group = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, nb), price = (s) => (s.kzt ? `${group(s.kzt)}${nb}₸` : say("Цена по запросу", "Price on request"));
const ORDER = Object.keys(STOCK).filter((id) => STOCK[id]), picked = new Set(store.get("dialin-pick", [])), count = () => { $("[data-count]").textContent = picked.size || ""; };
const wa = (id) => "https://wa.me/77770998477?text=" + encodeURIComponent(say("Здравствуйте! Интересует вещь с сайта:\n", "Hello! I am interested in this piece:\n") + `${name(id)}, ${STOCK[id].maker || ""} (${id})`);
const plain = (id) => id.split("~")[0]; let touched = ""; // a second piece of the same kind is "F4-033~2"
let stage = null, came = "", tour = ORDER; const HERE = new URL(".", import.meta.url).href, up = (f) => new URL(`../${f}`, HERE).href; // the page may lie elsewhere, its files lie here

/* ---- words that depend on the language ---- */
const FLOORS = [["4", "Четвёртый этаж", "Fourth floor", 4], ["3", "Третий этаж", "Third floor", 3], ["1", "Ковры, ткани, халаты", "Carpets, fabrics, robes", 1]];
function words() {
  root.lang = lang; for (const n of document.querySelectorAll("[data-ru]")) n.textContent = n.dataset[lang]; for (const b of document.querySelectorAll("[data-lang]")) b.setAttribute("aria-pressed", b.dataset.lang === lang);
  document.title = say("Дом Dialin", "The Dialin house"); count(); const makers = (f) => { const m = {}; for (const s of Object.values(STOCK)) if (s.f === f && s.maker) m[s.maker] = (m[s.maker] || 0) + 1; return Object.keys(m).sort((a, b) => m[b] - m[a]).slice(0, 4).join(", "); };
  const cabin = document.createElement("template"); cabin.innerHTML = '<svg class="cabin" viewBox="0 0 25 40" aria-hidden="true"><path d="M1 39V13a11.500 11.500 0 0 1 23 0v26z"/></svg>';
  $("#lift").replaceChildren(cabin.content.firstChild, ...FLOORS.map(([n, ru, en, f]) => el("a", { href: `#${n}`, "data-floor": n }, el("b", {}, n), el("span", {}, say(ru, en)), el("small", {}, f === 1 ? say("Двери в другие залы", "Doors to the other rooms") : `${makers(f)}. ${say("Вещей", "Pieces")}: ${ORDER.filter((id) => STOCK[id].f === f).length}`))));
  for (const a of $("#lift").querySelectorAll("a")) { a.addEventListener("pointerenter", () => { cabinTo(a); if (stage?.where === "house") stage.glowTo = a.dataset.floor; }); a.addEventListener("pointerleave", () => { cabinTo(); if (stage) stage.glowTo = null; }); }
  cabinTo(); hint();
}
function cabinTo(a) { const lift = $("#lift"), at = a || $(`[data-floor="${stage?.open_ || (stage?.where === "house" || !stage ? 1 : 1)}"]`, lift); if (!at) return; lift.style.setProperty("--at", at.offsetTop + at.offsetHeight / 2 - 24); $(".cabin", lift).classList.toggle("in", !!(stage?.open_ && at.dataset.floor === String(stage.open_))); const now = stage?.open_ || (stage?.where === "house" && stage.street ? 1 : 0); for (const x of lift.querySelectorAll("a")) x.setAttribute("aria-current", !a && x.dataset.floor === String(now)); }
function hint() { const s = body.dataset.scene; $("#hint").textContent = s === "floor" ? say("План этажа условный. Войдите в комнату или поверните этаж.", "The floor plan is schematic. Step into a room or turn the floor.") : s === "room" ? say("Нажмите на вещь, чтобы рассмотреть её.", "Choose a piece to look at it closely.") : stage?.street ? say("Выберите дверь.", "Choose a door.") : say("Дом смоделирован по фотографиям. Потяните, чтобы повернуть.", "The house is modelled from photographs. Drag to turn it."); }
const scene = (s) => { body.dataset.scene = s; hint(); requestAnimationFrame(() => cabinTo()); };

/* ---- one piece ---- */
function panel(id) {
  const s = STOCK[id], o = $("#object"), i = tour.indexOf(id), at = (k) => tour[(i + k + tour.length) % tour.length], light = s.g === "light"; o.hidden = false; o.classList.remove("off"); o.scrollTop = 0;
  const hold = () => (picked.has(id) ? say("В подборке", "In your selection") : say("Отложить на 48 часов", "Hold for 48 hours")), views = el("div", { class: "views" });
  const press = (b) => { for (const x of views.querySelectorAll("[data-spot]")) x.setAttribute("aria-pressed", x === b); };
  if (s.spots?.length) views.append(el("button", { "data-spot": "", "aria-pressed": "true", onclick: (e) => { press(e.currentTarget); stage?.detail(null); } }, say("Целиком", "Whole")), ...s.spots.map((x) => el("button", { "data-spot": "", "aria-pressed": "false", onclick: (e) => { press(e.currentTarget); stage?.detail(x); } }, x[lang] || x.ru)));
  if (light && stage) views.append(el("button", { "aria-pressed": "true", onclick: (e) => { const b = e.currentTarget, on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); b.textContent = on ? say("Выключить", "Switch off") : say("Включить", "Switch on"); body.classList.toggle("dusk", on); stage.lamp(on); } }, say("Выключить", "Switch off")));
  if (s.photo) views.append(el("button", { onclick: () => photo(id) }, s.cat ? say("Фото из каталога", "Catalogue photo") : say("Фото из салона", "Showroom photo")));
  o.replaceChildren(
    el("a", { class: "back", href: came || (s.f ? `#${s.f}` : "#") }, arrow(true), came === "#all" ? say("Все вещи", "All pieces") : say(`${s.f} этаж`, `Floor ${s.f}`)),
    el("p", { class: "who" }, s.maker || say("Изготовитель не указан", "Maker not stated")), el("h2", {}, name(id)), el("hr"),
    el("p", { class: "price" }, el("b", {}, price(s)), s.eur ? el("span", {}, `${group(s.eur)}${nb}€`) : null),
    el("p", { class: "fact" }, [s.size ? `${s.size}${nb}${say("см", "cm")}` : say("Размер уточним в салоне", "The showroom will confirm the size"), s.qty > 1 ? say(`${s.qty}${nb}шт. в наличии`, `${s.qty} in stock`) : null].filter(Boolean).join(", ")),
    el("p", { class: "fact" }, say("Модель приблизительная, сделана по фотографии.", "An approximate model, shaped from the photograph.")),
    el("div", { class: "acts" }, el("button", { class: "act", onclick: (e) => { picked.has(id) ? picked.delete(id) : picked.add(id); store.set("dialin-pick", [...picked]); count(); e.currentTarget.textContent = hold(); } }, hold()), el("a", { class: "act quiet", href: wa(id), target: "_blank", rel: "noopener" }, say("Спросить в WhatsApp", "Ask on WhatsApp"))),
    views, el("div", { class: "near" }, el("a", { href: `#${at(-1)}`, rel: "prev" }, arrow(true), el("span", {}, name(at(-1)))), el("a", { href: `#${at(1)}`, rel: "next" }, el("span", {}, name(at(1))), arrow(false))));
}
function photo(id) { const s = STOCK[id], d = $("#photo"); d.replaceChildren(el("img", { src: `${HERE}f/${id}.webp`, width: s.photo[0], height: s.photo[1], alt: s.seen?.[lang === "en" ? 1 : 0] || name(id) }), el("p", {}, s.seen?.[lang === "en" ? 1 : 0] || name(id)), el("button", { "aria-label": say("Закрыть", "Close"), onclick: () => d.close() }, "×")); d.showModal(); }

/* ---- a room: its name, what stands in it, the rooms next door ---- */
const inRoom = (n, k) => Object.entries(stage.places).filter(([id, p]) => p.f === n && p.r === k && STOCK[plain(id)]).map(([id]) => plain(id)).filter((id, i, all) => all.indexOf(id) === i), roomName = (r) => r[lang] || r.ru;
const thumb = (id) => { const i = ORDER.indexOf(id), rows = Math.ceil(ORDER.length / 13), n = el("i", { "aria-hidden": "true" }); n.style.backgroundPosition = `${((i % 13) / 12) * 100}% ${(Math.floor(i / 13) / (rows - 1)) * 100}%`; return n; };
function roomPanel(n, k) {
  const all = stage.rooms[n], r = all[k - 1], o = $("#room"), next = (d) => all[(k - 1 + d + all.length) % all.length], way = (d) => el("a", { href: `#${n}-${next(d).n}`, rel: d < 0 ? "prev" : "next" }, d < 0 ? [arrow(true), el("span", {}, roomName(next(d)))] : [el("span", {}, roomName(next(d))), arrow(false)]);
  o.hidden = false; o.replaceChildren(...[el("a", { class: "back", href: `#${n}` }, arrow(true), say(`${n} этаж`, `Floor ${n}`)), el("h2", {}, roomName(r)),
    el("ul", { class: "things", onpointerover: (e) => light(e.target.closest("a")?.dataset.id), onpointerleave: () => light(null) }, inRoom(n, k).map((id) => el("li", {}, el("a", { href: `#${id}`, "data-id": id }, thumb(id), el("b", {}, name(id)), el("span", {}, price(STOCK[id])))))),
    r.go ? el("a", { class: "act quiet step", href: up(`${r.go}/index.html`) }, say("Войти в гостиную целиком", "Enter the full living room")) : null, r.rug ? el("a", { class: "aside", href: up("scale.html#model") }, say(`Ковёр на полу: ${r.rug[1]}`, `Carpet on the floor: ${r.rug[1]}`)) : null, el("div", { class: "near" }, way(-1), way(1))].filter(Boolean));
}
/** The piece under the pointer shines a little and says its name. */
let lit = null;
function light(id) { if (!stage || lit === id) return; lit = id; stage.glow = id ? { [id]: 1 } : {}; stage.moved = true; for (const a of $("#room").querySelectorAll("[data-id]")) a.toggleAttribute("data-on", a.dataset.id === id?.split("~")[0]); }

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

/* ---- addresses: the page is wherever its address says ---- */
let busy = 0;
async function route() {
  const h = decodeURIComponent(location.hash.slice(1)), my = ++busy, was = body.dataset.scene; $("#photo").open && $("#photo").close();
  for (const a of document.querySelectorAll(".links a")) a.toggleAttribute("aria-current", a.getAttribute("href") === "#" + h);
  if (h === "all") { came = "#all"; $("#object").hidden = true; body.classList.remove("dusk"); scene("list"); $("#list").hidden = false; if (!cards.length) list(); return; }
  $("#list").hidden = true; light(null); tip(null); const evening = $("#time").getAttribute("aria-pressed") === "true", place = h.match(/^([34])(?:-(\d+))?$/);
  if (STOCK[h]) {
    if (was === "room" || was === "floor") { came = "#" + stage?.open_ + (was === "room" ? "-" + stage.room_ : ""); tour = !stage?.places[h] ? ORDER : was === "room" ? inRoom(stage.open_, stage.room_) : ORDER.filter((id) => STOCK[id].f === stage.open_); } else if (was !== "list" && was !== "object") { came = ""; tour = ORDER; }
    if (!tour.includes(h)) tour = ORDER; $("#room").hidden = true; scene("object"); const quick = was === "list"; if (!stage) return panel(h); const old = $("#object"); old.classList.add("off");
    const seen = () => { if (my !== busy) return; panel(h); requestAnimationFrame(() => $("#object").classList.remove("off")); body.classList.toggle("dusk", STOCK[h].g === "light"); }; const there = was === "room" ? Object.keys(stage.places).filter((id) => plain(id) === h && stage.places[id].f === stage.open_ && stage.places[id].r === stage.room_) : [], one = there.includes(touched) ? touched : there[0] || h; touched = ""; try { await stage.show(one, { quick, seen, way: q.get("way") || undefined }); } catch (e) { console.error(e); seen(); return; }
    if (my === busy) for (const k of [1, -1]) stage.bring(tour[(tour.indexOf(h) + k + tour.length) % tour.length]).catch(() => {}); return;
  }
  $("#object").hidden = true; body.classList.toggle("dusk", evening);
  if (place && stage?.rooms[place[1]]) { const n = +place[1], k = +place[2]; if (k && stage.rooms[n][k - 1]) { scene("room"); marks(); roomPanel(n, k); $("#room").classList.add("off"); setTimeout(() => $("#room").classList.remove("off"), 700); await stage.room(n, k); } else { $("#room").hidden = true; scene("floor"); await stage.floor(n); } if (my === busy) { cabinTo(); marks(); } return; }
  $("#room").hidden = true; body.toggleAttribute("data-street", h === "1" && !!stage); const going = stage?.home(h === "1"); scene("house"); marks(); await going; hint(); if (my === busy) { cabinTo(); marks(); }
}
addEventListener("hashchange", route);
for (const b of document.querySelectorAll("[data-lang]")) b.addEventListener("click", () => { lang = b.dataset.lang; store.set("dialin-lang", lang); cards = []; words(); marks(); if (body.dataset.scene === "list") list(); if (body.dataset.scene === "object") panel(location.hash.slice(1)); if (body.dataset.scene === "room") roomPanel(stage.open_, stage.room_); });
$("#time").addEventListener("click", (e) => { const on = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", on); Object.assign(e.currentTarget.dataset, on ? { ru: "День", en: "Daylight" } : { ru: "Вечер", en: "Evening" }); e.currentTarget.textContent = e.currentTarget.dataset[lang]; body.classList.toggle("dusk", on); if (stage) stage.duskTo = on ? 1 : 0; });
addEventListener("keydown", (e) => { if (e.target.matches?.("input") || $("#photo").open) return; const s = body.dataset.scene; if (e.key === "Escape") { if (s === "object") $("#object .back").click(); else if (s === "room") location.hash = stage.open_; else if (s === "floor" || s === "list") location.hash = ""; } if (/object|room/.test(s) && (e.key === "ArrowLeft" || e.key === "ArrowRight")) $(`#${s} [rel=${e.key === "ArrowLeft" ? "prev" : "next"}]`).click(); });

/* ---- marks that hang on points of the house ---- */
let hung = [];
const DOORS = [["residence/index.html", "Гостиная", "Living room", [-10.9, -8.3, 12.6]], ["atelier/index.html", "Ателье", "Atelier", [10.9, -8.3, 12.6]], ["robes/index.html", "Халаты", "Robes", [-6.4, -8.4, 3.4]], ["scale.html#model", "Ковры", "Carpets", [6.4, -8.4, 3.4]]];
function marks() {
  const m = $("#marks"), s = body.dataset.scene; hung = []; if (stage && s === "house") hung = DOORS.map(([href, ru, en, at]) => ({ at: [at[0] - 2, at[1], at[2] + 0.62], n: el("a", { class: "mark", href: up(href), onclick: (e) => { e.currentTarget.firstChild.style.viewTransitionName = "arch"; }, "aria-label": say(ru, en) }, el("i"), el("span", {}, say(ru, en))) }));
  if (stage && s === "floor") hung = stage.rooms[stage.open_].map((r) => ({ at: [r.mid[0], r.turn ? 7.9 : -7.9, stage.height(stage.open_) - 0.1], back: r.turn ? 1 : -1, n: el("a", { class: "mark name", href: `#${stage.open_}-${r.n}` }, el("span", {}, roomName(r))) }));
  m.replaceChildren(...hung.map((x) => x.n)); hang();
}
function hang() { if (!stage) return; const show = !stage.run && /house|floor/.test(body.dataset.scene); for (const x of hung) { const p = show && stage.project(x.at), front = stage.where === "house" ? Math.cos(stage.cam.a) > 0.25 : stage.tall || !x.back || Math.cos(stage.cam.a) * x.back < 0.1; x.n.style.opacity = p && front ? 1 : 0; x.n.style.pointerEvents = p && front ? "" : "none"; if (p) { if (x.back) { const w = (x.wide ??= x.n.firstElementChild.offsetWidth / 2 + 4); p[0] = Math.min(innerWidth - w, Math.max(w, p[0])); } x.n.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; } } }

function tip(hit, x, y) { const t = $("#tip"); if (!hit?.id || !STOCK[plain(hit.id)]) { t.hidden = true; return; } t.hidden = false; t.textContent = name(plain(hit.id)); t.style.transform = `translate(${Math.min(x + 16, innerWidth - 300)}px,${y + 18}px)`; }

/* ---- fingers and mouse ---- */
function hands(view) {
  const on = new Map(); let gap = 0, last = 0, tap = null, wait = 0;
  const over = (x, y) => { const hit = stage.pick(x, y); view.style.cursor = hit ? "pointer" : ""; light(hit?.id || null); tip(hit, x, y); for (const m of hung) if (m.back) m.n.classList.toggle("on", !!hit?.room && m.n.getAttribute("href") === `#${stage.open_}-${hit.room}`); };
  view.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse" || on.size || wait) return; wait = requestAnimationFrame(() => { wait = 0; if (stage && !stage.run) over(e.clientX, e.clientY); }); }); view.addEventListener("pointerleave", () => { light(null); tip(null); });
  view.addEventListener("pointerdown", (e) => { view.setPointerCapture(e.pointerId); on.set(e.pointerId, [e.clientX, e.clientY]); stage.held = true; stage.drift = 0; stage.speed = [0, 0]; body.dataset.hold = ""; last = performance.now(); tap = on.size === 1 ? { x: e.clientX, y: e.clientY, t: last } : null; if (on.size === 2) { const [a, b] = [...on.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  view.addEventListener("pointermove", (e) => { const p = on.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; on.set(e.pointerId, [e.clientX, e.clientY]); if (stage.run) return; if (on.size === 2) { const [a, b] = [...on.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) stage.near(gap / g); gap = g; return; } const k = 0.0062, now = performance.now(), dt = Math.max(8, now - last); last = now; stage.turn(dx * k, dy * k * 0.7); stage.speed = [(dx * k * 16) / dt, (dy * k * 0.7 * 16) / dt]; });
  const up = (e) => { on.delete(e.pointerId); if (tap && e.type === "pointerup" && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 9 && performance.now() - tap.t < 600) { const hit = stage.pick(e.clientX, e.clientY); if (hit?.id) { touched = hit.id; location.hash = plain(hit.id); } else if (hit?.room && !(stage.where === "room" && hit.room === stage.room_)) location.hash = `${stage.open_}-${hit.room}`; } tap = null; if (!on.size) { stage.held = false; delete body.dataset.hold; if (performance.now() - last > 80) stage.speed = [0, 0]; } gap = 0; }; view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
  view.addEventListener("wheel", (e) => { e.preventDefault(); if (!stage.run) stage.near(Math.exp(e.deltaY * 0.0011)); }, { passive: false });
}

/* ---- opening ---- */
async function start() {
  words(); const flat = q.has("flat"); if (location.hash === "#all") { scene("list"); list(); $("#list").hidden = false; }
  try {
    if (flat) throw new Error("light version"); const { Stage } = await import("./stage.js"), s = new Stage($("#view"), STOCK, HERE), size = () => s.resize(innerWidth, innerHeight, s.level); s.level = q.has("q") ? +q.get("q") : /Intel|Mali|Adreno|PowerVR|Apple GPU|Basic|SwiftShader|Iris|UHD/i.test(s.e.chip) ? 0 : 1; s.e.resize(innerWidth, innerHeight, s.level);
    await s.open((k) => $("#wait").style.setProperty("--done", k)); Object.assign(s, await fetch(`${HERE}r/places.json`).then((r) => r.json())); stage = window.stage = s; const early = () => Promise.all([3, 4].map((n) => s.tray(n))).catch(() => {}); setTimeout(early, location.hash ? 1500 : 300); s.after = hang; { const c = s.e.pageColour(0.022).match(/\d+/g).slice(0, 3).join(" "); root.style.setProperty("--night", c); } addEventListener("resize", size); hands($("#view")); await s.e.gl.compileAsync(s.e.scene, s.e.cam).catch(() => {});
    s.drift = calm || q.has("still") ? 0 : 0.05; if (!q.has("still")) { let slow = 0, n = 0; const loop = (t) => { requestAnimationFrame(loop); if (document.hidden || body.dataset.scene === "list") { s.last = 0; return; } const a = performance.now(); s.frame(t); if (s.run || s.held || s.drift) { const d = t - (loop.t || t); if (d > 0 && d < 200) { slow += d; if (++n === 24) { const ms = slow / n; slow = n = 0; if (ms > 27 && s.e.scale !== 0.5) { s.e.scale = Math.max(0.5, (s.e.scale || 1) - 0.14); size(); } } } } loop.t = t; }; requestAnimationFrame(loop); }
  } catch (e) { console.error(e); if (window.again?.(e)) return; body.classList.add("flat"); if (!location.hash || /^#[134]$/.test(location.hash)) location.hash = "#all"; }
  await route(); window.ready = true; if (stage) requestAnimationFrame(() => body.classList.add("open"));
}
start();
