import { Matrix4 } from "three";
export const INTERCHANGE_UNIT=0x30360939;

// Serialized bootstrap axes are columns. Keep original elevation (relative to
// the region sea datum), scale and full rotation; never drape this bridge mesh.
export function interchangeMatrix(unit,seaZ) {
  const r=unit.rotation,p=unit.position,s=unit.scale;
  if(unit.id!==INTERCHANGE_UNIT||!Array.isArray(r)||r.length!==9||!r.every(Number.isFinite)||
      !Array.isArray(p)||p.length!==3||!p.every(Number.isFinite)||!Number.isFinite(s)||s<=0||!Number.isFinite(seaZ))
    throw Error("Invalid original interchange transform");
  return new Matrix4().set(r[0]*s,r[3]*s,r[6]*s,p[0],
    r[1]*s,r[4]*s,r[7]*s,p[1],r[2]*s,r[5]*s,r[8]*s,p[2]-seaZ,0,0,0,1);
}
