// The page of the Atelier: one room above, all fabrics beside it. A tap on a sample dresses everything at once, a tap on a thing only that.
// Words, filters, prices and the selection live here; the 3D part arrives later (room.js) and is told what to wear.
import { RATE, COLS, PACK, FABRICS } from "./fabrics.js";
import { L, KINDS, HUES, FIBRES, PLACES } from "./words.js";
const Q = new URLSearchParams(location.search), $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], body = document.body, nb = "\u00a0", { min, max, abs, round, floor, hypot, ceil } = Math;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } } };
const el = (tag, at = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(at)) if (v === true) e.setAttribute(k, ""); else if (k.startsWith("on") && v) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v); e.append(...kids.flat(9).filter((k) => k != null && k !== false)); return e; };
const svg = (inner) => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true">${inner}</svg>`; return t.content; };
const fill = (e, ...kids) => { e.replaceChildren(...kids.flat(9).filter((k) => k != null && k !== false)); return e; };
let lang = ["ru", "en"].includes(Q.get("lang")) ? Q.get("lang") : store.get("dialin-lang", "ru") === "en" ? "en" : "ru"; const say = (k, ...a) => { const v = (typeof k === "string" ? L[k] : k)[lang === "en" ? 1 : 0]; return typeof v === "function" ? v(...a) : v; };
const group = (n) => String(round(n)).replace(/\B(?=(\d{3})+$)/g, nb), tenge = (f) => (f.e ? round((f.e * RATE) / 1000) * 1000 : null), price = (f) => (f.e ? group(tenge(f)) + nb + "₸" : say("ask"));
const by = new Map(FABRICS.map((f) => [f.id, f])), calm = matchMedia("(prefers-reduced-motion:reduce)").matches, SLOTS = Object.keys(PLACES).slice(1), START = "L0493";
const title = (f) => f.f || say(KINDS[f.k].one), hue = (f) => say(HUES[f.hl || f.h].of[KINDS[f.k].sex]), about = (f) => [f.f ? say(KINDS[f.k].one) : null, hue(f), f.s && f.s.replace(/ /g, nb) + nb + say("cm")].filter(Boolean).join(", ");

/* ---- one selection for the whole site: fabrics are kept as cloth: and the article ---- */
const picked = new Set(store.get("dialin-pick", [])), code = (f) => "cloth:" + f.a, count = () => { fill($("#picks"), say("picks"), " ", el("b", {}, picked.size || "")); }, toggle = (f) => { const c = code(f); picked.has(c) ? picked.delete(c) : picked.add(c); store.set("dialin-pick", [...picked]); count(); };
const wa = (list) => "https://wa.me/77770998477?text=" + encodeURIComponent(say("hello") + "\n" + list.map((f) => `• ${title(f)}, ${about(f)}, ${say("article").toLowerCase()} ${f.a}, ${price(f)}`).join("\n"));

/* ---- search that understands colours, kinds, sizes and prices in both languages ---- */
const want = { q: "", kind: "", hue: "", look: "", family: "", size: "", fibre: "", price: "" }, PRICES = [[0, 2e5], [2e5, 5e5], [5e5, 1e6], [1e6, 1e9]], RANK = Object.keys(HUES), norm = (s) => s.toLowerCase().replace(/ё/g, "е").replace(/[х×*]/g, "x").replace(/[^a-zа-я0-9%x]+/g, " ").trim();
for (const f of FABRICS) f.t_ = " " + norm([f.f, f.l, f.a, f.id, f.s, ...["ru", "en"].flatMap((l, i) => [KINDS[f.k].many[i], KINDS[f.k].one[i], ...[f.h, f.hl].filter(Boolean).flatMap((h) => [HUES[h].name[i], HUES[h].of.m[i]])]), ...(f.w || []).flatMap(([, m]) => FIBRES[m]), f.y ? "узор pattern" : "гладкая plain", HUES[f.h].also || "", f.hl ? HUES[f.hl].also || "" : "", KINDS[f.k].also].join(" "));
function finds(f, q) { return q.every((w) => { const p = w.match(/^(до|under)?(\d{4,})$/); if (p) return (tenge(f) || 1e12) <= +p[2]; const s = w.length > 4 ? w.slice(0, -2) : w.length > 3 && /[а-я]/.test(w) ? w.slice(0, -1) : w; return f.t_.includes(" " + s) || (/\d/.test(w) && w.length > 3 && f.t_.includes(w)); }); }
function chosen() { const q = norm(want.q).replace(/(до|under) (\d)/g, "$1$2").replace(/(\d) (?=\d{3}\b)/g, "$1").split(" ").filter((w) => w && !["и", "с", "в", "на", "для", "из", "and", "in", "with", "for"].includes(w)); return FABRICS.filter((f) => (!want.kind || f.k === want.kind) && (!want.hue || f.h === want.hue || f.hl === want.hue) && (!want.look || (want.look === "plain") === !f.y) && (!want.family || f.f === want.family) && (!want.size || f.s === want.size) && (!want.fibre || f.w?.some(([, m]) => m === want.fibre)) && (!want.price || (tenge(f) >= PRICES[want.price][0] && tenge(f) < PRICES[want.price][1])) && finds(f, q)); }

