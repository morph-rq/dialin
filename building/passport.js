/** What is known about a piece, shown on the piece itself: size lines round the model, and cards for sizes, material, photographs and maker.
 *  The house (app.js) and the living room with its rooms (residence/ui.js) both use it, so that a piece looks the same everywhere.
 *  Every number carries its source (residence/stock_facts.py): l list, m maker, t dealer, e estimated from the photograph, c the list says it but the photograph disagrees.
 *  Estimates and doubts are never drawn like facts: their line is dashed and the number has a sign. */
const NS = "http://www.w3.org/2000/svg";
const put = (tag, a, text) => { const n = document.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); if (text != null) n.textContent = text; return n; };
const ramp = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const SOURCE = { l: ["по списку салона", "from the showroom’s list"], m: ["по каталогу изготовителя", "from the maker’s catalogue"], t: ["по данным дилера", "by a dealer’s data"], e: ["оценка по фотографии", "estimated from the photograph"],
  p: ["по каталогу похожей модели, измерим в салоне", "from the catalogue of a similar model, the showroom will measure it"] };
const SIDE = { x: ["ширина", "width"], y: ["глубина", "depth"], z: ["высота", "height"], d: ["диаметр", "diameter"] };
const KEYS = ["d", "x", "y", "z"];
const guess = (from) => from === "e" || from === "p"; // seen on a photograph, or taken from a model that is only probably the same
const sign = ([n, from]) => (guess(from) ? "≈" : "") + String(n).replace(".", ",") + (from === "c" ? "\u2009?" : "");

/** The sizes in words: "70 × 100 × 90", which side is which, and where the numbers come from. */
export function sizes(D, say) {
  const ks = KEYS.filter((k) => D?.[k]); if (!ks.length) return null;
  const all = ks.every((k) => guess(D[k][1])), text = (all ? "≈\u2009" : "") + ks.map((k) => (k === "d" ? "⌀\u2009" : "") + (all ? String(D[k][0]).replace(".", ",") : sign(D[k]))).join(" × ");
  const words = D.unit === "m" ? [say("длина", "length"), say("ширина", "width")] : ks.map((k) => say(...SIDE[k])), from = [...new Set(ks.map((k) => D[k][1]))].filter((f) => SOURCE[f]);
  const said = from.length === 1 ? say(...SOURCE[from[0]]) : from.map((f) => (f === "e" ? say("≈ оценка по фотографии", "≈ estimated from the photograph") : say(...SOURCE[f]))).join(", ");
  return { text, words: words.join(", "), from: said, sure: !ks.some((k) => "ecp".includes(D[k][1])), guessed: all };
}

/** Where the lines run, in the model's own metres. at(x, y, z) gives pixels; look is the level direction of sight in the same axes. */
function sides(D, P, at, look) {
  const lo = D.box ? D.box[0] : P.lo, hi = D.box ? D.box[1] : P.hi, w = lo.map((v, i) => hi[i] - v), m = 0.055 * Math.max(...w) + 0.012, out = [], hung = P.stands === "ceiling" || P.stands === "wall", z = hung ? lo[2] - m : lo[2];
  const l = Math.hypot(...look) || 1, s = [look[0] / l, look[1] / l], right = [s[1], -s[0]], low = (a, b) => { const p = at(...a), q = at(...b); return p && q && q[1] > p[1]; }, mid = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2];
  const front = P.stands === "wall" ? lo[1] - m * 0.4 : low([mid[0], lo[1], z], [mid[0], hi[1], z]) ? hi[1] + m : lo[1] - m, flank = low([lo[0], mid[1], z], [hi[0], mid[1], z]) ? hi[0] + m : lo[0] - m;
  if (D.x) out.push(["x", [lo[0], front, z], [hi[0], front, z]]);
  if (D.y) out.push(["y", [flank, lo[1], z], [flank, hi[1], z]]);
  if (D.d) { const r = Math.max(w[0], w[1]) / 2, c = [mid[0] - s[0] * (r + m), mid[1] - s[1] * (r + m)]; out.push(["d", [c[0] - right[0] * r, c[1] - right[1] * r, z], [c[0] + right[0] * r, c[1] + right[1] * r, z]]); }
  if (D.z) {
    let best = null, far = -1e9; for (const x of [lo[0], hi[0]]) for (const y of P.stands === "wall" ? [lo[1]] : [lo[1], hi[1]]) { const p = at(x, y, z); if (p && p[0] > far) { far = p[0]; best = [x, y]; } }
    if (D.d) { const r = Math.max(w[0], w[1]) / 2; best = [mid[0] + right[0] * r, mid[1] + right[1] * r]; }
    if (best) { const n = parseFloat(D.z[0]) / 100, top = P.stands === "ceiling" && D.z[1] !== "e" && n < w[2] * 0.9 ? lo[2] + n : hi[2]; out.push(["z", [best[0] + right[0] * m, best[1] + right[1] * m, lo[2]], [best[0] + right[0] * m, best[1] + right[1] * m, top]]); }
  }
  return out;
}

/** The lines themselves, drawn like a pen would: from the middle outwards, then the ends, then the number.
 *  view() says what there is to measure now: { id, D, P: {lo, hi, stands}, at, look } or null; after() is to be called after every new picture. */
