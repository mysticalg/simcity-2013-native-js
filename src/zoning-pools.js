// Installed generation allocator/free: 006234b0/00623510. Corners instead
// use reference counts: 00623670/00623420/006236d0. Never mix these states.
// Browser snapshots retain values/free-stack order, not native vector pointers.
const LIMIT=1000000,uint32=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function snapshot(state,freeValue){
  if(!state||!Array.isArray(state.values)||state.values.length>LIMIT||!state.values.every(uint32)||!Array.isArray(state.free)||new Set(state.free).size!==state.free.length)throw Error('Invalid native zoning pool snapshot');
  const seen=new Set(state.free);
  if(state.free.some(i=>!Number.isInteger(i)||i<0||i>=state.values.length)||state.values.some((v,i)=>freeValue(v)!==seen.has(i)))throw Error('Invalid native zoning pool free stack');
  return {values:[...state.values],free:[...state.free]};
}
function indexIn(index,values){if(!Number.isInteger(index)||index<0||index>=values.length)throw Error('Invalid native zoning pool index');}
function identity(index,generation){return generation.toString(16).padStart(8,'0')+index.toString(16).padStart(8,'0');}
function decode(id){
  if(typeof id!=='string'||!/^[0-9a-f]{16}$/.test(id))return null;
  const index=Number(BigInt('0x'+id)&0xffffffffn),generation=Number(BigInt('0x'+id)>>32n);
  return index<=0x7fffffff?{index,generation}:null;
}
export class NativeZoningGenerationPool{
  #values;#free;
  constructor(state={values:[],free:[]}){const s=snapshot(state,v=>(v&1)!==0);this.#values=s.values;this.#free=s.free;}
  preflight(count){
    if(!Number.isInteger(count)||count<0||this.#values.length+Math.max(0,count-this.#free.length)>LIMIT)throw Error('Native zoning pool capacity exceeded');
    for(let i=0;i<Math.min(count,this.#free.length);i++)if(this.#values[this.#free[this.#free.length-1-i]]===0xffffffff)throw Error('Native zoning generation exhausted');
  }
  allocate(){
    let index;
    if(this.#free.length){
      index=this.#free.at(-1);
      // Refuse identity wraparound instead of making an ancient saved handle
      // resolve to a newly allocated record after generation exhaustion.
      if(this.#values[index]===0xffffffff)throw Error('Native zoning generation exhausted');
      this.#free.pop();this.#values[index]++;
    }else{
      if(this.#values.length>=LIMIT)throw Error('Native zoning pool capacity exceeded');
      index=this.#values.length;this.#values.push(0);
    }
    return identity(index,this.#values[index]);
  }
  isLive(id){const h=decode(id);return !!h&&h.index<this.#values.length&&(h.generation&1)===0&&this.#values[h.index]===h.generation;}
  handleAt(index){return Number.isInteger(index)&&index>=0&&index<this.#values.length&&(this.#values[index]&1)===0?identity(index,this.#values[index]):null;}
  release(id){
    if(!this.isLive(id))throw Error('Absent or stale native zoning handle');
    const {index}=decode(id);this.#values[index]++;this.#free.push(index);
  }
  //00623390 changes the identity of an occupied transaction without freeing
  // its slot or altering LIFO allocation order. Keep stale handles invalid.
  invalidate(id){
    if(!this.isLive(id))throw Error('Absent or stale native generation handle');
    const {index}=decode(id);
    if(this.#values[index]>=0xfffffffe)throw Error('Native generation exhausted');
    this.#values[index]+=2;
    return identity(index,this.#values[index]);
  }
  snapshot(){return {values:[...this.#values],free:[...this.#free]};}
}
// The same 006234b0/00623510 allocator also owns core transaction slots.
export {NativeZoningGenerationPool as NativeGenerationPool};
export class NativeZoningCornerReferences{
  #values;#free;
  constructor(state={values:[],free:[]}){const s=snapshot(state,v=>v===0);this.#values=s.values;this.#free=s.free;}
  preflight(count){if(!Number.isInteger(count)||count<0||this.#values.length+Math.max(0,count-this.#free.length)>LIMIT)throw Error('Native zoning corner capacity exceeded');}
  allocate(){
    if(this.#free.length){const index=this.#free.pop();this.#values[index]=1;return index;}
    if(this.#values.length>=LIMIT)throw Error('Native zoning corner capacity exceeded');
    const index=this.#values.length;this.#values.push(1);return index;
  }
  retain(index){
    indexIn(index,this.#values);
    if(!this.#values[index])throw Error('Cannot retain a released native zoning corner');
    if(this.#values[index]===0xffffffff)throw Error('Native zoning corner reference overflow');
    return ++this.#values[index];
  }
  release(index){
    indexIn(index,this.#values);
    if(!this.#values[index])throw Error('Cannot release an unused native zoning corner');
    const count=--this.#values[index];if(!count)this.#free.push(index);return count;
  }
  snapshot(){return {values:[...this.#values],free:[...this.#free]};}
}
