export function mergeSnapshot(snapshot, previous) {
  if (!snapshot.state || snapshot.state.roads) return snapshot;
  if (!previous?.state || previous.layoutKey !== snapshot.layoutKey)
    throw Error("Missing city layout");
  const { lotStates, ...state } = snapshot.state;
  if (lotStates.length !== previous.state.lots.length)
    throw Error("City layout changed without replacement");
  const updates = new Map(lotStates.map((l) => [l.id, l]));
  return {
    ...snapshot,
    state: {
      ...state,
      roads: previous.state.roads,
      lots: previous.state.lots.map((l) => {
        if (!updates.has(l.id)) throw Error("Unknown city lot");
        return { ...l, ...updates.get(l.id) };
      }),
    },
  };
}
