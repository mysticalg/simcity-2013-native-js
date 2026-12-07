import {Matrix4,Quaternion,Vector3,Matrix3} from 'three';
const finite=Number.isFinite;
// Original LocRot channel values and hierarchy/skin binding. Browser quaternion
// interpolation is a presentation adaptation; no actor/time source is created.
export class OriginalPedestrianPose{
 constructor(model){
  this.model=model;const skeleton=model.skeleton;
  if(!skeleton||!Array.isArray(skeleton.joints)||skeleton.joints.length>256||skeleton.joints.length!==skeleton.inverseBind.length)throw Error('Original Sim skeleton required');
  this.joints=skeleton.joints;this.index=new Map(this.joints.map((joint,i)=>[joint.id,i]));this.inverse=skeleton.inverseBind.map(matrix=>new Matrix4().fromArray(matrix));
  this.bind=this.inverse.map(matrix=>matrix.clone().invert());this.local=this.bind.map((matrix,i)=>this.joints[i].parent<0?matrix.clone():this.inverse[this.joints[i].parent].clone().multiply(matrix));
  this.world=this.joints.map(()=>new Matrix4());this.skin=this.joints.map(()=>new Matrix4());this.normals=this.joints.map(()=>new Matrix3());
  this.v=new Vector3();this.n=new Vector3();this.p=new Vector3();this.q=new Quaternion();this.q2=new Quaternion();this.unit=new Vector3(1,1,1);this.localPose=this.joints.map(()=>new Matrix4());
 }
 sample(animation,time){
  const clip=this.model.clips[animation];if(!clip||clip.skeleton!==this.model.skeleton.id||!finite(time)||time<0)throw Error('Original Sim clip and visual time required');
  const phase=time%clip.length;for(let i=0;i<this.local.length;i++)this.localPose[i].copy(this.local[i]);
  for(const channel of clip.channels){
   const index=this.index.get(channel.id);if(index===undefined)throw Error('Original Sim clip joint missing');
   const keys=channel.keys;let end=0;while(end<keys.length&&keys[end].time<=phase)end++;
   const a=keys[Math.max(0,end-1)],b=keys[Math.min(keys.length-1,end)],t=a.time===b.time?0:Math.max(0,Math.min(1,(phase-a.time)/(b.time-a.time)));
   this.p.fromArray(a.translation).lerp(this.v.fromArray(b.translation),t);this.q.fromArray(a.rotation);this.q2.fromArray(b.rotation);this.q.slerp(this.q2,t);
   this.localPose[index].compose(this.p,this.q,this.unit);
  }
  for(let i=0;i<this.world.length;i++){
   const parent=this.joints[i].parent;if(parent>=i)throw Error('Original Sim hierarchy order required');
   this.world[i].copy(parent<0?this.localPose[i]:this.world[parent].clone().multiply(this.localPose[i]));
   this.skin[i].multiplyMatrices(this.world[i],this.inverse[i]);this.normals[i].getNormalMatrix(this.skin[i]);
  }
  return this;
 }
 deform(mesh,positions,normals){
  if(!Array.isArray(mesh.skinIndex)||mesh.skinIndex.length!==mesh.position.length/3*4||mesh.skinWeight.length!==mesh.skinIndex.length)throw Error('Original Sim skin buffers required');
  for(let i=0;i<mesh.position.length/3;i++){
   this.p.set(0,0,0);this.n.set(0,0,0);
   for(let k=0;k<4;k++){
    const weight=mesh.skinWeight[i*4+k];if(!weight)continue;const joint=mesh.skinIndex[i*4+k];
    this.v.fromArray(mesh.position,i*3).applyMatrix4(this.skin[joint]);this.p.addScaledVector(this.v,weight);
    this.v.fromArray(mesh.normal,i*3).applyMatrix3(this.normals[joint]);this.n.addScaledVector(this.v,weight);
   }
   this.p.toArray(positions,i*3);this.n.normalize().toArray(normals,i*3);
  }
 }
 attachment(name){
  // Skeleton channel names are case-sensitive, unlike resource-name hashing.
  let hash=0x811c9dc5;for(const char of name)hash=(Math.imul(hash,0x1000193)^char.charCodeAt(0))>>>0;
  const index=this.index.get(hash.toString(16).padStart(8,'0'));if(index===undefined)throw Error('Original Sim attachment joint missing: '+name);
  return new Vector3().setFromMatrixPosition(this.world[index]);
 }
}
