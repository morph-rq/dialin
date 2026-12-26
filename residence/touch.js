// What can be touched in a room besides its pieces: the lamps, the cloth, the doors. ui.js lends it its tools and asks it first.
import { T } from "./engine.js";
import { Cloth } from "./cloth.js";
import { DRESS } from "./pieces.js";
const V3 = T.Vector3, nb = "\u00a0", { min, max, abs, round, ceil, floor } = Math;
const NONE = { x: 0, y: 0, z: -1 }, icon = (d) => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`; return t.content; };
const BULB = '<path d="M9 17.5h6M10 20.5h4M12 3.5a6 6 0 0 0-3.6 10.8c.7.6 1 1.3 1 2.2h5.2c0-.9.3-1.6 1-2.2A6 6 0 0 0 12 3.5Z"/>', CLOTH = '<path d="M4 4.5h16M6 4.5c0 6-.4 10-2 15h5c1-5 1-9 1-15M14 4.5c0 6 0 10 1 15h5c-1.600-5-2-9-2-15"/>';

export function begin(page) {
  const { engine, director, el, say, narrow, calm, store, picked, toggle, hint } = page, body = document.body, room = document.querySelector("#room"), $ = (s, r = document) => r.querySelector(s);
  document.head.append(el("link", { rel: "stylesheet", href: new URL("touch.css", import.meta.url).href }));
  const layer = el("div", { class: "touches" }); room.append(layer); const things = [];

  /* ---- lamps ---- */
  const press = (l) => { const on = l.press(); hint(); director.need = true; paint(); return on; };
  function paint() { for (const t of things) if (t.lamp) { const on = t.lamp.next ?? t.lamp.on; t.e.setAttribute("aria-pressed", String(on)); t.e.setAttribute("aria-label", on ? say("Выключить свет", "Switch the light off") : say("Включить свет", "Switch the light on")); $("span", t.e).textContent = on ? say("Выключить", "Switch off") : say("Включить свет", "Switch on"); } }
  const high = { chandelier: 0, ceiling: 0 }, lamps = (list, room) => { for (const l of list) { const e = el("button", { class: "touch light", onclick: () => press(l) }, icon(BULB), el("span")); layer.append(e); things.push({ e, room, lamp: l, at: new V3(...l.at).add(new V3(0, 0, high[l.kind] ?? 0.2)) }); } };
  lamps(engine.lamps.filter((l) => !l.room), "living");

  /* ---- cloth ---- */
  const cloth = (engine.cloth = new Cloth(engine)), sets = { living: DRESS }, windows = { living: [] }; let D = DRESS, slots = Object.keys(DRESS), stuff = null, slot = "curtains", now = null, hue = "", shut = true, moving = 0, ask = 0, asked = 0;
  for (const [k, d] of Object.entries(DRESS)) cloth.add(k, engine.all().filter((o) => (d.piece ? o.userData.id === d.piece : !o.userData.id) && d.mats.includes(o.userData.mat)), { at: d.piece ? engine.pieces.get(d.piece).pos.clone().add(new V3(0, 0, 0.5)) : new V3(...d.at), far: d.far, flip: d.flip });
  const hang = (list, room) => { for (const w of list) { const e = el("button", { class: "touch cloth-mark", onclick: () => unroll(slots[0], new V3(...w.at)) }, icon(CLOTH), el("span")); layer.append(e); things.push({ e, room, cloth: true, at: new V3(...w.at) }); } windows[room] = list; };
  hang(DRESS.curtains.windows, "living");
  /** A new room is there, or the visitor has entered one: its lamps, curtains and seats. */
  function enter(r) {
    const house = window.house_; if (house && !doors.length) for (const g of house.suite.gates) for (const [here, there, x, s] of [[g.a, g.b, g.a.x1, 1], [g.b, g.a, g.b.x0, -1]]) door({ room: here.id, at: [x, 1.75, 1.18], lo: [Math.min(x - 0.1 * s, x + 0.4 * s), 0.83, 0], hi: [Math.max(x - 0.1 * s, x + 0.4 * s), 2.67, 3.27], s, ru: there.ru, en: there.en, go: () => house.go(there.id) });
    if (r && !sets[r.id] && house) { const set = house.dress(r) || {}, key = (k) => (k === "curtains" ? k + ":" + r.id : k); sets[r.id] = Object.fromEntries(Object.entries(set).map(([k, d]) => [key(k), d])); lamps(r.lamps, r.id); hang(set.curtains?.windows || [], r.id);
      for (const [k, d] of Object.entries(sets[r.id])) cloth.add(k, engine.all().filter((o) => o.userData.room === r.id && (d.piece ? o.userData.id === d.piece || engine.pieces.get(o.userData.id)?.twin === d.piece : !o.userData.id) && d.mats.includes(o.userData.mat)), { at: d.piece ? engine.pieces.get(d.piece).pos.clone().add(new V3(0, 0, 0.5)) : new V3(...d.at), far: d.far, flip: d.flip }); words(); }
    if (sets[director.at] && D !== sets[director.at]) { roll(); D = sets[director.at]; slots = Object.keys(D); slot = slots[0]; now = null; }
  }
  const box = el("section", { class: "stuffs", id: "stuffs", hidden: true }); room.append(box);
  const price = (f) => (f.e ? page.group(round((f.e * stuff.RATE) / 1000) * 1000) + nb + "₸" : say("Цена по запросу", "Price on request")), i18 = (x) => x[page.lang() === "en" ? 1 : 0], code = (f) => "cloth:" + f.a;
  const sprite = (f) => { const n = stuff.FABRICS.length, i = f.i, C = stuff.COLS, R = ceil(n / C); return `background-color:lab(${f.c.join(" ")});background-position:${((i % C) / (C - 1)) * 100}% ${(floor(i / C) / (R - 1)) * 100}%;background-size:${C * 100}% ${R * 100}%`; };
  const title = (f) => f.f || i18(stuff.KINDS[f.k].one), shade = (f) => i18(stuff.HUES[f.hl || f.h].of[stuff.KINDS[f.k].sex]);
  /** Open the fabrics for one thing; from: where the hand was, there the new cloth begins. */
  async function unroll(what, from) {
    slot = what; hint(); cloth.ready().catch(() => {}); box.hidden = false; void box.offsetWidth; body.dataset.stuffs = ""; shut = false; moving = 1; director.need = true; if (from) face(from);
    if (!stuff) { box.replaceChildren(el("p", { class: "stuffs-wait" }, say("Ткани из салона раскладываются…", "Laying out the showroom's fabrics…"))); try { const [a, b] = await Promise.all([import("../atelier/fabrics.js"), import("../atelier/words.js")]); a.FABRICS.forEach((f, i) => { f.i = i; }); stuff = { ...a, KINDS: b.KINDS, HUES: b.HUES, PLACES: b.PLACES }; } catch { box.replaceChildren(el("p", { class: "stuffs-wait" }, say("Ткани не загрузились. Проверьте связь и попробуйте ещё раз.", "The fabrics did not load. Check the connection and try again.")), closer()); return; } }
    if (!shut) lay(); $(".stuffs .x", room)?.focus({ preventScroll: true });
  }
  function roll() { if (shut) return; shut = true; moving = 1; delete body.dataset.stuffs; director.need = true; setTimeout(() => { if (shut) box.hidden = true; }, 520); }
  /** Turn the head towards what is being dressed. */
  function face(p) { if (director.mode !== "room") return; const c = director.last?.cam; if (!c) return; const want = Math.atan2(p.y - c.p.y, p.x - c.p.x), is = Math.atan2(c.l.y - c.p.y, c.l.x - c.p.x); let d = want - is; d -= 2 * Math.PI * round(d / (2 * Math.PI)); director.yaw.goal += d * 0.72; director.tilt.goal = 0; }
  const closer = () => el("button", { class: "x", "aria-label": say("Закрыть ткани", "Close the fabrics"), onclick: roll });
  /** All colours at once: patterned ones first, and every colour in turn, so that the tray looks like the showroom's shelf and not like one long row of white. */
  const mixed = () => { if (stuff.mixed) return stuff.mixed; const by = new Map(); for (const f of stuff.FABRICS) if (f.y !== 2) { const k = f.hl || f.h; (by.get(k) || by.set(k, []).get(k)).push(f); } const rows = [...by.values()].map((r) => [...r.filter((f) => f.y), ...r.filter((f) => !f.y)]).sort((a, b) => b.length - a.length), out = []; for (let i = 0; rows.some((r) => i < r.length); i++) for (const r of rows) if (r[i]) out.push(r[i]); return (stuff.mixed = out); };
  const list = () => (hue ? stuff.FABRICS.filter((f) => f.y !== 2 && (f.h === hue || f.hl === hue)) : mixed()), keys = () => (slot === "all" ? slots : [slot]);
  function lay() {
    const worn = slot === "all" ? now : cloth.slots.get(slot).next ?? cloth.slots.get(slot).worn; now = worn || null; const kin = now?.f ? stuff.FABRICS.filter((f) => f.f === now.f && f.y !== 2) : [];
    const chip = (k, t) => el("button", { "data-slot": k, "aria-pressed": String(slot === k), onclick: () => { slot = k; lay(); if (k !== "all") face(cloth.slots.get(k).at); } }, t), tile = (f, small) => el("button", { class: small ? "swatch small" : "swatch", "data-f": f.id, "aria-pressed": String(now === f), title: `${title(f)}, ${shade(f)}, ${price(f)}`, "aria-label": `${title(f)}, ${shade(f)}, ${price(f)}`, style: sprite(f), onclick: () => wear(f) });
    const strip = $(".strip", box), left = strip?.scrollLeft || 0, same = strip?.dataset.hue === hue;
    box.replaceChildren(
      el("div", { class: "stuffs-head" }, el("div", { class: "chips", role: "group", "aria-label": say("Что одеваем", "What to dress") }, ...slots.map((k) => chip(k, say(D[k].ru, D[k].en))), chip("all", say("Всё сразу", "Everything"))),
        el("div", { class: "hues", role: "group", "aria-label": say("Цвет", "Colour") }, el("button", { class: "any", "aria-pressed": String(!hue), onclick: () => { hue = ""; lay(); } }, say("Все цвета", "All colours")), ...Object.entries(stuff.HUES).map(([k, h]) => el("button", { class: "hue", style: `--hue:${h.hex}`, "aria-pressed": String(hue === k), "aria-label": i18(h.name), title: i18(h.name), onclick: () => { hue = hue === k ? "" : k; lay(); } }))), closer()),
      el("div", { class: "stuffs-body" }, el("div", { class: "worn" }, now ? [el("p", { class: "name" }, el("b", {}, title(now)), " ", el("span", {}, `${i18(stuff.KINDS[now.k].one).toLowerCase()}, ${shade(now)}`)), el("p", { class: "cost" }, el("b", {}, price(now)), now.e ? el("span", {}, page.eur(now.e)) : null),
          kin.length > 1 ? el("div", { class: "kin", role: "group", "aria-label": say("Другие оттенки этой коллекции", "Other shades of this collection") }, ...[now, ...kin.filter((f) => f !== now)].slice(0, narrow() ? 6 : 8).map((f) => tile(f, true))) : null,
          el("div", { class: "acts" }, el("button", { class: "act", "aria-pressed": String(picked.has(code(now))), onclick: () => { toggle(code(now)); lay(); } }, picked.has(code(now)) ? say("Отложено", "On hold") : say("Отложить", "Hold")), el("button", { class: "text", onclick: () => wear(null) }, say("Как было", "As it was")), el("a", { class: "text", href: "../atelier/index.html" }, say("В ателье", "In the Atelier")))]
        : [el("p", { class: "name" }, el("b", {}, say(D[slot]?.own?.ru || "Своя ткань", D[slot]?.own?.en || "Its own cloth"))), el("p", { class: "dim" }, say("Выберите образец, и ткань ляжет в комнате.", "Choose a sample and the cloth goes up in the room."))]),
        el("div", { class: "strip", "data-hue": hue, role: "group", "aria-label": say("Образцы тканей", "Fabric samples") }, ...list().map((f) => tile(f)))),
      el("p", { class: "stuffs-fine" }, now ? i18(stuff.PLACES.all.note)(now) : say("Ткани Frette из списка салона. Это примерка: Frette продаётся готовыми изделиями, пошив штор и перетяжка мебели здесь не предлагаются.", "Frette fabrics from the showroom's list. This is a fitting: Frette is sold as finished pieces; making curtains and reupholstering are not offered here.")));
    if (same) $(".strip", box).scrollLeft = left;
  }
  async function wear(f) {
    const n = ++ask, was = now; now = f; asked = performance.now(); for (const b of box.querySelectorAll(".swatch")) b.setAttribute("aria-pressed", String(b.dataset.f === f?.id)); body.toggleAttribute("data-weaving", true);
    const nearest = /^curtains/.test(slot) || slot === "all" ? things.filter((t) => t.cloth && t.e.classList.contains("in")).map((t) => t.at)[0] : null;
    try { await cloth.wear(keys(), f, f?.i, stuff.PACK.f, nearest || (slot === "all" ? new V3((director.walls.lo[0] + director.walls.hi[0]) / 2, 3.5, 1) : null), calm); director.need = true; if (n === ask) lay(); } catch { if (n === ask) { now = was; lay(); $(".worn", box)?.append(el("p", { class: "dim", role: "alert" }, say("Этот образец не загрузился. Попробуйте ещё раз.", "This sample did not load. Please try again."))); } } finally { if (n === ask) body.toggleAttribute("data-weaving", false); }
  }

  /* ---- doors: filled by the rooms behind them ---- */
  const doors = [];
  function door(d) { const e = el("button", { class: "touch door", onclick: () => d.go() }, el("span"), icon('<path d="M3 12h17M14 6l6 6-6 6"/>')); layer.append(e); const t = { e, room: d.room, door: d, at: new V3(...d.at) }; things.push(t); doors.push(t); words(); return t; }

  function words() { paint(); for (const t of things) { if (t.cloth) { $("span", t.e).textContent = say("Сменить ткань", "Change the fabric"); t.e.setAttribute("aria-label", say("Сменить ткань штор", "Change the curtain fabric")); } if (t.door) { $("span", t.e).textContent = say(t.door.ru, t.door.en); t.e.setAttribute("aria-label", say("Войти: ", "Enter: ") + say(t.door.ru, t.door.en)); } } box.setAttribute("aria-label", say("Ткани", "Fabrics")); if (stuff && !shut) lay(); }
  /** Boxes in the room that answer to a finger. */
  const zones = () => [...(windows[director.at] || []).map((w) => ({ lo: w.lo, hi: w.hi, run: (p) => unroll(slots[0], p) })), ...doors.filter((d) => d.door.lo && !d.off && (d.room || "living") === director.at).map((d) => ({ lo: d.door.lo, hi: d.door.hi, run: () => d.door.go() }))];
  function find(x, y) { if (director.mode !== "room") return null; const lamp = director.shade(x, y); if (lamp) return { lamp, run: () => press(lamp) }; return director.hit(x, y, zones()); }
  words();
  return {
    door, enter, words, paint, unroll, roll, press, cloth, things, wear_: async (k, id) => { if (!stuff) await unroll(k); slot = k; const f = stuff.FABRICS.find((x) => x.id === id || x.i === id); await wear(f); return f && f.f; },
    tap(x, y) { const h = find(x, y); if (!h) return false; h.run(h.p); return true; },
    over: (x, y) => !!find(x, y),
    overlay() {
      if (moving) { page.measure(); moving = min(1, moving) - 0.02; if (moving <= 0) moving = 0; }
      const R = director.room, on = director.mode === "room"; for (const t of things) { const mine = on && (t.room || "living") === director.at && !t.off, p = mine ? director.project(t.at) : NONE, ok = mine && p.z > (t.door ? 1.2 : 0.8) && p.x > R.l + 24 && p.x < R.r - 24 && p.y > R.t + 24 && p.y < R.b - 20 && (!t.cloth || clear(t)); t.e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; if (ok !== t.e.classList.contains("in")) { t.e.classList.toggle("in", ok); if (t.door) body.toggleAttribute(t.door.s > 0 ? "data-east" : "data-west", ok); } if (t.lamp && (t.lamp.next ?? t.lamp.on) !== (t.e.getAttribute("aria-pressed") === "true")) paint(); }
    },
  };
  /** Of several curtains in view only the nearest carries the mark. */
  function clear(t) { const c = engine.cam.matrixWorld.elements, d = (q) => Math.hypot(q.at.x - c[12], q.at.y - c[13]); for (const q of things) if (q.cloth && q.room === t.room && q !== t && d(q) < d(t)) { const p = director.project(q.at), R = director.room; if (p.z > 0.8 && p.x > R.l + 24 && p.x < R.r - 24) return false; } return true; }
}
