// Use only the public stock lines assigned to the room, excluding views through doors.
import { ORDER } from "./pieces.js";

export const rooms = {
  living: { ru: "Гостиная", en: "Living room" },
};
const stills = window.VIEWS.stills;
export const roomOf = new Map();
for (const [key, room] of Object.entries(rooms)) {
  const marks = stills[key].marks.filter(m => m.r === key && window.STOCK[m.l]);
  room.ids = key === "living" ? ORDER : [...new Set(marks.map(m => m.l))];
  room.ids.forEach(q => roomOf.set(q, key));
}
// Small arrangements drawn from the actual rooms. Put a companion first,
// then fill remaining places from the same room if a line disappears.
const arrangements = [
  ["F3-006", "F3-007", "F3-002", "F3-010"],
  ["F3-005", "F3-014", "L1295", "L1332"],
  ["L1313", "F3-006", "F3-010", "F3-002"],
  ["L1208", "F3-065", "L1312", "L1263"],
  ["F3-001", "F3-021", "F3-081", "L1298"],
  ["L1316", "L1317", "L1203", "F3-081"],
  ["F3-049", "F3-008", "F3-033", "L1322"],
  ["F3-018", "F3-016", "L1294", "F3-049"],
  ["F4-062", "L1013", "F4-061", "F3-063"],
  ["F3-035", "L1262", "L1338", "F4-062"],
  ["L1205", "L1206", "L0881", "L1315"],
];
export function companions(id) {
  const set = arrangements.find(ids => ids.includes(id)) || [];
  return [...new Set([...set, ...room.ids])].filter(q => q !== id && room.ids.includes(q)).slice(0, 3);
}

const query = new URLSearchParams(location.search);
export const current = roomOf.get(query.get("piece") || location.hash.slice(1)) ||
  (Object.hasOwn(rooms, query.get("room")) ? query.get("room") : "living");
export const room = rooms[current];
export const living = current === "living";
export const thumb = q => roomOf.get(q) === "living" ? `w/thumb-${q}.webp` : `../house/p/${q}.webp`;
export const interior = (key, dusk = false) => `../house/r/${key}${dusk ? "-dusk" : ""}.webp`;
export function roomURL(key, lang, q = "") {
  const url = new URL(location.href);
  url.search = "";
  if (key !== "living") url.searchParams.set("room", key);
  if (query.has("flat")) url.searchParams.set("flat", "");
  url.searchParams.set("lang", lang);
  url.hash = q;
  return url.href;
}

