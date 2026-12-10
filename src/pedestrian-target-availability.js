const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
//Complete83FE30. This APPENDS to the real handler vector; it does not clear
//it or deduct the point's Vehicle reservation field. Each retained path-key
//looks up its genuine core target and distributes capacity across ALL of its
//points, appending only those projected onto this exact public path.
export function nativeAppendPedestrianTargetAvailability(context,path,targetPoints,output,providers){
 const row=context?.pathTargets?.[path];if(!signed(path)||path<0||!Array.isArray(row?.records)||!(targetPoints instanceof Map)||!Array.isArray(output)||output.length>100000||!output.every(signed)||typeof providers?.targetForIndex!=='function')throw Error('Original pedestrian target availability context/map/core/vector required');
 for(const record of row.records){
  if(!word(record?.key))throw Error('Original pedestrian route target key required');const target=providers.targetForIndex(record.key);if(!signed(target?.capacity))throw Error('Original registered pedestrian target capacity required');
  const points=targetPoints.get(record.key);if(points===undefined)continue;if(!Array.isArray(points)||points.length>100000)throw Error('Original pedestrian projected point vector required');
  for(const[index,point]of points.entries()){
   if(!signed(point?.path))throw Error('Original pedestrian projected point path required');if(point.path!==path)continue;
   const capacity=points.length>1?Math.trunc(target.capacity/points.length)+(target.capacity%points.length>index?1:0):target.capacity;if(output.length>=100000)throw Error('Original pedestrian availability vector exceeds browser guard');output.push(capacity);
  }
 }return output;
}
