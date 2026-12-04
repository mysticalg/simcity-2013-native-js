// Installed 10.3.4.0 command-range assembly, 006ef540. Callers must supply
// original-style live record identities and explicit next-record links.
// This produces ranges only; it does not paint, destroy or create buildings.
const idPattern=/^[0-9a-f]{16}$/;
const int32=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff;
function indexOf(id){
  if(typeof id!=='string'||!idPattern.test(id)||id==='ffffffffffffffff')
    throw Error('Invalid native zoning record identity');
  const index=Number(BigInt('0x'+id)&0xffffffffn);
  if(index>0x7fffffff)throw Error('Native zoning record index exceeds signed pool bounds');
  return index;
}
const finite=n=>Number.isFinite(n)&&Number.isFinite(Math.fround(n));
export function nativeZoningIntervals(selectedIds,records){
  if(!Array.isArray(selectedIds)||!Array.isArray(records))throw Error('Expected native zoning selection and live pool');
  const live=new Map(),indices=new Set();
  for(const row of records){
    const index=indexOf(row?.id);
    if(indices.has(index)||!Number.isInteger(row.pathIndex)||row.pathIndex<0||row.pathIndex>0x7fffffff||!int32(row.zoneIndex)||!finite(row.start)||!finite(row.end))
      throw Error('Invalid or ambiguous live native zoning record');
    if(row.next!==null)indexOf(row.next);
    indices.add(index);live.set(row.id,{...row,index,start:Math.fround(row.start),end:Math.fround(row.end)});
  }
  const selected=selectedIds.map(id=>{
    indexOf(id);const row=live.get(id);
    if(!row)throw Error('Selected native zoning record is absent or stale');
    return row;
  });
  selected.sort((a,b)=>a.pathIndex-b.pathIndex||a.start-b.start||a.index-b.index);
  const ranges=[];let current=null;
  for(let i=0;i<selected.length;i++){
    const row=selected[i],following=selected[i+1];
    if(!current){current={pathIndex:row.pathIndex,start:row.start,end:row.end,zoneIndex:row.zoneIndex,lotIds:[]};ranges.push(current);}
    current.lotIds.push(row.id);
    const next=live.get(row.next);
    if(!following||row.pathIndex!==following.pathIndex||next!==following||next.zoneIndex!==row.zoneIndex){
      current.end=row.end;current=null;
    }
  }
  return ranges;
}
