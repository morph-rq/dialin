/** Real photographs of a piece. On the left stands the photograph, on the right the model, turned to the same side: front, side, back, close up.
 *  Our own showroom photograph is always there. Photographs of makers and dealers come from maker/photos.js: a private folder, which the packer leaves out
 *  (they need a written permission); without it the viewer simply shows fewer pictures. */
import { PAGE } from "./passport.js";
const WORD = {
  salon: ["В салоне", "In the showroom"], front: ["Спереди", "Front"], three: ["Под углом", "At an angle"], side: ["Сбоку", "Side"], back: ["Сзади", "Back"],
  detail: ["Вблизи", "Close up"], room: ["В интерьере", "In a room"], drawing: ["Чертёж", "Drawing"], top: ["Сверху", "From above"], below: ["Снизу", "From below"], set: ["В наборе", "In a set"],
};
const SIDE = { front: [0, 5], three: [-34, 9], side: [-90, 4], back: [180, 6], top: [0, 48], below: [0, -24] };   // turn and pitch, in degrees

export function gallery({ el, say, STOCK, HERE, name, stage, live }) {
  const meta = document.querySelector('meta[name="maker-photos"]'), body = document.body;
  let all = null, box = null, open_ = null, shown = 0, before = null;
  const ready = meta ? import(new URL(HERE + meta.content, document.baseURI)).then((m) => (all = m.PHOTOS), () => (all = {})) : Promise.resolve((all = {}));

  /** Every picture of a piece. */
  function pictures(id) {
    const s = STOCK[id], own = s.photo ? [{ v: "salon", src: `${HERE}f/${id}.webp`, thumb: `${HERE}f/${id}.webp`, w: s.photo[0], h: s.photo[1], cat: s.cat, turn: s.shot }] : [];
    const theirs = (all?.[id]?.pics || []).map((p) => ({ ...p, src: `${HERE}maker/${p.f}.webp`, thumb: `${HERE}maker/${p.f}-s.webp` }));
    if (theirs.length && s.cat) return theirs;
    // our own photograph comes first, unless it is a small one and the same model is there in high resolution
    const sharp = theirs.filter((p) => !p.other && !p.maybe && !["drawing", "detail", "room"].includes(p.v) && Math.max(p.w, p.h) >= 800);
    if (own.length && sharp.length && Math.max(own[0].w, own[0].h) < 640) return [...sharp, ...own, ...theirs.filter((p) => !sharp.includes(p))];
    return [...own, ...theirs];
  }
  const word = (p) => (p.cat ? say("Фото из каталога", "Catalogue photo") : say(...WORD[p.v]));

  /** The row of small pictures in the panel of a piece. Appears only when there is more than the one showroom photograph. */
  function strip(id, single) {
    const o = el("div", { class: "shots", role: "group", "aria-label": say("Фотографии вещи", "Photographs of the piece") });
    const fill = () => {
      const p = pictures(id), more = all?.[id]?.links || []; if (p.length < 2 && !more.length) return void o.remove();
      if (p.length > 1) single?.remove();
      o.replaceChildren(...p.map((q, i) => el("button", { onclick: (e) => show(id, i, e.currentTarget) }, el("img", { src: q.thumb, alt: "", width: 64, height: 64, loading: "lazy", decoding: "async" }), el("span", {}, word(q)))), ...more.map((x) => el("a", { class: "more", href: x.page, target: "_blank", rel: "noopener noreferrer" }, say(`Фотографии на ${x.by}`, `Photographs at ${x.by}`))));
    };
    if (all) fill(); else ready.then(fill);
    return o;
  }

  /** The model as seen from the side of the photograph. */
  function turn(id, p) {
    const s = stage(); if (!s || !live()) return;
    const at = p.turn ? (Array.isArray(p.turn) ? p.turn : [p.turn, 6]) : SIDE[p.v];
    if (p.v === "detail" && STOCK[id].spots?.length && !p.turn) return void s.detail(STOCK[id].spots[Math.min(p.spot || 0, STOCK[id].spots.length - 1)]);
    if (!at) return void s.detail(null);
    s.detail({ whole: true, turn: at[0], pitch: at[1] });
  }

  async function show(id, i, from) {
    const p = pictures(id), n = p.length, k = (i + n) % n, q = p[k]; if (!q) return;
    if (!box) { box = el("section", { class: "real", id: "real" }); box.addEventListener("pointerdown", grab); body.append(box); }
    const first = open_ !== id; if (first) before = from || document.activeElement;
    open_ = id; shown = k;
    const img = el("img", { src: q.src, width: q.w, height: q.h, alt: `${name(id)}: ${word(q).toLowerCase()}`, draggable: "false", style: Math.max(q.w, q.h) < 700 ? `width:${Math.round(q.w * Math.min(3, 700 / Math.max(q.w, q.h)))}px` : null });
    try { await img.decode(); } catch { /* the picture says itself that it is missing */ }
    if (open_ !== id || shown !== k) return;
    const site = q.by ? el("a", { href: q.page, target: "_blank", rel: "noopener noreferrer" }, q.by) : null;
    const note = q.v === "salon" ? STOCK[id].seen?.[say(0, 1)] : [q.maybe ? say("Вероятно, та же модель: артикул на странице не назван.", "Probably the same model: the page names no article.") : q.other ? say("Та же модель в другой отделке.", "The same model in another finish.") : say("Та же модель.", "The same model."), all?.[id]?.note?.[say(0, 1)]].filter(Boolean).join(" ");
    const fig = el("figure", { class: q.v === "drawing" ? "line" : "" }, img);
    const words = el("div", { class: "says" }, el("p", {}, note || name(id)), site ? el("p", { class: "by" }, say("Фотография: ", "Photograph: "), site) : null, STOCK[id].web ? el("a", { class: "official", href: STOCK[id].web.url, target: "_blank", rel: "noopener noreferrer" }, say(...(PAGE[STOCK[id].web.kind] || PAGE.maker)), el("span", { "aria-hidden": "true" }, "↗")) : null,
      n > 1 ? el("div", { class: "sides", role: "group", "aria-label": say("Стороны", "Sides") }, p.map((x, j) => el("button", { "aria-pressed": String(j === k), onclick: () => show(id, j) }, word(x)))) : null,
      live() ? el("p", { class: "pair" }, say("Рядом наша модель с той же стороны. Она приблизительная.", "Beside it our model from the same side. It is approximate.")) : null);
    const focus = box.contains(document.activeElement);
    box.setAttribute("aria-label", say("Фотографии", "Photographs")); box.classList.toggle("alone", !live());
    box.replaceChildren(fig, words, live() ? el("button", { class: "swap", "aria-pressed": "false", onclick: (e) => { const on = box.toggleAttribute("data-model"); e.currentTarget.setAttribute("aria-pressed", String(on)); e.currentTarget.textContent = on ? say("Показать фото", "Show the photograph") : say("Показать модель", "Show the model"); } }, say("Показать модель", "Show the model")) : "",
      el("button", { class: "shut", "aria-label": say("Закрыть фотографии", "Close the photographs"), onclick: close }, "×"));
    box.removeAttribute("data-model"); body.setAttribute("data-real", "");
    if (first) { box.classList.remove("in"); void box.offsetWidth; } box.classList.add("in");
    if (focus) box.querySelector('.sides [aria-pressed="true"]')?.focus({ preventScroll: true }); else if (first) box.querySelector(".shut").focus({ preventScroll: true });
    for (const j of [k + 1, k - 1]) { const x = p[(j + n) % n]; if (x) new Image().src = x.src; }
    turn(id, q);
  }

  function close() {
    if (!open_) return;
    open_ = null; body.removeAttribute("data-real"); box.classList.remove("in"); stage()?.detail(null);
    if (before?.isConnected) before.focus({ preventScroll: true });
  }

  /** A swipe goes to the next side. */
  function grab(e) {
    if (e.target.closest("button,a")) return;
    const x = e.clientX, y = e.clientY;
    addEventListener("pointerup", (u) => { const dx = u.clientX - x; if (open_ && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(u.clientY - y) * 1.4) show(open_, shown + (dx < 0 ? 1 : -1)); }, { once: true });
  }
  addEventListener("keydown", (e) => {
    if (!open_ || !["Escape", "ArrowLeft", "ArrowRight"].includes(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.key === "Escape") close(); else show(open_, shown + (e.key === "ArrowRight" ? 1 : -1));
  }, true);
  addEventListener("hashchange", () => { if (open_) { open_ = null; body.removeAttribute("data-real"); box.classList.remove("in"); } });
  return { strip, show, close, count: (id) => pictures(id).length, thumbs: (id) => pictures(id).map((p) => p.thumb), ready };
}
