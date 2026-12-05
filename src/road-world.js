import{nativeGraphAddPoints}from'./graph-point-creation.js';
import{nativeGraphSeparateTangents,nativeGraphSetTangents,nativeGraphSplitTopology,nativeRoadSplitPath,nativeRoadSplitWorldPath}from'./road-path-splitting.js';
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max,word=n=>integer(n,-0x80000000,0xffffffff),u32=n=>integer(n,0,0xffffffff),vector=p=>Array.isArray(p)&&p.length===3&&p.every(n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n)));
function write(stream,bytes){if(typeof stream?.write!=='function')throw Error('Original command-stream write provider required');const result=stream.write(bytes);if(typeof result!=='boolean')throw Error('Original command-stream Boolean write result required');return result;}
// Complete 008f1980/008f1890. The source flag compares the whole word to 1.
export function nativeRoadJournalWord(stream,value,flag){if(!word(value)||!word(flag))throw Error('Original journal word/byte-order flag required');const bytes=new Uint8Array(4);new DataView(bytes.buffer).setUint32(0,value>>>0,flag===1);return write(stream,bytes);}
// Complete 008f19d0 -> 008f18e0. Native flag 1 writes a single raw block,
// even at zero count; other flags write one reversed word at a time and
// stop on the first failed write. These are in-memory stream operations.
export function nativeRoadJournalArray(stream,values,flag){if(!Array.isArray(values)||values.length>100000||!values.every(word)||!word(flag))throw Error('Original journal word array required');if(flag!==1){for(const value of values)if(!nativeRoadJournalWord(stream,value,flag))return false;return true;}const bytes=new Uint8Array(values.length*4),view=new DataView(bytes.buffer);for(let i=0;i<values.length;i++)view.setUint32(i*4,values[i]>>>0,true);return write(stream,bytes);}
// Complete 005cce20, including unsigned thresholds, -1 sentinels, extended
// fields and short-circuit failure. Raw opcode/field meanings stay explicit.
export function nativeRoadJournalHeader(stream,opcode,fieldA,fieldB){if(![opcode,fieldA,fieldB].every(word))throw Error('Original journal header fields required');let a=fieldA>>>0,b=fieldB>>>0,extendedA=0,extendedB=0;if(a>=0xfffe){if(a===0xffffffff)a=0xffff;else{extendedA=a;a=0xfffe;}}if(b>=0xfe){if(b===0xffffffff)b=0xff;else{extendedB=b;b=0xfe;}}const header=((((opcode|0xffffffc0)<<8|b)<<16)|a)>>>0;if(!nativeRoadJournalWord(stream,header,0))return false;if(extendedA!==0&&!nativeRoadJournalWord(stream,extendedA,0))return false;return extendedB===0||nativeRoadJournalWord(stream,extendedB,0);}
function floatWords(values){if(!Array.isArray(values)||!values.every(vector))throw Error('Original manager Float vectors required');const out=[],buffer=new ArrayBuffer(4),view=new DataView(buffer);for(const point of values)for(const value of point){view.setFloat32(0,value,true);out.push(view.getUint32(0,true));}return out;}
// Native world methods over explicitly supplied state. This adapter does
// not claim the original class constructor, raw word producers, definition
// registration or listener/stream implementations. It owns no network timer.
export class NativeRoadWorld{
 constructor(state,options){if(!state||!state.graph||!integer(state.guardByte,0,255)||![state.word17a0,state.word1904].every(u32)||!Array.isArray(state.listeners)||!state.listeners.every(fn=>typeof fn==='function')||typeof state.stream?.write!=='function')throw Error('Original road world state and stream/listener bindings required');this.state=state;this.options=options;this.journalFailed=false;this.sink={write:bytes=>{const ok=write(state.stream,bytes);if(!ok)this.journalFailed=true;return ok;}};}
 get guardByte(){return this.state.guardByte;}
 // Bound at vtable 00d20888 +17c and +34 respectively.
 getGraph(){return this.state.graph;}
 getDefinitions(){if(!this.state.definitions)throw Error('Original world definition registry binding required');return this.state.definitions;}
 getWorld(){if(typeof this.state.getWorld!=='function')throw Error('Original junction world provider required');return this.state.getWorld();}
 // Complete 005d0740. The raw word producers are not called revisions or
 // clock ticks until their owning source behavior has been recovered.
 recordCommand(opcode,a,b){const state=this.state;if(state.word1904<state.word17a0){nativeRoadJournalHeader(this.sink,0,(state.word17a0-state.word1904)>>>0,0);state.word1904=state.word17a0;}nativeRoadJournalHeader(this.sink,opcode,a,b);}
 // Complete 005d36d0. Nonzero guard returns before consuming inputs.
 addPoints(points){if(this.guardByte!==0)return null;const words=floatWords(points),ids=nativeGraphAddPoints(this.state.graph,points);this.recordCommand(15,points.length,0);nativeRoadJournalWord(this.sink,0xffffffff,0);nativeRoadJournalArray(this.sink,ids,0);nativeRoadJournalArray(this.sink,words,0);return ids;}
 // Complete 005d47a0. Listener count is captured once; entries are read
 // in original order while the source re-entrant mutation guard is set.
 splitTopology(path,point){if(this.guardByte!==0)return null;const state=this.state,row=state.graph.paths[path];if(!row)throw Error('Original manager split path required');const metadata=row.nodeRecord,start=row.nodes[0],end=row.nodes[1],paths=nativeGraphSplitTopology(state.graph,path,point,this.options);this.recordCommand(30,0,0);for(const word of[metadata,start,end,point])nativeRoadJournalWord(this.sink,word,0);const prior=state.guardByte;state.guardByte=1;const count=state.listeners.length;try{for(let i=0;i<count;i++)state.listeners[i](metadata);}finally{state.guardByte=prior;}return paths;}
 // Complete 005d4980; each output pair normalizes an optional source
 // output pointer. The command is still recorded when count is zero.
 separateTangents(metadata,points){if(this.guardByte!==0)return null;if(!word(metadata)||!Array.isArray(points)||points.length>100000||!points.every(u32))throw Error('Original manager tangent-separation inputs required');const state=this.state,ids=points.map(point=>nativeGraphSeparateTangents(state.graph,metadata,point,this.options));if(state.word1904<state.word17a0){nativeRoadJournalHeader(this.sink,0,(state.word17a0-state.word1904)>>>0,0);state.word1904=state.word17a0;}nativeRoadJournalHeader(this.sink,16,metadata,1);nativeRoadJournalWord(this.sink,points.length,0);nativeRoadJournalArray(this.sink,points,0);return ids;}
 // Complete 005d4af0; invalid native tangent IDs remain ignored by the
 // graph operation but are still serialized, preserving source behavior.
 setTangents(ids,values){if(this.guardByte!==0)return null;if(!Array.isArray(ids)||!ids.every(word)||!Array.isArray(values)||ids.length!==values.length)throw Error('Original manager tangent-update inputs required');const words=floatWords(values);nativeGraphSetTangents(this.state.graph,ids,values,this.options);this.recordCommand(18,ids.length,0);nativeRoadJournalArray(this.sink,ids,0);nativeRoadJournalArray(this.sink,words,0);return true;}
 // 008497d0's manager split dependency retains explicit/null graph mode.
 splitPath(graph,path,t){return(graph===null?nativeRoadSplitWorldPath(this,path,t,this.options):nativeRoadSplitPath(graph,path,t,this.options)).point;}
}
