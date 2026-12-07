import * as THREE from 'three';
import {OriginalVehicleInstances} from './vehicle-instances.js';
import {nativeSelectIndexedVehicleModel,nativeVehiclePaintParameters,nativeVehicleAppearanceSelection} from './vehicle-appearance-selection.js';
const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n));

// Rendering consumer for already-owned genuine native actor outputs. This
// creates no journeys or actors, and derives no missing matrix or paint byte.
// The caller must supply native transform flags/position and the corresponding
// Three.js matrix from its actual scene transform owner. 0083c940 display
// position alone is not a complete matrix/pivot/orientation implementation.
export class OriginalVehicleAppearanceBatches{
 constructor(catalog,models,materials,capacity=512,onChange=()=>{}){
  this.appearance=nativeVehicleAppearanceSelection(catalog);
  if(!Array.isArray(models)||!Array.isArray(materials)||models.length!==this.appearance.modelCount||materials.length!==models.length||!Number.isInteger(capacity)||capacity<1||capacity>8192||typeof onChange!=='function')throw Error('Original vehicle model-table batches required');
  this.capacity=capacity;this.disposed=false;this.group=new THREE.Group();this.group.name='Original vehicle appearance LOD batches';this.batches=[];
  try{for(let i=0;i<models.length;i++){const batch=new OriginalVehicleInstances(models[i],materials[i],capacity,onChange);this.batches.push(batch);this.group.add(batch.group);}}catch(error){for(const batch of this.batches)batch.dispose();throw error;}
 }
 update(records,camera,scales){
  if(this.disposed)throw Error('Original vehicle appearance batches were disposed');
  if(!Array.isArray(records)||records.length>this.capacity)throw Error('Original vehicle actor-output capacity exceeded');
  const buckets=Array.from({length:this.batches.length},()=>[]);
  // Preflight every output before mutating any GPU batch, including when a
  // later actor changes model or the earlier batch would otherwise be cleared.
  for(const record of records){
   const matrix=record?.matrix;if(!(Array.isArray(matrix)||ArrayBuffer.isView(matrix))||matrix.length!==16||!Array.from(matrix).every(finite))throw Error('Original vehicle scene matrix output required');
   const misc=nativeVehiclePaintParameters(record.paintByte,record.vehiclePredicate),model=nativeSelectIndexedVehicleModel(this.appearance,record.frame,camera,scales);
   if(model!==null)buckets[model].push({matrix,paintCoordinate:misc[0]});
  }
  let changed=false;for(let i=0;i<this.batches.length;i++)changed=this.batches[i].update(buckets[i])||changed;return changed;
 }
 dispose(){if(this.disposed)return;for(const batch of this.batches)batch.dispose();this.group.clear();this.disposed=true;}
}
