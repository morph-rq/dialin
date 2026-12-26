// The page's side of the rooms: names, prices and photographs of their pieces, the menu of rooms, the way on, and the door that closes
// over the picture when one goes further than next door. ../residence/ui.js lends its tools.
import { get } from "../residence/engine.js";
import { Suite } from "./suite.js";
import { STATIONS } from "../residence/pieces.js";

const KIND = { armchair: "chair", chair: "chair", pouf: "pouf", sofa: "sofa", chaise: "sofa", table: "table", side: "side", nightstand: "side", console: "desk", desk: "desk", cabinet: "cabinet", wardrobe: "cabinet", bookcase: "cabinet", column: "cabinet", bed: "bed", lamp: "lamp", floorlamp: "lamp", candelabra: "lamp", candle: "object", chandelier: "chandelier", ceiling: "chandelier", sconce: "sconce", picturelight: "sconce", mirror: "wall", art: "picture", niche: "wall", panel: "wall", object: "object", vase: "object", basin: "object" };
const THING = { chair: ["Кресло", "Armchair"], pouf: ["Пуф", "Pouf"], sofa: ["Диван", "Sofa"], bed: ["Кровать", "Bed"] };

export async function begin(ui) {
  const { engine, director, el, say, its, STOCK, PIECES, narrow, calm } = ui, base = new URL("./", import.meta.url).href, body = document.body, $ = (s, r = document) => r.querySelector(s);
  document.head.append(el("link", { rel: "stylesheet", href: base + "rooms.css" }));
  const [list, more] = await Promise.all([get(base + "rooms.json", "json"), import("../building/stock.js").then((m) => m.STOCK)]);
  // every piece of the new rooms gets its line from the stock list; what the list does not say stays unsaid
  for (const r of list) for (const q of r.lines) {
    const s = more[q]; if (!STOCK[q]) { if (!s) continue; STOCK[q] = { ru: s.ru, en: s.en, maker: s.maker, kzt: s.kzt, eur: s.eur, qty: s.qty, size: typeof s.size === "string" ? s.size : null, unit: "cm", cat: s.cat }; }
    const S = STOCK[q]; S.thumb = `${base}i/${q}.webp`; if (s?.photo) S.photoAt = `../building/f/${q}.webp`; if (s && !s.photo && !S.pic) S.nophoto = true;
    if (PIECES[q]) continue; const kind = !s ? (S.rug != null ? "carpet" : "picture") : s.k === "clock" ? (s.s === "wall" ? "wall" : "object") : KIND[s.k] || "object", seen = s?.seen && { ru: s.seen[0], en: s.seen[1] };
    PIECES[q] = { kind, seen, own: true, parts: (s?.spots || []).map((p) => ({ ...p, list: { ru: "", en: "" }, seen: seen || { ru: "", en: "" } })), size: null };
  }
  const suite = new Suite(engine, director, list, { stations: STATIONS, on: heard }), rooms = suite.list; director.stations = suite.here.stations; rooms[0].lines = ui.first.ids.slice();
  /** Where the point of a piece sits: something in the list, or a place worked out from its shape. */
  ui.markOf = (q) => { const P = engine.pieces.get(q), M = PIECES[q]; if (M.mark) return M.mark; const { lo, hi } = P; return (M.mark = P.hang ? [0, lo[1], lo[2] + (hi[2] - lo[2]) * 0.16] : P.stands === "ceiling" ? [0, 0, (lo[2] + hi[2]) / 2] : M.kind === "carpet" ? [hi[0] * 0.62, lo[1] * 0.62, 0.02] : [0, lo[1] * 0.3, hi[2] * (M.kind === "table" || M.kind === "desk" ? 1 : 0.62)]); };

  /* ---- the way on: the neighbours to the left and to the right, always at hand ---- */
  const arrow = (back) => el("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, el("path", { d: back ? "M21 12H4M10 6l-6 6 6 6" : "M3 12h17M14 6l6 6-6 6" }));
  const west = el("button", { class: "onward west", onclick: () => go(suite.next(-1)?.id) }), east = el("button", { class: "onward east", onclick: () => go(suite.next(1)?.id) }); $("#room").append(west, east);
  function onward() { for (const [b, d] of [[west, -1], [east, 1]]) { const r = suite.next(d); b.hidden = !r || (director.at === "living" && d < 0); if (r) { b.replaceChildren(...(d < 0 ? [arrow(true), el("span", {}, its(r))] : [el("span", {}, its(r)), arrow(false)])); b.setAttribute("aria-label", say("Войти: ", "Enter: ") + its(r)); b.classList.toggle("busy", suite.going === r && r.state !== "ready"); b.style.setProperty("--done", r.done || 0); } } }

  /* ---- the door over the picture ---- */
  const cover = el("div", { class: "cover", hidden: true, role: "status" }, el("i"), el("i"), el("p", {}, el("img", { src: "../logo/mark-gold.svg", alt: "" }), el("span"))); body.append(cover); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function shut(on, name = "") { if (on) { $("span", cover).textContent = name; cover.hidden = false; void cover.offsetWidth; cover.classList.add("on"); await wait(calm ? 60 : 560); } else { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); cover.classList.remove("on"); await wait(calm ? 60 : 760); if (!cover.classList.contains("on")) cover.hidden = true; } }

  /** Go into a room, on foot when it lies next door. */
  async function go(id, opts = {}) {
    const r = suite.by.get(id); if (!r) return false; ui.hint(); if (ui.opened()) { ui.back(); await until(() => director.mode === "room", 4000); }
    try { return await suite.visit(id, { ...opts, cover: async (on) => shut(on, its(r)) }); } catch { note(say("Комната не загрузилась. Проверьте связь и попробуйте ещё раз.", "The room did not load. Check the connection and try again.")); return false; }
  }
  const until = (f, most) => new Promise((done) => { const t0 = performance.now(), look = () => (f() || performance.now() - t0 > most ? done() : setTimeout(look, 40)); look(); });
  /** A piece that stands in another room: the door closes over the picture, behind it the room changes, and the piece is there. */
  async function fetchPiece(q, spot, by) {
    const r = rooms.find((x) => x.lines.includes(q)); if (!r) return false; const n = (suite.want = {}); await shut(true, its(r)); try { await suite.load(r.id); } catch { await shut(false); note(say("Комната не загрузилась.", "The room did not load.")); return false; } if (suite.want !== n) return false; ui.reset(); suite.put(r.id); await wait(30); ui.open(q, spot, by); director.t = director.calm ? 0.5 : 0.62; await shut(false); return true;
  }
  function note(t) { const p = el("p", { class: "note", role: "alert" }, t); body.append(p); setTimeout(() => p.remove(), 4200); }

  function heard(s) {
    if ("going" in s) { suite.going = s.going; onward(); } if (s.progress) onward(); if (s.left) { ui.leaving(); }
    if (s.arrived) { const r = s.arrived; suite.going = null; ui.setRoom({ id: r.id, ru: r.ru, en: r.en, ids: r.lines.filter((q) => STOCK[q]) }); onward(); ahead(); }
    if (s.ready) { ui.touch()?.enter(s.ready); onward(); }
  }
  /** While one looks round, the neighbour gets ready. */
  let ahead_ = 0; function ahead() { const n = ++ahead_; setTimeout(async () => { for (const d of [1, -1]) { if (n !== ahead_) return; const r = suite.next(d); if (r && r.state === "far" && !navigator.connection?.saveData) await suite.load(r.id).then(() => r.later).catch(() => {}); } }, 900); }

  /* ---- menu ---- */
  const still = (r) => (r.id === "living" ? ui.interior("living", true) : `${base}${r.id}/still.webp`);
  function menu() {
    const ways = [["../index.html", "Дом", "House"], ["../atelier/index.html", "Ателье", "Atelier"], ["../robes/index.html", "Халаты", "Robes"], ["../scale.html", "Ковры", "Carpets"]]; // on a phone the head has no room for them
    ui.sheet(say("Комнаты", "Rooms"), el("nav", { class: "elsewhere", "aria-label": say("Другие разделы", "Other sections") }, ways.map(([href, ru, en]) => el("a", { href }, say(ru, en)))), el("div", { class: "room-grid" }, rooms.map((r) => el("button", { "aria-current": r.id === director.at ? "page" : null, onclick: () => { ui.close(); go(r.id); } }, el("img", { src: still(r), alt: "" }), el("span", {}, its(r)), el("small", {}, String(r.lines.length).padStart(2, "0"))))),
      el("p", { class: "fine" }, say("Стены, шторы и свет комнат придуманы для показа. Мебель, ковры и картины из списка салона, модели приблизительны.", "The rooms' walls, curtains and lighting are settings made for this presentation. Furniture, carpets and paintings come from the showroom's list; the models are approximate.")));
  }
  const near = (q) => { const r = rooms.find((x) => x.lines.includes(q)), P = engine.pieces.get(q); if (!P) return []; const seen = new Set([PIECES[q].kind]); return r.lines.filter((x) => x !== q && STOCK[x] && engine.pieces.has(x)).map((x) => [engine.pieces.get(x).homeAt.distanceTo(P.homeAt), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).filter((x) => { const k = PIECES[x].kind; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 3); };
  /** What can be dressed in a room: its curtains and everything with a seat. */
  function dress(r) {
    if (!r.info) return null; const out = {}, W = r.info.touch.curtains || []; if (W.length) out["curtains"] = { ru: "Шторы", en: "Curtains", own: { ru: "Шторы комнаты", en: "The room's curtains" }, mats: ["drape"], at: [(r.x0 + r.x1) / 2, 0.4, 1.9], far: 7, windows: W };
    for (const q of r.lines) { const P = engine.pieces.get(q), M = PIECES[q], name = THING[M?.kind]; if (!P || !name) continue; const m = r.cloth?.[q] || clothOf(P); if (!m.length) continue; const S = STOCK[q], short = (s) => s.replace(/\s*[(,].*$/, "").split(" ").slice(0, 3).join(" "); out[q] = { ru: short(S.ru), en: short(S.en), piece: q, mats: m, far: Math.hypot(...P.hi.map((v, i) => v - P.lo[i])) }; }
    return out;
  }
  const clothOf = (P) => { const n = {}; for (const o of P.meshes) { const m = P.stuff?.[o.userData.mat]; if (m && !m.m && !m.x && (m.w || (m.s || 0) >= 0.3)) n[o.userData.mat] = (n[o.userData.mat] || 0) + o.geometry.drawRange.count; } return Object.keys(n); };

  ui.words.push(() => onward()); onward();
  return { suite, rooms, go, menu, fetchPiece, near, dress, holds: (q) => rooms.some((r) => r.id !== director.at && r.lines.includes(q)), room: (id) => suite.by.get(id), ahead,
    /** After the living room stands: the room behind its arch. */
    async start(want) { const r = suite.by.get("black"); if (want && want !== "living") return; await until(() => engine.pictured, 60000); await wait(300); if (r && r.state === "far") { try { r.hidden = true; await suite.load("black"); await r.later; await suite.unveil("black"); onward(); } catch { r.hidden = false; /* the drawn neighbour stays */ } } ahead(); } };
}