const EVENING = true;
/* ---- state: what the room wears, which thing is being dressed ---- */
let room = null, now = by.get(START), slot = "all", look = {}, pair = true, eve = false, list = FABRICS, more = false, used = store.get("dialin-atelier", false);
const sprite = (f) => { const i = FABRICS.indexOf(f), rows = ceil(FABRICS.length / COLS); return `background-color:lab(${f.c.join(" ")});background-position:${((i % COLS) / (COLS - 1)) * 100}% ${(floor(i / COLS) / (rows - 1)) * 100}%;background-size:${COLS * 100}% ${rows * 100}%`; };
/** Plain cloths of the stock that go with a fabric: a pale one for the large pieces, a deep one for the small. */
function mates(f) {
  const [l, a, b] = f.c, plain = FABRICS.filter((x) => !x.y && x !== f && x.f !== f.f), near = (L_, A, B, not) => plain.filter((x) => x !== not).map((x) => [hypot(x.c[0] - L_, (x.c[1] - A) * 1.8, (x.c[2] - B) * 1.8), x]).sort((p, q) => p[0] - q[0])[0][1];
  const pale = near(min(90, max(78, l + 14)), a * 0.4, b * 0.5), deep = near(l > 45 ? max(26, l - 34) : min(66, l + 26), a * 1.1, b * 1.1, pale); return { pale, deep };
}
function outfit(f) { if (!pair) return Object.fromEntries(SLOTS.map((s) => [s, f])); const { pale, deep } = mates(f); return { bed: f, pillows: f, curtains: f, table: pale, sofa: pale, chair: deep, cushions: deep }; }

