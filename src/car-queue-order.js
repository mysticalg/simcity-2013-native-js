const word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const bytes=new DataView(new ArrayBuffer(4));
function key(row){bytes.setUint32(0,row[0],true);return bytes.getFloat32(0,true);}
function rows(storage){if(!Array.isArray(storage)||storage.length>100000||storage.some(row=>!Array.isArray(row)||row.length!==5||!row.every(word)||!Number.isFinite(key(row))))throw Error('Original finite five-word car queue required');return storage.map(row=>row.slice());}
function commit(storage,values){for(let i=0;i<values.length;i++)for(let j=0;j<5;j++)storage[i][j]=values[i][j];return storage;}
function direction(value){if(value!==0&&value!==1)throw Error('Original car queue direction required');return value;}
const before=(a,b,side)=>side===0?a>b:a<b;

// 007200f0/007201a0, with 0071deb0/0071df30 push-heap. Ties select
// the right child; retaining this matters for equal-parameter actor ordering.
function adjust(values,base,hole,count,top,value,side){
 let child=hole*2+2;
 while(child<count){if(before(key(values[base+child]),key(values[base+child-1]),side))child--;values[base+hole]=values[base+child];hole=child;child=hole*2+2;}
 if(child===count){values[base+hole]=values[base+child-1];hole=child-1;}
 while(hole>top){const parent=(hole-1)>>1;if(!before(key(values[base+parent]),key(value),side))break;values[base+hole]=values[base+parent];hole=parent;}
 values[base+hole]=value;
}
// Whole 00724e10/00724f50 for middle=end: source make-heap and sort-heap.
function heap(values,first,last,side){
 const count=last-first;if(count<2)return;
 for(let parent=(count-2)>>1;parent>=0;parent--)adjust(values,first,parent,count,parent,values[first+parent],side);
 for(let size=count;size>1;size--){const value=values[first+size-1];values[first+size-1]=values[first];adjust(values,first,0,size-1,0,value,side);}
}
function insertion(values,first,last,side,guarded){
 for(let i=guarded?first+1:first;i<last;i++){const value=values[i];let hole=i;while((!guarded||hole!==first)&&before(key(value),key(values[hole-1]),side)){values[hole]=values[hole-1];hole--;}values[hole]=value;}
}
function intro(values,first,last,depth,side){
 while(last-first>28&&depth>0){
  const middle=first+Math.floor((last-first)/2),a=key(values[first]),b=key(values[middle]),c=key(values[last-1]);let pivot=middle;
  // Literal median branch order in 00725a20/00725b10.
  if(!before(a,b,side)){if(!before(a,c,side)){if(before(b,c,side))pivot=last-1;}else pivot=first;}
  else if(!before(b,c,side)){pivot=!before(a,c,side)?first:last-1;}
  const selected=key(values[pivot]);let left=first,right=last;
  for(;;){while(before(key(values[left]),selected,side))left++;do{right--;}while(before(selected,key(values[right]),side));if(left>=right)break;[values[left],values[right]]=[values[right],values[left]];left++;}
  depth--;intro(values,left,last,depth,side);last=left;
 }
 if(depth===0)heap(values,first,last,side);
}

// Exact 007264f0 (direction0 descending) / 00726580 (direction1 ascending).
// Native introsort is not stable: replacing it with Array.sort changes tied
// actors. Existing row objects remain the same backing addresses after copies.
export function nativeSortCarRoadQueue(storage,side){
 direction(side);const values=rows(storage),count=values.length;if(count===0)return storage;
 let shifts=0;for(let n=count;n!==0;n>>=1)shifts++;
 intro(values,0,count,shifts*2-2,side);
 if(count>28){insertion(values,0,28,side,true);insertion(values,28,count,side,false);}else insertion(values,0,count,side,true);
 return commit(storage,values);
}
export function nativeHeapSortCarRoadQueue(storage,side){direction(side);const values=rows(storage);heap(values,0,values.length,side);return commit(storage,values);}
