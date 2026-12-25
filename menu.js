// On a phone the header keeps the logo and the selection; pages and languages move into this menu.
window.phoneMenu = (head) => {
  const make = (tag, attrs, ...kids) => { const e = document.createElement(tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
  const copy = (from, cls) => { const b = make("button", { class: cls }, from.textContent); for (const k of ["ru", "en"]) if (from.dataset[k]) b.dataset[k] = from.dataset[k]; if (from.getAttribute("aria-pressed")) b.setAttribute("aria-pressed", from.getAttribute("aria-pressed")); b.addEventListener("click", () => { d.close(); from.click(); }); return b; };
  const d = make("dialog", { id: "menu", closedby: "any", "aria-label": "Меню / Menu" });
  d.append(...[...head.querySelectorAll("nav > *")].map((a) => copy(a, "go")), make("div", {}, ...[...head.querySelectorAll(".tools [data-lang], .tools .tongue")].map((a) => copy(a, "tongue"))));
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
  const open = make("button", { class: "menu-open", "aria-haspopup": "dialog", "data-ru": "Меню", "data-en": "Menu" }, document.documentElement.lang === "en" ? "Menu" : "Меню");
  open.addEventListener("click", () => { d.querySelectorAll(".tongue").forEach((b, i) => b.setAttribute("aria-pressed", head.querySelectorAll(".tools [data-lang], .tools .tongue")[i].getAttribute("aria-pressed"))); d.showModal(); });
  head.querySelector(".tools").append(open); document.body.append(d);
  document.head.append(make("style", {}, `.menu-open{display:none}
@media (max-width:760px){header nav{display:none!important}.tools [data-lang],.tools .tongue{display:none}.menu-open{display:block;min-width:44px;padding:12px 6px!important;color:inherit}}
dialog#menu{border:0;margin:0;width:100vw;max-width:none;padding:22px 20px 28px;background:var(--panel,var(--paper));color:var(--ink)}
dialog#menu::backdrop{background:rgb(22 18 12/.5)}
dialog#menu .go{display:block;width:100%;padding:12px 0;font:var(--thin,300) 30px/1.2 var(--display);text-align:left}
dialog#menu div{display:flex;gap:22px;margin-top:14px}
dialog#menu .tongue{padding:12px 0;min-width:44px;color:var(--soft)}
dialog#menu [aria-pressed=true]{color:var(--ink);text-decoration:underline;text-underline-offset:6px}`));
};