/* ---- one fabric: name, price, what one can do with it ---- */
function head() {
  const f = now, on = picked.has(code(f)), kin = f.f ? FABRICS.filter((x) => x.f === f.f).length : 0;
  fill($("#head"), el("h2", {}, el("button", { class: "name", onclick: details, title: say("details") }, title(f))), el("p", { class: "kind" }, about(f)), f.p ? lay(el("button", { class: "shots", style: `background-size:${f.p * 100}% 100%`, onclick: photos, "aria-label": say("photos"), title: say("photos") }), f) : null,
    el("p", { class: "cost" }, el("strong", {}, price(f)), el("span", {}, f.e && group(f.e) + nb + "€", el("i", {}, (f.e ? ", " : "") + (f.q ? say("stock", f.q) : say("nostock"))))),
    el("div", { class: "acts" }, el("button", { class: "act", "aria-pressed": String(on), onclick: () => { toggle(f); head(); } }, say(on ? "held" : "hold")), el("a", { class: "act quiet", href: wa([f]), target: "_blank", rel: "noopener" }, "WhatsApp")),
    el("div", { class: "ways" }, el("button", { class: "text", onclick: details }, say("details")), kin > 1 && want.family !== f.f && el("button", { class: "text", onclick: () => { for (const k in want) want[k] = ""; want.family = f.f; sift(); } }, say("same", f.f, kin))));
}
/** The photographs of a fabric (up to two side by side, 540 x 720 each) as an address for img and css. */
const album = new Map(); function shot(f) { let p = album.get(f.id); if (!p) { p = import("./packs.js").then(({ packed }) => packed("p", f.id, FABRICS.indexOf(f), PACK.p)).then((b) => URL.createObjectURL(b)); p.catch(() => album.delete(f.id)); album.set(f.id, p); } return p; }
const lay = (e, f) => { shot(f).then((u) => { if (e.tagName === "IMG") e.src = u; else e.style.backgroundImage = `url(${u})`; }, () => {}); return e; };
function photos() { const f = now, d = $("#zoom"); fill(d, el("button", { class: "shut", onclick: () => d.close() }, say("shut")), lay(el("img", { alt: `${title(f)}, ${about(f)}`, width: 540 * f.p, height: 720 }), f), el("p", {}, say("photo"))); d.showModal(); }
const sheet = (what, ...kids) => { const d = $("#side"); d.dataset.what = what; fill(d, el("button", { class: "shut", onclick: () => d.close() }, say("shut")), ...kids); if (!d.open) d.showModal(); d.scrollTop = 0; };
/* what stands in the room: lines of the stock list */
const FURNITURE = ["F3-061", "F3-064", "F3-027", "F3-031", "F3-032", "F3-048", "F3-073", "L1358", "L1315"]; // the urn lamp F3-063 and the bowl F3-065 stand only in the Blender room (data/atelier/r_real)
async function details() {
  const f = now, row = (k, v) => [el("dt", {}, say(k)), el("dd", {}, v)], things = el("ul", { class: "rows" });
  sheet("details", el("h2", {}, title(f)), el("p", { class: "honest" }, f.y === 2 ? say("folded") : say(PLACES[slot].note, f)), f.n?.map((n) => el("p", { class: "doubt" }, say("doubt_" + n))), f.p ? el("button", { class: "album", onclick: photos, "aria-label": say("photos") }, [...Array(f.p)].map((_, i) => lay(el("i", { style: `background-size:${f.p * 100}% 100%;background-position:${f.p > 1 ? i * 100 : 0}% 0` }), f))) : null,
    el("dl", {}, row("article", f.a), row("line", f.l), row("size", f.s ? f.s + nb + say("cm") : say("unknown")), row("fibre", f.w ? f.w.map(([p, m]) => `${p}% ${say(FIBRES[m]).toLowerCase()}`).join(", ") : say("unlisted")), f.y !== 2 && row("scale", say(f.sure ? "sure" : "guess"))), el("p", { class: "fine" }, say("fine", String(RATE).replace(".", lang === "en" ? "." : ","))), el("h3", {}, say("furniture")), things, el("p", { class: "fine" }, say("shape")));
  await import("../house/stock.js"); const S = { ...window.STOCK, ...(await import("./fabrics.js")).EXTRA }; fill(things, FURNITURE.filter((id) => S[id]).map((id) => { const s = S[id], kids = [el("span", {}, el("b", {}, s[lang === "en" ? "en" : "ru"]), el("small", {}, [s.maker, s[lang === "en" ? "men" : "mru"], s.size && s.size + nb + (s.unit === "m" ? (lang === "en" ? "m" : "м") : say("cm"))].filter(Boolean).join(", "))), el("em", {}, s.kzt ? group(s.kzt) + nb + "₸" : say("ask"))]; return el("li", { class: "bare" }, el("div", {}, kids)); }));
}

