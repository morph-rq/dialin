// The carpet planner and the fabric wall wear the colours of whichever look opened them: scale.html#evening
(() => {
  const LOOKS = ["model", "evening", "section"], get = (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
  const asked = location.hash.slice(1), look = LOOKS.includes(asked) ? asked : LOOKS.includes(get("dialin-look")) ? get("dialin-look") : "model";
  set("dialin-look", look); document.documentElement.dataset.look = look;
  let lang = "ru"; try { lang = JSON.parse(get("dialin-lang")) === "en" ? "en" : "ru"; } catch { /* keep Russian */ }
  const say = (ru, en) => (lang === "en" ? en : ru), page = document.currentScript.dataset.page, ink = look === "evening" ? "light" : "gold";
  let kept = []; try { kept = JSON.parse(get("dialin-pick")) || []; } catch { /* start empty */ }
  const count = () => { const b = document.querySelector("[data-count]"); if (b) b.textContent = kept.length || ""; };
  // the same selection as in the house: carpets by their line in the list, fabrics by "cloth:" and the article
  const has = (id) => kept.includes(id), toggle = (id) => { kept = has(id) ? kept.filter((k) => k !== id) : [...kept, id]; set("dialin-pick", JSON.stringify(kept)); count(); };
  KIT.setLang(lang); window.LOOK = { look, lang, say, has, toggle };
  document.querySelectorAll("[data-ru]").forEach((e) => { e.textContent = e.dataset[lang]; });
  document.querySelectorAll("[data-ru-label]").forEach((e) => { e.setAttribute("aria-label", lang === "en" ? e.dataset.enLabel : e.dataset.ruLabel); });
  const { el } = KIT, link = (href, text, on) => el("a", { href, "aria-current": on ? "page" : null }, text);
  const tongue = (l, text) => el("button", { class: "tongue", "aria-pressed": String(l === lang), onclick: () => { set("dialin-lang", JSON.stringify(l)); location.reload(); } }, text);
  const head = document.querySelector("header"); // the planner brings its own head (top.css); the older fabric page still gets one here
  if (head.querySelector(".links")) for (const b of head.querySelectorAll("[data-lang]")) { b.setAttribute("aria-pressed", String(b.dataset.lang === lang)); b.addEventListener("click", () => { set("dialin-lang", JSON.stringify(b.dataset.lang)); location.reload(); }); }
  else head.append(
    el("a", { class: "logo", href: `index.html`, "aria-label": "Dialin" }, el("img", { src: `logo/mark-${ink}.svg`, alt: "", width: 33, height: 46 }), el("img", { src: `logo/wordmark-${ink}.svg`, alt: "Dialin", width: 111, height: 36 })),
    el("nav", {}, link(`index.html`, say("Дом", "House")), link(`scale.html#${look}`, say("Ковры", "Carpets"), page === "scale"), link(`atelier/index.html`, say("Ткани", "Fabrics"), page === "cloth")),
    el("div", { class: "tools" }, tongue("ru", "Рус"), tongue("en", "Eng"), el("a", { class: "kept", href: `selection.html` }, say("Подборка", "Selection"), " ", el("b", { "data-count": "" }))));
  count(); if (!head.classList.contains("top")) phoneMenu(head);
})();
