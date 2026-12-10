const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff,index=n=>Number.isInteger(n)&&n>=0&&n<=0x7fffffff;
const limit=100000;
function checked(source){
 if(source?.format!==1||!Array.isArray(source.stamps574)||!Array.isArray(source.stamps584)||source.stamps574.length!==source.stamps584.length||source.stamps574.length>limit||!source.stamps574.every(word)||!source.stamps584.every(word)||!Array.isArray(source.free)||source.free.length>source.stamps574.length||source.free.some(n=>!index(n)||n>=source.stamps574.length)||new Set(source.free).size!==source.free.length)throw Error('Original Unit pool slot/stamp ownership required');
 return{stamps574:[...source.stamps574],stamps584:[...source.stamps584],free:[...source.free]};
}

//005ea3a0 owns different lifetime storage from transaction/zoning6234b0.
// New slots append zero stamps; reuse pops the original LIFO free vector.
// PostFillProps005e6782..005e67a6 increments BOTH stamps independently.
//005dc710 resets the Unit then appends its slot without incrementing either.
export class NativeUnitPool{
 constructor(snapshot={format:1,stamps574:[],stamps584:[],free:[]}){Object.assign(this,checked(snapshot));}
 allocate(){if(this.free.length)return this.free.pop();if(this.stamps574.length>=limit)throw Error('Native Unit pool browser bound reached');const slot=this.stamps574.length;this.stamps574.push(0);this.stamps584.push(0);return slot;}
 allocated(slot){return index(slot)&&slot<this.stamps574.length&&!this.free.includes(slot);}
 finishSetup(slot){if(!this.allocated(slot))throw Error('Original allocated Unit setup slot required');this.stamps574[slot]=(this.stamps574[slot]+1)>>>0;this.stamps584[slot]=(this.stamps584[slot]+1)>>>0;return{slot,stamp:this.stamps574[slot]};}
 //005df400 increments both stamps before marking inactive/queueing cleanup.
 // The slot remains allocated until the separate005dc710 reset/free phase.
 invalidate(slot){if(!this.allocated(slot))throw Error('Original allocated Unit invalidation slot required');this.stamps574[slot]=(this.stamps574[slot]+1)>>>0;this.stamps584[slot]=(this.stamps584[slot]+1)>>>0;return{slot,stamp:this.stamps574[slot]};}
 release(slot,resetUnit){if(!this.allocated(slot)||typeof resetUnit!=='function')throw Error('Original live Unit reset owner required');resetUnit(slot);this.free.push(slot);}
 reference(slot){return this.allocated(slot)?{slot,stamp:this.stamps574[slot]}:null;}
 resolve(reference){return reference&&this.allocated(reference.slot)&&word(reference.stamp)&&this.stamps574[reference.slot]===reference.stamp?reference.slot:-1;}
 stamp574(slot){return index(slot)&&slot<this.stamps574.length?this.stamps574[slot]:undefined;}
 stamp584(slot){return index(slot)&&slot<this.stamps584.length?this.stamps584[slot]:undefined;}
 snapshot(){return{format:1,...checked({format:1,stamps574:this.stamps574,stamps584:this.stamps584,free:this.free})};}
}
