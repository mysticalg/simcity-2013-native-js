import { Matrix4 } from "three";

// Native P maps model/unit local coordinates to lot coordinates. Placement
// discards uniform scale and flattens its rotation to yaw (readPlacementTransform).
export function unitPlacementMatrix(asset) {
  const transform = Array.isArray(asset.placement) ? asset.placement[0] : asset.placement;
  if (!transform) return new Matrix4();
  const p = transform.matrix;
  if (!Array.isArray(p) || p.length !== 12 || !p.every(Number.isFinite))
    throw Error("Invalid original unit placement transform");
  return new Matrix4().set(p[0],p[3],0,p[9], p[1],p[4],0,p[10],
    0,0,1,p[11], 0,0,0,1);
}

// Visual projection only. Native inventories, connection notifications and
// scheduling belong to the separate unit simulation and are not merged here.
export function secondaryVisuals(root, catalog, runtime) {
  if (runtime?.format !== 1 || !runtime.assets) throw Error("Missing native secondary visual table");
  const byID = new Map(catalog.map(asset => [asset.id,asset])), result = [];
  function visit(asset, parentMatrix, ancestors) {
    if (ancestors.has(asset.id) || ancestors.size >= 8 || result.length >= 32)
      throw Error("Cyclic or excessive secondary visual assembly");
    const chain = new Set(ancestors).add(asset.id);
    for (const child of runtime.assets[asset.id] ?? []) {
      const definition = byID.get(child.asset);
      if (!definition || child.chance !== 1 || child.rotation !== null ||
          !Array.isArray(child.offset) || child.offset.length !== 3 ||
          !child.offset.every(Number.isFinite) || !Number.isFinite(child.angle))
        throw Error("Unsupported original secondary visual transform");
      const relative = new Matrix4().makeRotationZ(child.angle * Math.PI / 180);
      relative.setPosition(...child.offset);
      const matrix = parentMatrix.clone().multiply(relative);
      result.push({ asset:child.asset, matrix:matrix.toArray(), connected:child.connected });
      // Child transforms are already in unit coordinates: do not apply child P twice.
      visit(definition,matrix,chain);
    }
  }
  visit(root,unitPlacementMatrix(root),new Set());
  return result;
}
