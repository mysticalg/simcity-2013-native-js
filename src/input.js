export const deadzone = (value, zone = 0.18) =>
  Math.abs(value) <= zone
    ? 0
    : (Math.sign(value) * (Math.abs(value) - zone)) / (1 - zone);
export class PadInput {
  constructor() {
    this.index = null;
    this.previous = [];
    this.name = "";
  }
  sample(pads) {
    let pad = this.index === null ? null : pads[this.index];
    if (!pad?.connected) {
      pad = Array.from(pads).find((p) => p?.connected);
      this.previous = [];
      this.index = pad?.index ?? null;
    }
    if (!pad) {
      this.name = "";
      return null;
    }
    this.name = pad.id;
    const down = pad.buttons.map((b) => !!b.pressed);
    const pressed = down.map((v, i) => v && !this.previous[i]);
    this.previous = down;
    return {
      axes: [0, 1, 2, 3].map((i) => deadzone(pad.axes[i] || 0)),
      down,
      pressed,
      id: pad.id,
    };
  }
}