/* ---- the fabrics: search, colours, filters, samples ---- */
const free = () => !Object.values(want).some(Boolean), narrowed = () => ["kind", "look", "family", "size", "fibre", "price"].filter((k) => want[k]).length;
function sieve() {
  const field = (key, label, options) => el("label", { class: "pick", "data-on": want[key] ? "" : null }, el("span", {}, label), el("select", { name: key, onchange: (e) => { want[key] = e.target.value; sift(); } }, el("option", { value: "" }, label), options.map(([v, t]) => el("option", { value: v, selected: want[key] === v }, t))));
  const tally = (get) => { const m = new Map(); for (const f of FABRICS) for (const v of [get(f)].flat()) if (v) m.set(v, (m.get(v) || 0) + 1); return m; }, families = [...tally((f) => f.f)].filter(([, n]) => n > 1).sort((a, b) => a[0].localeCompare(b[0])), sizes = [...tally((f) => f.s)].filter(([, n]) => n > 2).sort((a, b) => parseInt(a[0]) - parseInt(b[0]) || a[0].localeCompare(b[0]));
  const chip = (v, t) => el("button", { type: "button", "aria-pressed": String(want.kind === v), onclick: () => { want.kind = v; sift(); } }, t);
  fill($("#sieve"), el("div", { class: "seek" }, svg('<circle cx="8.6" cy="8.6" r="5.6"/><path d="m12.8 12.8 4.7 4.7"/>'), el("input", { type: "search", id: "q", value: want.q, placeholder: say("seek"), "aria-label": say("seek"), autocomplete: "off", enterkeyhint: "search", oninput: (e) => { want.q = e.target.value; clearTimeout(sieve.t); sieve.t = setTimeout(sift, 220); } }), el("button", { type: "button", class: "text", id: "more", "aria-expanded": String(more), onclick: () => { more = !more; $(".more").hidden = !more; $("#more").setAttribute("aria-expanded", String(more)); if (more) pull(true); } }, say("filters"), narrowed() ? nb + narrowed() : null)),
    el("div", { class: "more", hidden: !more }, el("div", { class: "kinds", role: "group", "aria-label": say("kind") }, chip("", say("all")), Object.entries(KINDS).map(([k, v]) => chip(k, say(v.many)))), field("look", say("look"), [["plain", say("plain")], ["pattern", say("patterned")]]), field("family", say("family"), families.map(([f, n]) => [f, `${f} (${n})`])), field("size", say("size"), sizes.map(([s, n]) => [s, `${s} (${n})`])), field("fibre", say("fibre"), Object.entries(FIBRES).filter(([k]) => FABRICS.some((f) => f.w?.some(([, m]) => m === k))).map(([k, t]) => [k, say(t)])), field("price", say("cost"), PRICES.map((p, i) => [String(i), say("range", i)]))),
    el("div", { class: "hues", role: "group", "aria-label": say("colour") }, el("button", { type: "button", class: "find", "aria-label": say("seek"), onclick: () => { pull(true); setTimeout(() => $("#q").focus(), 60); } }, svg('<circle cx="8.6" cy="8.6" r="5.6"/><path d="m12.8 12.8 4.7 4.7"/>')), RANK.map((h) => el("button", { type: "button", "aria-pressed": String(want.hue === h), "aria-label": say(HUES[h].name), title: say(HUES[h].name), style: `--c:${HUES[h].hex}`, onclick: () => { want.hue = want.hue === h ? "" : h; sift(); } }))));
}
$("#sieve").onsubmit = (e) => { e.preventDefault(); document.activeElement.blur(); };
function sift() {
  list = chosen(); const typing = document.activeElement?.id === "q"; if (!typing) sieve(); else $$("#sieve .hues [aria-pressed]").forEach((b, i) => b.setAttribute("aria-pressed", String(want.hue === RANK[i])));
  $("#found").classList.toggle("told", !free()); fill($("#found"), el("span", {}, free() ? say("total_", list.length) : list.length ? say("found", list.length) : say("none")), !free() && el("button", { class: "text", onclick: () => { for (const k in want) want[k] = ""; sift(); } }, say("clear")), list.length > 0 && el("button", { class: "text", onclick: asList, style: "margin-left:auto" }, say("aslist")));
  fill($("#wall"), list.map((f) => el("button", { "data-id": f.id, style: sprite(f), "aria-label": `${title(f)}, ${about(f)}, ${price(f)}`, tabindex: -1 }))); mark(true); head(); if ($("#side").open && $("#side").dataset.what === "list") asList();
}
function mark(jump) { let on = null; $$("#wall button").forEach((b) => { const is = b.dataset.id === now.id; b.setAttribute("aria-pressed", String(is)); b.tabIndex = is ? 0 : -1; if (is) on = b; }); const w = $("#wall"); if (!on && w.firstChild) w.firstChild.tabIndex = 0; if (on) { const y = on.offsetTop - w.offsetTop, h = on.offsetHeight; if (y < w.scrollTop || y + h > w.scrollTop + w.clientHeight) w.scrollTo({ top: y - w.clientHeight / 2 + h / 2, behavior: jump || calm ? "auto" : "smooth" }); } else if (jump) w.scrollTop = 0; }
function asList() { sheet("list", el("h2", {}, say("listed", list.length)), el("ul", { class: "rows" }, list.map((f) => el("li", {}, el("button", { onclick: () => { $("#side").close(); wear(f); } }, el("i", { style: sprite(f) }), el("span", {}, el("b", {}, title(f)), el("small", {}, about(f))), el("em", {}, price(f))))))); }
function picks() { const mine = FABRICS.filter((f) => picked.has(code(f))), rest = picked.size - mine.length, sum = mine.reduce((s, f) => s + (tenge(f) || 0), 0); sheet("picks", el("h2", {}, say("picks")), mine.length ? el("ul", { class: "rows" }, mine.map((f) => el("li", {}, el("button", { onclick: () => { $("#side").close(); wear(f); } }, el("i", { style: sprite(f) }), el("span", {}, el("b", {}, title(f)), el("small", {}, about(f))), el("em", {}, price(f))), el("button", { class: "text", onclick: () => { toggle(f); picks(); if (now === f) head(); } }, say("drop"))))) : el("p", {}, say("empty")), mine.length > 0 && el("p", { class: "sum" }, el("span", {}, say("total")), el("strong", {}, group(sum) + nb + "₸")), mine.length > 0 && el("a", { class: "act", href: wa(mine), target: "_blank", rel: "noopener" }, say("send")), rest > 0 && el("p", { class: "fine" }, el("a", { href: "../selection.html" }, say("rest", rest))), el("p", { class: "fine" }, say("mock"))); }

