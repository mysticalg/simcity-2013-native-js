import {nativeObserveTransactionSceneStart} from './transaction-scene-start.js';
const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;

// Headless original graphics-owner branch. Unit graphics instances and their
// spawn children have NOT been registered merely because a browser lot mesh
// exists. Actual absence from this owned map follows83CD80's early return;
// it does not assert that the installed Unit has no authored spawn effects.
export class NativeWorkerGraphics{
 constructor(core,random){
  if(!Array.isArray(core?.observers)||!word(random?.word))throw Error('Actual core graphics observers and shared scene random state required');
  this.core=core;this.random=random;this.units=new Map();this.events=new Map();this.appearances=new Map();this.subobjects=new Map();
  // The optional native core height interface remains unregistered. Its
  // height-scale constructor therefore retains its original scalar1 values.
  this.heightInterface=null;
  this.sceneCore={isReady:()=>this.heightInterface!==null,
   getValue:identity=>{if(this.heightInterface===null)throw Error('Original core height interface is unregistered');return this.heightInterface.getValue(identity);}};
 }
 bindWorld(world){
  if(this.world||world?.core!==this.core||world.random!==this.random)throw Error('One actual worker graphics world required');
  this.world=world;
  this.core.observers.push((transaction,id)=>{
   //00689B00 observes every registered transaction before handler startup.
   //Construction starts as Signal with a genuine Vehicle prototype, then
   //forwards that SAME transaction to Vehicle. Filtering by its first
   //handler would permanently omit the original visual row and its RNG draw.
   nativeObserveTransactionSceneStart({rows:world.visualRows,random:this.random},transaction,id,{
    appearanceForEntry:entry=>{if(world.coreEntries)return world.coreEntries.appearanceForEntry(entry);if(entry<0||entry>=world.entryKeys.length)throw Error('Actual registered Vehicle appearance entry required');return entry;},
    setAppearance:(id,appearance)=>this.appearances.set(id,appearance),
    initializeVisualEvent:(id,event)=>this.events.set(id,[event]),
    initializeSubobjects:(entry,id)=>this.subobjects.set(id,new Map()),
   });
  });
 }
 unitForIndex(slot,reference){
  if(!index(slot)||!Array.isArray(reference)||reference.length!==2||!reference.every(word))throw Error('Actual Unit graphics lifetime reference required');
  const unit=this.units.get(slot);
  return unit&&unit.reference[0]===reference[0]&&unit.reference[1]===reference[1]?unit:null;
 }
 consumeSpawnPose(unit,sink){
  if(!unit||!word(sink)||!Array.isArray(unit.children))throw Error('Original registered Unit graphics children required');
  if(unit.children.length)throw Error('Original registered graphics spawn-child consumption is not yet integrated');
  return null; //7B70B0's genuine empty-registry traversal.
 }
 notifySink(id,sink){
  if(!index(id)||!Number.isInteger(sink))throw Error('Original transaction graphics sink notification required');
  //6804A0's optional graphics interfaces are unregistered in this headless
  // owner. The actual Vehicle world still owns its source sink notification.
  if(this.subobjects.get(id)?.size)throw Error('Original registered sink graphics effects are not yet integrated');
 }
 removeTransaction(id){this.events.delete(id);this.appearances.delete(id);this.subobjects.delete(id);}
}
