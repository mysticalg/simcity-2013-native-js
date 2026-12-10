// 0061E490 appends one 12-byte cache record beside each periodic rule index.
// These three signed words are distinct from the seven-word rule clock.
export function nativeInitialUnitRuleCountCache() {
  return [0, -1, -1];
}