/* ---- the room: what is dressed, day and evening ---- */
function places() {
  const row = $("#places"), left = row.scrollLeft, one = SLOTS.every((s) => look[s] === look.bed); fill(row, room && Object.entries(PLACES).flatMap(([k, p]) => { const f = look[k], all = k === "all"; return [el("button", { "data-slot": k, "aria-pressed": String(k === slot && !(all && pair)), onclick: () => { if (all) { const other = pair; pair = false; go("all"); if (other || !one) wear(now); } else go(k); }, onpointerenter: () => { if (k !== "all" && room) room.over = k; if (room) room.force = true; }, onpointerleave: () => { if (room) { room.over = null; room.force = true; } } }, !one && f && el("i", { style: sprite(f) }), say(p.name)), all && el("button", { id: "pair", "aria-pressed": String(slot === "all" && pair), title: say("pairs"), onclick: () => { pair = true; go("all"); wear(now); } }, say("pair"))]; })); row.scrollLeft = left; row.setAttribute("aria-label", say("dress"));
  fill($("#light"), room && EVENING && el("button", { "aria-pressed": String(eve), onclick: dusk }, say(eve ? "day" : "evening")));
}
/** Put a fabric on what is being dressed now. */
function wear(f, { first = false } = {}) {
  now = f; if (!first && !used) { used = true; store.set("dialin-atelier", true); } if (!first) $("#hint").classList.add("off"); picture(); address(); head(); mark(); if (f.y === 2) return;
  if (slot === "all") look = outfit(f); else if (slot === "bed" && f.k === "set") look = { ...look, bed: f, pillows: f }; else look = { ...look, [slot]: f }; places(); room?.dress(look, { at: slot === "all" ? null : slot }).catch(broke);
}
/** Choose the thing that is being dressed; the camera walks up to it. */
function go(s, step = "push") {
  if (s === slot) return room?.go(s === "all" ? null : s); const was = slot; slot = s; if (s !== "all" && look[s]) now = look[s]; if (step === "push") { if (was === "all") history.pushState({ inside: 1 }, "", here()); else if (s === "all" && history.state?.inside) { history.back(); } else history.replaceState(history.state, "", here()); }
  $("#hint").classList.add("off"); room?.go(s === "all" ? null : s); places(); picture(); head(); mark(); $(`#places [data-slot="${s}"]`)?.scrollIntoView({ inline: "center", block: "nearest", behavior: calm ? "auto" : "smooth" });
}
const here = () => { const u = new URL(location.href); u.hash = now.id + (slot === "all" ? "" : "-" + slot); return u; }, address = () => history.replaceState(history.state, "", here());
function dusk() { eve = !eve; body.classList.toggle("eve", eve); room?.evening(eve); places(); $("meta[name=theme-color]").content = eve ? "#2f2822" : "#f1ece2"; }
/** Without 3D, or for a pattern that was only photographed in folds, the photograph itself is shown. */
function picture() { const f = now, on = (f.y === 2 || body.classList.contains("nogl")) && f.p, e = $("#flat"); e.hidden = !on; body.classList.toggle("flat", !!on); if (on) fill(e, lay(el("img", { alt: `${title(f)}, ${about(f)}`, style: f.p > 1 ? "object-position:0 0" : "", width: 540 * f.p, height: 720 }), f)); }
function broke(e) { console.error(e); fill($("#found"), say("slow")); }