// The other rooms have day and evening renders. Keep the whole composition
// accessible by panning, even on a phone where a centre crop loses the edges.
export async function mountStill(frame, img, marks) {
  const fallback = living && (0, {"file":"still-wide.webp","size":[1600,900],"marks":{"F3-006":[0.5715,0.5921],"F3-005":[0.219,0.6225],"F3-014":[0.3776,0.6942],"F3-010":[0.4618,0.4635],"F3-007":[0.5703,0.7883],"F3-002":[0.4535,0.6119],"L1295":[0.5198,0.7236],"L1332":[0.137,0.3561],"L1313":[0.5331,0.3901]}});
  let positions;
  function project() {
    const r = img.getBoundingClientRect(), clip = frame.getBoundingClientRect();
    for (const [q, button] of marks) {
      const [u, v] = positions[q];
      const x = r.left + u * r.width, y = r.top + v * r.height;
      button.classList.toggle("in", x >= clip.left && x <= clip.right && y >= clip.top && y <= clip.bottom);
      const px = Math.max(clip.left + 15, Math.min(x, clip.right - 15));
      const py = Math.max(clip.top + 15, Math.min(y, clip.bottom - 15));
      button.style.transform = `translate(${px}px,${py}px)`;
      limitTag(button, px, py);
    }
  }
  function resize() {
    const w = frame.clientWidth, h = frame.clientHeight;
    img.style.width = Math.max(w, h * 16 / 9) + "px";
    img.style.height = Math.max(h, w * 9 / 16) + "px";
    frame.scrollLeft = (img.offsetWidth - w) / 2;
    frame.scrollTop = (img.offsetHeight - h) * .6;
    project();
  }
  function light(dusk) {
    const view = stills[current + (dusk ? "-dusk" : "")];
    positions = fallback ? fallback.marks :
      Object.fromEntries(view.marks.filter(m => m.r === current).map(m => [m.l, [m.x, m.y]]));
    img.src = fallback ? "w/" + fallback.file : interior(current, dusk);
    project();
  }
  img.draggable = false;
  if (fallback) { let n = 0; img.style.background = "url(data:image/webp;base64,UklGRjQCAABXRUJQVlA4ICgCAADwCwCdASpAACQAPrVMmUmnJKIhMBqsAOAWiWUAwcRW6XzYkrKeYlS1yJZle1YTgjKtbKmHCz1ryQm1wsyfCj35boGxGVU8LIWFTzeNKzvS8Tqd/tEDkpfWEZYNQd0okqnIYLIs/xHewAD9uA7OKCacKJmWZo7kJHPPODxZ7fnlDEbDvLvhpgv5HuK7FdELr2R4IKL+4ANh0PcOCNrvewkTmL9Z9yvNH8ckAlZ5mq+S+LIu4tshW6eMvy/vLduwGYjoEW0WH/D4SbzeLLdiivSWWUzzIVCXxRO9+ZFt81JRZ3Uv6Xni0kAiIOO+HalJI4U2CWBWZ1AVjqdVbTS+vbuvu5az9Onpq4/sPD4AO58iL1G/bFRD9S5Wlzuj06gPW77KAc3sjt1baEuJoFILGQ6oiDFS+NnpwyXx0TXTLbkxUl3OMRtQ2onNlUBp2U9ZDgrP9gfLBJ0m9dk1tk4BkX+2oHYw6g1ewWOuUTy/AepgZLvNhoY+VQZWcvh+qk634mEekV9eoLNYg5AZZat76qNLN7eP9Etb1/4vmsewJQYZl7PsRUdeucPLknJQmuPG9d4Rtt1FhAyCJmFhFZIPTAVMWvZjmZIxkENY5RoPiTXmdjz0vX7Z+eKvXI3r1oJFuztKW8orG4qu0d6D3n2Qvc7D/zODgvnbcGFN8M24X4YzdRD+RcPxMckt23jkNLeuczLs/DAIZPGZphCc4oR2MRjNu2MoCEmMAAA=) 50% / 100% 100%"; img.addEventListener("error", () => { if (n++ < 8) setTimeout(() => { img.src = "w/" + fallback.file + "?" + n; }, 700 * n); }); }
  frame.append(img);
  light(false);
  resize();
  new ResizeObserver(resize).observe(frame);
  frame.addEventListener("scroll", project);
  frame.addEventListener("pointerdown", e => {
    if (e.pointerType === "mouse" && !e.button) frame.setPointerCapture(e.pointerId);
  });
  frame.addEventListener("pointermove", e => {
    if (frame.hasPointerCapture(e.pointerId) && e.pointerType === "mouse") frame.scrollBy(-e.movementX, -e.movementY);
  });
  // From the gallery a visitor may choose a piece outside the present crop.
  function reveal(q) {
    const [u, v] = positions[q];
    const x = u * img.offsetWidth, y = v * img.offsetHeight;
    if (x < frame.scrollLeft + 24 || x > frame.scrollLeft + frame.clientWidth - 24)
      frame.scrollLeft = x - frame.clientWidth / 2;
    if (y < frame.scrollTop + 24 || y > frame.scrollTop + frame.clientHeight - 24)
      frame.scrollTop = y - frame.clientHeight / 2;
    project();
  }
  return { light, reveal };
}

export function limitTag(button, x, y) {
  const half = Math.min(163, innerWidth / 2 - 12);
  const shift = Math.max(half + 12 - x, Math.min(0, innerWidth - half - 12 - x));
  button.style.setProperty("--shift", shift.toFixed(1) + "px");
  button.classList.toggle("below", y < 222);
}
