// IDs verified against the installed SimCity_Game UI constants.
// These are bootstrap fields, not a replacement for native depletion rules.
export const RESOURCE_MAPS = Object.freeze({
  4: { id: "0f92dc56", name: "Water table", color: "#168dff" },
  5: { id: "d779c976", name: "Coal deposits", color: "#b9a1dc" },
  6: { id: "d74af22b", name: "Ore deposits", color: "#e5a46a" },
  7: { id: "76d10ff2", name: "Oil reservoir", color: "#dbce58" },
  8: { id: "5b9db0f3", name: "Wind field", color: "#74ebd5" },
});
export const MAP_MODE_COUNT = 9;

export function decodeResourceMap(buffer, size) {
  if (!Number.isInteger(size) || size < 1 || size > 2048 ||
      buffer.byteLength !== size * size * 4)
    throw Error("Invalid original resource map dimensions");
  const view = new DataView(buffer), values = new Int32Array(size * size);
  let maximum = 0, minimum = Infinity;
  for (let i = 0; i < values.length; i++) {
    const value = view.getInt32(i * 4, true);
    values[i] = value;
    maximum = Math.max(maximum, value);
    minimum = Math.min(minimum, value);
  }
  // A display scale only. Retain signed native values without modification.
  const pixels = new Uint8Array(values.length);
  if (maximum > 0)
    for (let i = 0; i < values.length; i++)
      pixels[i] = Math.round(Math.max(0, values[i]) / maximum * 255);
  return { values, pixels, minimum, maximum, size };
}

export function resourceMapLoader(layout, fetchBuffer) {
  const cache = new Map();
  return function load(mode) {
    const definition = RESOURCE_MAPS[mode];
    if (!definition) throw Error("Unknown original resource map");
    if (!cache.has(mode)) {
      const descriptor = layout.site.maps.find(m => m.id === definition.id);
      if (!descriptor) throw Error("Original resource field unavailable for this city");
      const pending = Promise.resolve().then(() => fetchBuffer(descriptor.file))
        .then(buffer => decodeResourceMap(buffer, descriptor.size))
        .catch(error => { cache.delete(mode); throw error; });
      cache.set(mode, pending);
    }
    return cache.get(mode);
  };
}
