import {nativeComposeUnitEntryFrames,nativeAssignUnitEntryFrame} from './unit-entry-frame.js';
import {unitPlacementOrigin,unitPlacementAxes} from './unit-placement-runtime.js';
const f=Math.fround,finite=n=>Number.isFinite(n)&&Number.isFinite(f(n));

//007e4de0→004324b0→00428d70→004bb9d0, for the actual single full-matrix
//0DB7FB17 declaration present in all18 supported residential assets. The
//source forces uniform scale1 and flattens its rotation to the XY plane.
//No absent/default placement or unsupported compact Transform is invented.
export function nativeUnitPlacementFrame(property,{origin=unitPlacementOrigin,axes=unitPlacementAxes}={}){
 if(!Array.isArray(origin)||origin.length!==3||!origin.every(finite)||!Array.isArray(axes)||axes.length!==9||!axes.every(finite))throw Error('Original captured Unit placement constructor values required');
 const output={flags:0,revision:0,position:origin.map(f),scale:1,axes:axes.map(f)};
 if(property!==null){
  if(property?.flags!==14||!Array.isArray(property.matrix)||property.matrix.length!==12||!property.matrix.every(finite))throw Error('Original full-matrix Unit placement property required');
  const p=property.matrix.map(f);nativeAssignUnitEntryFrame(output,{flags:14,revision:0,position:p.slice(9),scale:1,axes:p.slice(0,9)});
 }
 output.scale=1;output.revision=(output.revision+1)&65535;output.axes=[output.axes[0],output.axes[1],0,output.axes[3],output.axes[4],0,0,0,1];output.revision=(output.revision+1)&65535;output.flags|=2;return output;
}
export function nativeCityLotPlacementFrame(asset){
 const rows=asset?.placement;
 if(!Array.isArray(rows)||rows.length!==1||rows[0]?.flags!==14||!Array.isArray(rows[0].matrix)||rows[0].matrix.length!==12||!rows[0].matrix.every(finite))throw Error('Original single full-matrix residential placement declaration required');
 return nativeUnitPlacementFrame(rows[0]);
}

//Bridge the actual saved City lot pose and terrain height into original
//Unit-frame arithmetic. Unit local→world is lotWorld*P, the same ordering
//used by the rendered asset. Original entry-frame code later removes P.
export function nativeCityLotUnitFrame(lot,asset,height){
 if(![lot?.x,lot?.y,lot?.angle,height].every(finite))throw Error('Actual City lot position, yaw and terrain height required');
 const angle=f(lot.angle),c=f(Math.cos(angle)),s=f(Math.sin(angle)),world={flags:6,revision:0,position:[f(lot.x),f(lot.y),f(height)],scale:1,axes:[c,s,0,f(-s),c,0,0,0,1]};
 return nativeComposeUnitEntryFrames(world,nativeCityLotPlacementFrame(asset));
}

export function nativeCityLotFrameProvider(catalog,heightAt){
 if(!Array.isArray(catalog)||typeof heightAt!=='function')throw Error('Actual City asset catalogue and terrain height owner required');
 const assets=new Map(catalog.map(asset=>[asset.id,asset]));
 return(lot,record)=>{const asset=assets.get(lot?.asset);if(!asset||record?.asset!==lot.asset)throw Error('Actual current residential asset/lot owner required');return nativeCityLotUnitFrame(lot,asset,heightAt(lot.x,lot.y));};
}
