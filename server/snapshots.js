import { createHash } from "node:crypto";
export function encodeSnapshot(state, knownLayout) {
  if (!state) return { state: null };
  const shape = JSON.stringify([
    state.roads,
    state.lots.map((l) => [
      l.id,
      l.x,
      l.y,
      l.w,
      l.h,
      l.angle,
      l.category,
      l.asset,
    ]),
  ]);
  const layoutKey = createHash("sha256")
    .update(shape)
    .digest("hex")
    .slice(0, 24);
  if (knownLayout !== layoutKey) return { state, layoutKey };
  const { roads, lots, ...rest } = state;
  return {
    layoutKey,
    state: {
      ...rest,
      lotStates: lots.map((l) => ({
        id: l.id,
        age: l.age,
        occupancy: l.occupancy,
        grown: l.grown,
        abandoned: l.abandoned,
        ...(l.growthProgress!==undefined?{growthProgress:l.growthProgress}:{}),
        ...(l.unitControls ? {unitControls:l.unitControls} : {}),
      })),
    },
  };
}