/* ---- words ---- */
function texts() {
  document.documentElement.lang = lang; document.title = say("page"); $$("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang))); fill($("#links"), el("a", { href: "../index.html" }, lang === "en" ? "House" : "Дом"), el("a", { href: "../residence/index.html" }, say("rooms")), el("a", { href: location.pathname, "aria-current": "page" }, say("title")), el("a", { href: "../robes/index.html" }, say("robes")), el("a", { href: "../scale.html" }, lang === "en" ? "Carpets" : "Ковры")); $("#grip").setAttribute("aria-label", say("listed", FABRICS.length)); $("#hint").textContent = say("hint"); $("#wall").setAttribute("aria-label", say("head")); count(); sift(); places(); picture();
}

/* ---- the page listens ---- */
const tip = (x, y, id, ...kids) => { const t = $("#tip"); if (!kids.length) { t.classList.remove("on"); return; } if (t.dataset.id !== id + lang) { t.dataset.id = id + lang; fill(t, ...kids); } t.classList.add("on"); const w = t.offsetWidth, h = t.offsetHeight; t.style.translate = `${min(x + 18, innerWidth - w - 8)}px ${y + h + 30 > innerHeight ? y - h - 14 : y + 20}px`; };
const tell = {
  picked: (s) => { if (s) go(s); else if (slot !== "all") go("all"); }, lost: () => { room = null; body.classList.add("nogl"); picture(); places(); }, missing: () => broke("a fabric did not arrive"), dressed: () => {},
  hover: (s, x, y) => { $$("#places button").forEach((b) => b.classList.toggle("lit", b.dataset.slot === s)); if (!s || x == null) return tip(); const f = look[s]; tip(x, y, s + f?.id, el("b", {}, say(PLACES[s].name)), f && el("span", {}, title(f) + ", " + hue(f)), f && el("em", {}, price(f))); },
};
function pull(on) { body.classList.toggle("open", on); $("#grip").setAttribute("aria-expanded", String(on)); }
function listen() {
  $$("[data-lang]").forEach((b) => b.addEventListener("click", () => { lang = b.dataset.lang; store.set("dialin-lang", lang); texts(); })); $("#picks").addEventListener("click", picks); addEventListener("popstate", () => arrive(true));
  const w = $("#wall"), of = (e) => by.get(e.target.closest?.("[data-id]")?.dataset.id); w.addEventListener("click", (e) => { const f = of(e); if (f) { tip(); wear(f); } }); w.addEventListener("pointerover", (e) => { const f = of(e); if (!f || e.pointerType !== "mouse") return tip(); if (f.y !== 2) room?.cloth(f).catch(() => {}); tip(e.clientX, e.clientY, f.id, el("b", {}, title(f)), el("span", {}, about(f)), el("em", {}, price(f))); }); w.addEventListener("pointerleave", () => tip()); w.addEventListener("scroll", () => tip(), { passive: true });
  w.addEventListener("keydown", (e) => { const b = e.target.closest("button"), all = [...w.children], i = all.indexOf(b), n = getComputedStyle(w).gridTemplateColumns.split(" ").length, to = { ArrowRight: i + 1, ArrowLeft: i - 1, ArrowDown: i + n, ArrowUp: i - n, Home: 0, End: all.length - 1 }[e.key]; if (to === undefined || !all[to]) return; e.preventDefault(); e.stopPropagation(); b.tabIndex = -1; all[to].tabIndex = 0; all[to].focus(); });
  addEventListener("keydown", (e) => { if ($("dialog[open]") || /INPUT|SELECT/.test(e.target.tagName) || !room) return; if (e.key === "Escape" && slot !== "all") go("all"); else if (/^Arrow/.test(e.key)) { room.turn(e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0, e.key === "ArrowUp" ? 0.7 : e.key === "ArrowDown" ? -0.7 : 0); e.preventDefault(); } });
  // the sheet on a phone: pulled up and down
  const p = $("#panel"), g = $("#grip"); let y0 = null, d = 0; g.addEventListener("click", () => { if (abs(d) < 5) pull(!body.classList.contains("open")); d = 0; }); g.addEventListener("pointerdown", (e) => { y0 = e.clientY; d = 0; p.classList.add("drag"); g.setPointerCapture?.(e.pointerId); }); g.addEventListener("pointermove", (e) => { if (y0 === null) return; d = e.clientY - y0; p.style.setProperty("--drag", d + "px"); }); for (const t of ["pointerup", "pointercancel"]) g.addEventListener(t, () => { if (y0 === null) return; y0 = null; p.classList.remove("drag"); p.style.removeProperty("--drag"); if (abs(d) > 40) pull(d < 0); });
}
/** Follow the address: a fabric, and perhaps the thing that wears it. The names of the earlier stations still lead here. */
const OLD = { pillow: "pillows", curtain: "curtains", rod: "all" };
function arrive(step) { const [, id, p] = location.hash.match(/^#(L\d{4})(?:-(\w+))?$/) || [], s = PLACES[OLD[p] || p] ? OLD[p] || p : "all", f = by.get(id); if (step) { if (s !== slot) go(s, "none"); if (f && f !== now && s !== "all") wear(f); return; } if (f) now = f; if (s !== "all") slot = s; }

/* ---- pace: the inner picture gets smaller when the device cannot follow ---- */
const pace = { a: [], hold: 0 };
function adapt(dt, drawn) { if (!drawn || Q.has("q")) { pace.a.length = 0; return; } pace.a.push(dt); if (pace.a.length < 24) return; const s = pace.a.slice().sort((a, b) => a - b)[14]; pace.a.length = 0; if (pace.hold-- > 0) return; const st = room.st; pace.easy = s < 1 / 72 ? (pace.easy || 0) + 1 : 0; if (s > 1 / 46 && st.scale > 0.52) { st.scale = max(0.52, st.scale * 0.84); pace.hold = 1; } else if (s > 1 / 40 && room.level > 0) { room.level--; st.scale = 0.9; pace.hold = 2; } else if (pace.easy > 5 && st.scale < 1 && (pace.up = (pace.up || 0) + 1) < 4) { st.scale = min(1, st.scale * 1.16); pace.easy = 0; pace.hold = 1; } else return; st.resize(room.W, room.H, room.level); room.force = true; }

async function start() {
  arrive(); texts(); listen(); if (!Q.has("flat")) try { await window.arriving; // a page that glides in from another one first arrives, then works
    const step = (n) => performance.mark("atelier " + n), S = $("#stage"), { Room } = await import("./room.js"); step("code"); const r = new Room($("#c"), FABRICS, PACK, (what, ...v) => tell[what]?.(...v), { quality: Q.has("q") ? +Q.get("q") : null, calm, still: Q.has("still") }); step("device"); const f = now.y === 2 ? by.get(START) : now, soon = r.cloth(f).catch(() => {}); await r.load((k) => S.style.setProperty("--k", k)); step("files"); room = window.atelier = r; const size = () => r.resize(S.clientWidth, S.clientHeight); if (slot !== "all") r.focus = slot; size(); new ResizeObserver(() => { cancelAnimationFrame(size.r); size.r = requestAnimationFrame(size); }).observe(S);
    look = outfit(f); await soon; await r.dress(look, { now: true }); await r.st.prepare(); step("shaders"); body.classList.add("ready"); places(); head(); picture(); run(); if (used || slot !== "all") $("#hint").classList.add("off"); return;
  } catch (e) { console.error(e); if (window.again?.(e)) return; room = null; }
  body.classList.add("nogl"); $("#hint").classList.add("off"); picture(); places();
}
function run() { let last = 0; const step = (t) => { const dt = min(0.05, last ? (t - last) / 1000 : 0.016); last = t; if (room) { const drawn = room.tick(dt); adapt(dt, drawn); requestAnimationFrame(step); } }; if (Q.has("still")) { window.film = (sec = 0) => { for (let i = 0, n = round(sec * 30); i < n; i++) room.tick(1 / 30); return room.tick(0); }; window.film(0); } else requestAnimationFrame(step); }
start();
