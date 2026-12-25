// Starts the keeper (sw.js) and lets it fetch what the visitor is likely to open next, while the visitor still reads.
const root = new URL("../", import.meta.url), start = document.body.hasAttribute("data-start"), saving = navigator.connection?.saveData, worker = navigator.serviceWorker;
let touched = false; for (const t of ["pointerdown", "keydown", "touchstart"]) addEventListener(t, () => { touched = true; }, { passive: true, capture: true });
export const keeper = !worker || !isSecureContext ? Promise.resolve(null) : new Promise((ok) => { const go = async () => { try {
  const had = !!worker.controller; worker.addEventListener("controllerchange", () => { if (had && start && !touched) location.reload(); }); // a newer demo has arrived and nobody has begun yet
  await worker.register(new URL("sw.js", root), { scope: root.pathname, updateViaCache: "none" }); const { active } = await worker.ready; if (active.state !== "activated") await new Promise((r) => active.addEventListener("statechange", () => active.state === "activated" && r())); ok(active);
} catch (e) { console.warn("nothing is kept on this device:", e); ok(null); } }; document.readyState === "complete" ? go() : addEventListener("load", go); });
export const warm = async (...sets) => { if (saving) return; const k = await keeper; k?.postMessage({ warm: sets }); };

if (start && !document.querySelector(".door")) { // the house is the start page: what it needs is kept, and a room is fetched when somebody reaches for it
  const asked = new Set(), want = (e) => { const s = /(residence|atelier|robes)\/index\.html/.exec(e.target.closest?.("a")?.href || "")?.[1]; if (s && !asked.has(s)) { asked.add(s); warm(s); } };
  addEventListener("load", () => setTimeout(warm, 2500, "start", "building", "floors")); for (const t of ["pointerover", "focusin", "touchstart"]) addEventListener(t, want, { passive: true });
} else if (start) { // the first door at once, another one as soon as it is the one in front
  const doors = [...document.querySelectorAll(".door[data-set]")], asked = new Set(), want = (d) => { const s = d.dataset.set; if (!asked.has(s)) { asked.add(s); warm(s); } };
  addEventListener("load", () => setTimeout(() => { warm("start"); want(doors[0]); const eye = new IntersectionObserver((l) => l.forEach((e) => { clearTimeout(e.target.wait); if (e.isIntersecting) e.target.wait = setTimeout(want, 1500, e.target); }), { threshold: 0.8 }); doors.forEach((d) => eye.observe(d)); }, 1200));
  for (const d of doors) for (const t of ["pointerenter", "focusin", "touchstart"]) d.addEventListener(t, () => want(d), { passive: true });
} else { const room = (/\/(building|residence|atelier|robes)\//.exec(location.pathname) || [])[1]; if (room) setTimeout(warm, 6000, "start", room, room + "+"); } // in a room: what its later steps need