export function pen(svg, view, { calm = false, need = () => {} } = {}) {
  let id = null, since = 0, run = 0;
  function draw() {
    const v = view(); if (!v || !v.D) { if (id) { id = null; svg.classList.remove("in"); svg.replaceChildren(); } return; }
    if (v.id !== id) { id = v.id; since = performance.now(); svg.classList.add("in"); }
    const k = calm ? 9 : (performance.now() - since) / 1000, small = innerWidth < 760, out = [];
    sides(v.D, v.P, v.at, v.look).forEach(([key, A, B], i) => {
      const a = v.at(...A), b = v.at(...B); if (!a || !b) return; const e = ramp(0.14 * i, 0.14 * i + 0.62, k); if (e <= 0) return;
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), size = v.D[key], word = sign(size), room = word.length * (small ? 7.4 : 8.8) + 16; if (l < 13) return;
      const soft = ramp(13, 34, l), tx = (-dy / l) * 5.5, ty = (dx / l) * 5.5;
      // the number stands in a gap of its line, so that it can be read on any ground; a short line leaves no room for it: then it stands beside it
      const up = Math.abs(dy) > Math.abs(dx), inside = l * (up ? 1.5 : 1) > room, gap = inside ? Math.min((room / 2 - 2) / Math.max(Math.abs(dx / l), 1e-3), (small ? 11 : 14) / Math.max(Math.abs(dy / l), 1e-3)) / l : 0, dash = guess(size[1]) ? "5 4" : size[1] === "c" ? "1.5 4" : null;
      for (const s of [-1, 1]) if (e / 2 > gap) out.push(put("line", { x1: mx + s * dx * gap, y1: my + s * dy * gap, x2: mx + (s * dx * e) / 2, y2: my + (s * dy * e) / 2, opacity: soft, ...(dash ? { "stroke-dasharray": dash } : {}) }));
      const ends = ramp(0.86, 1, e) * soft; if (ends > 0) for (const q of [a, b]) out.push(put("line", { x1: q[0] - tx, y1: q[1] - ty, x2: q[0] + tx, y2: q[1] + ty, opacity: ends }));
      const p = inside ? [mx, my] : up ? [mx + room / 2 + 2, my] : [mx, Math.max(a[1], b[1]) + 15]; out.push(put("text", { x: p[0], y: p[1], opacity: ramp(0.45, 1, e) * soft }, word));
    });
    svg.replaceChildren(...out); if (k < 1.3 && !run) run = requestAnimationFrame(() => { run = 0; need(); draw(); });
  }
  return { draw, again: () => { id = null; draw(); } };
}

export const PAGE = { product: ["Официальная страница", "Official product page"], collection: ["Официальная страница коллекции", "Official collection page"], pdf: ["Каталог изготовителя, PDF", "Maker’s catalogue, PDF"], archive: ["Страница изготовителя в архиве", "Archived product page"], maker: ["Сайт изготовителя", "Maker’s website"], similar: ["Похожая модель у изготовителя", "Similar model at the maker"] };

/** The four cards. pics: all photographs of the piece; near(i): the camera goes to detail i; lines(on): size lines; open(i): the photographs. */
export function cards({ id, S, el, say, HERE, thumbs = [], count = 0, shown = true, live = true, near, lines, open }) {
  const D = S.dim, z = sizes(D, say), nb = "\u00a0", up = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.500 9.500 9.500 2.500M4 2.500h5.500V8"/></svg>', icon = () => { const t = document.createElement("template"); t.innerHTML = up; return t.content.firstChild; };
  const label = (t) => el("span", { class: "what" }, t), mat = S.mat && S.mat[say(0, 1)], spot = S.spots?.length ? `${HERE}d/${id}-1.webp` : null, host = S.web && new URL(S.web.url).host.replace(/^www\./, "");
  const size = z && el("button", { class: "pass size", "aria-pressed": String(!!(live && shown)), disabled: !live, onclick: (e) => { const on = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", String(on)); lines(on); } },
    label(say("Размеры", "Dimensions")), el("b", {}, `${z.text}${nb}${D.unit === "m" ? say("м", "m") : say("см", "cm")}`), el("small", {}, `${z.words[0].toUpperCase()}${z.words.slice(1)}, ${z.from}.`, S.size && S.mk ? el("span", {}, `${S.mk[1] ? say("У изготовителя", "Maker") : say("У дилера", "Dealer")}: ${S.mk[0]}`) : null), live ? el("i", { class: "rule", "aria-hidden": "true" }) : null);
  const matter = el(spot && live ? "button" : "div", { class: "pass matter", onclick: spot && live ? () => near(0) : null }, spot ? el("img", { src: spot, alt: "", width: 480, height: 360, loading: "lazy", decoding: "async" }) : null, label(say("Материал", "Material")), el("small", { class: mat ? "ink" : "" }, mat || say("В списке не указан. Уточним в салоне.", "Not stated in the list. The showroom will confirm.")));
  const photos = count ? el("button", { class: "pass photos", onclick: (e) => open(0, e.currentTarget) }, el("span", { class: "stack", "aria-hidden": "true" }, thumbs.slice(0, 3).reverse().map((src) => el("img", { src, alt: "", loading: "lazy", decoding: "async" }))), label(say("Фотографии", "Photographs")), el("small", {}, count > 1 ? say(`${count} ${count < 5 ? "вида" : "видов"}`, `${count} views`) : S.cat ? say("Из каталога", "From the catalogue") : say("Из салона", "From the showroom"))) : null;
  const model = [S.model && S.model[say(0, 1)], S.art && `${say("арт.", "art.")}${nb}${S.art}`].filter(Boolean).join(", ");
  const maker = el(S.web ? "a" : "div", { class: "pass maker", ...(S.web ? { href: S.web.url, target: "_blank", rel: "noopener noreferrer" } : {}) }, label(say("Изготовитель", "Maker")), el("b", {}, S.maker || say("Не указан", "Not stated")), model ? el("small", {}, model) : null,
    S.web ? el("em", {}, say(...(PAGE[S.web.kind] || PAGE.maker)), icon(), el("span", {}, host)) : null);
  return el("div", { class: "passport", role: "group", "aria-label": say("Карточки вещи", "About this piece") }, size, matter, photos, maker);
}
