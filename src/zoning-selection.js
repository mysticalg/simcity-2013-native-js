// Installed 10.3.4.0: 007e25c0 and the candidate loop at 007e2d20.
// The caller supplies the native spatial-query result in its original order.
// This does not generate parcels or replace the missing road/spline query.
const uint32 = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
const int32 = n => Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff;
const f = Math.fround;
const MAX_FLOAT = f(3.4028234663852886e38);

function validateTool(tool) {
  if (!int32(tool?.mode) || !Array.isArray(tool.pathTypeMask) ||
      tool.pathTypeMask.length !== 8 || !tool.pathTypeMask.every(uint32))
    throw Error('Expected native zoning mode and eight path-type mask words');
}

function eligible(candidate, tool) {
  if (!candidate || !Number.isInteger(candidate.blockedByte) ||
      candidate.blockedByte < 0 || candidate.blockedByte > 255 ||
      !int32(candidate.field10) || !uint32(candidate.pathType))
    throw Error('Invalid native zoning candidate');
  if (candidate.blockedByte !== 0) return false;
  // Keep the raw +0x10 sentinel check. Its full object meaning is unresolved;
  // calling it proof of a usable road connection would reverse this branch.
  if (tool.mode !== 1 && candidate.field10 !== -1) return false;
  const type = candidate.pathType;
  return type < 256 && (tool.pathTypeMask[type >>> 5] & (1 << (type & 31))) !== 0;
}

export function nativeZoningCandidateEligible(candidate, tool) {
  validateTool(tool);
  return eligible(candidate, tool);
}

export function selectNativeZoningCandidate(point, candidates, tool) {
  validateTool(tool);
  if (!Array.isArray(candidates) || !Number.isFinite(point?.x) ||
      !Number.isFinite(point?.y) || !Number.isFinite(f(point.x)) || !Number.isFinite(f(point.y)))
    throw Error('Invalid native zoning selection query');
  const x = f(point.x), y = f(point.y);
  let selected = null, bestDistanceSquared = MAX_FLOAT;
  for (const candidate of candidates) {
    if (candidate === null) continue; // Unresolved native object handle.
    if (!eligible(candidate, tool)) continue;
    if (!Number.isFinite(candidate.center?.x) || !Number.isFinite(candidate.center?.y) ||
        !Number.isFinite(f(candidate.center.x)) || !Number.isFinite(f(candidate.center.y)))
      throw Error('Invalid native zoning candidate center');
    const dx = f(x - f(candidate.center.x)), dy = f(y - f(candidate.center.y));
    const distanceSquared = f(f(dy * dy) + f(dx * dx));
    // COMISS/JBE keeps the first candidate on a tie; no invented snap radius.
    if (distanceSquared < bestDistanceSquared) {
      selected = candidate;
      bestDistanceSquared = distanceSquared;
    }
  }
  return selected;
}
