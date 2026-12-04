import * as THREE from "three";
import { unitPlacementMatrix } from "./unit-transforms.js";

export function treeSlotMatrix(transform) {
  const p=transform.matrix, scale=(transform.flags&1)?transform.unknown:1;
  if(!Array.isArray(p)||p.length!==12||!p.every(Number.isFinite)||!Number.isFinite(scale)||scale<=0)
    throw Error("Invalid original tree slot transform");
  return new THREE.Matrix4().set(p[0]*scale,p[3]*scale,p[6]*scale,p[9],
    p[1]*scale,p[4]*scale,p[7]*scale,p[10],p[2]*scale,p[5]*scale,p[8]*scale,p[11],0,0,0,1);
}

export function treeInstances(city, definitions, terrain) {
  const byModel=new Map();
  for(const lot of city.lots){
    const groups=definitions.assets[lot.asset];
    if(!lot.grown||lot.abandoned||!groups)continue;
    const asset=city.asset(lot), world=new THREE.Matrix4().makeRotationZ(lot.angle||0);
    world.setPosition(lot.x,lot.y,(terrain?.height(lot.x,lot.y)||0)+.15);
    world.multiply(unitPlacementMatrix(asset));
    for(const group of groups){
      if(group.initialBin.amount!==group.initialBin.capacity||group.initialBin.amount<Math.max(...group.slots)+1||group.transforms.length!==group.slots.length)
        throw Error("Unsupported partial native tree population");
      if(!byModel.has(group.model))byModel.set(group.model,[]);
      for(const transform of group.transforms)
        byModel.get(group.model).push(world.clone().multiply(treeSlotMatrix(transform)));
    }
  }
  return byModel;
}

