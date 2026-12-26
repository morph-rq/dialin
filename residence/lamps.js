// Lamps that are switched by hand. The light of every lamp was worked out by itself (residence/rooms/living.py), so it can be added
// and taken away. A lamp warms up like a wire, and its light runs out from it into the room; when it goes out, the dark does the same.
const { exp, min, max } = Math;
const WARM = [1.24, 0.98, 0.6], EMBER = [2.1, 0.62, 0.1]; // the same brightness: a burning lamp, and one that has just been switched on

export class Lamp {
  /** id: the piece; at: its bulb, metres; k: how strong it is beside the room's other light. n: its place among the three the surfaces know. */
  constructor({ id, at, k = 1, tint = WARM }, n, U) { Object.assign(this, { id, at, k, tint, n, U, on: false, level: 0, was: 0, from: 0, r: 99, t: 9, wait: 0, next: null }); U.uLampAt.value[n].set(...at, 99); }
  get busy() { return this.next != null || this.r < 40; }
  /** On or off; after: seconds to wait. */
  press(on = !(this.next ?? this.on), after = 0) { if (after > 0) { this.next = on; this.wait = after; return on; } this.next = null; if (on === this.on) return on; this.on = on; this.from = this.level; this.was = this.r > 6 ? this.level : this.was; this.t = 0; this.r = 0; return on; }
  /** eve: 0 day .. 1 evening. The film is exposed longer in the evening, so by day the same lamp looks weaker. */
  step(dt, eve) {
    if (this.next != null && (this.wait -= dt) <= 0) this.press(this.next); const moving = this.r < 40; this.t += dt;
    if (moving) { const t = this.t; this.level = this.on ? this.from + (1 - this.from) * min(1, 1.012 * (1 - exp(-t / 0.17))) : this.from * exp(-t / 0.085); this.r += dt * (7 + this.r * 3.4); if (this.r >= 40) { this.level = this.on ? 1 : 0; this.was = this.level; } }
    const gain = this.k * (0.62 + (1.75 - 0.62) * eve), hot = this.on ? exp(-this.t / 0.3) * 0.8 : min(1, this.t / 0.12), set = (v, l) => v.set(...this.tint.map((c, i) => (c * (1 - hot) + EMBER[i] * hot) * l * gain));
    this.U.uLampAt.value[this.n].w = this.r; set(this.U.uLampNow.value[this.n], this.level); const h = moving ? 0 : 1; this.U.uLampWas.value[this.n].set(...this.tint.map((c) => c * (h ? this.level : this.was) * gain)); if (h) this.U.uLampNow.value[this.n].copy(this.U.uLampWas.value[this.n]);
    return this.busy || moving;
  }
  /** How bright the shade and the bulb themselves are, as the surfaces want it. */
  burn(eve) { return this.level * max(0.75, 1.75 * eve); }
}
