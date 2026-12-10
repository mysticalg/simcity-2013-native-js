const signed=n=>Number.isInteger(n)&&n>=-0x80000000&&n<=0x7fffffff,word=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function byte(value){if(!Number.isInteger(value)||value<0||value>255)throw Error('Original route preferred-lane byte required');return value<<24>>24;}
function encoded(actor,index){const row=actor.rows?.[index];if(!Array.isArray(actor.rows)||actor.rows.length!==12||!Number.isInteger(row?.[0])||row[0]<-32768||row[0]>32767)throw Error('Original route preferred-lane cache word required');return row[0];}
function profile(state,path){const style=state.pathProfiles?.[path]?.styleIndex,count=state.roadStyles?.[style]?.laneCount,flags=state.pathStates?.[path]?.flags;if(!signed(style)||style<0||!signed(count)||!word(flags))throw Error('Original route preferred-lane profile required');return{style,count,wide:!!(flags&8)};}
function maskContains(mask,kind){if(!Array.isArray(mask)||mask.length!==8||!mask.every(word))throw Error('Original route preferred-lane eight-word mask required');return kind<256&&!!(mask[kind>>>5]&(1<<(kind&31)));}

// Complete7227d0. Cache BYTE3 is the transition selector; BYTE2 of the
// PREVIOUS row owns terminal classification9. Preferred byte is written only
// on the source's successful branches, retaining prior storage on false.
export function nativeDetermineCarPreferredLane(state,actor,p){
 if(!Array.isArray(actor?.reservations)||!Number.isInteger(actor.controlByte)||actor.controlByte<0||actor.controlByte>255)throw Error('Original route preferred-lane actor required');
 const current=byte(actor.laneBytes?.[2]);let targetPath=-1,targetDirection=-1;
 if(actor.reservations.length){const value=actor.reservations[0]?.encodedPath;if(!signed(value))throw Error('Original preferred-lane reserved path required');targetPath=value>>1;targetDirection=value&1;}
 let previousEncoded=encoded(actor,0),previousPath=previousEncoded>>1;if(previousPath===-1)return false;let previous=profile(state,previousPath),previousDirection=previousEncoded&1;
 const write=value=>{actor.field1d3=value&255;return true;};
 const pathFlag=()=>{if(typeof p?.pathLanePreferenceFlag!=='function')throw Error('Original6c7c00 path/side lane-preference owner required');const result=p.pathLanePreferenceFlag(previousPath,previousDirection^1);if(typeof result!=='boolean')throw Error('Original path/side lane-preference result required');return result;};
 for(let index=1;index<12;index++){
  const nextEncoded=encoded(actor,index),nextPath=nextEncoded>>1;if(nextPath===-1)return false;const next=profile(state,nextPath),goal=targetPath===previousPath&&(targetDirection===previousDirection||previous.wide),transition=byte(actor.rows[index]?.[2]);
  switch(transition){
   case 0:
    if(byte(actor.rows[index-1]?.[1])===9)return false;
    if(maskContains(state.excludedKinds,next.style)||!goal){if(current<=next.count-1)break;if(!goal)return write(previous.count-1);}
    return write(targetDirection!==0?0:previous.count-1);
   case 1:
    if(next.wide||previous.wide)return false;
    if(maskContains(state.excludedKinds,next.style)||!goal){if(current<=next.count-1)return false;if(!goal)return write(current-1);}
    return write(targetDirection===0?previous.count-1:0);
   case 2:
    if(goal)return write(previous.count-1);if(actor.controlByte&2||maskContains(state.preferredExcludedKinds,next.style))return false;
    if(next.wide){actor.field1d3=current&255;if(pathFlag()){if(previous.count>next.count&&current>=next.count)actor.field1d3=(next.count-1)&255;return true;}if(previous.count>next.count){if(current>=next.count)actor.field1d3=(next.count-1)&255;return true;}if(previous.count>2){if(current>=previous.count-2)actor.field1d3=(previous.count-3)&255;return true;}if(current!==0)actor.field1d3=0;return true;}
    if(previous.wide){actor.field1d3=current&255;if(previous.count>next.count){if(current>=next.count)actor.field1d3=(next.count-1)&255;return true;}if(previous.count>2){if(current>=previous.count-2)actor.field1d3=(previous.count-3)&255;return true;}if(current!==0)actor.field1d3=0;return true;}
    return write(0);
   case 3:
    if(goal)return write(previous.count-1);if(actor.controlByte&2||maskContains(state.preferredExcludedKinds,next.style))return false;
    if(next.wide){actor.field1d3=current&255;if(pathFlag()){if(previous.count>next.count&&current<previous.count-next.count)actor.field1d3=(previous.count-next.count)&255;return true;}if(previous.count>next.count){if(current<previous.count-next.count)actor.field1d3=(previous.count-next.count)&255;return true;}if(previous.count>2){if(current<previous.count-2)actor.field1d3=(previous.count-2)&255;return true;}if(current!==previous.count-1)actor.field1d3=(previous.count-1)&255;return true;}
    if(previous.wide){actor.field1d3=current&255;if(previous.count>next.count){if(current<previous.count-next.count)actor.field1d3=(previous.count-next.count)&255;return true;}if(previous.count>2){if(current<previous.count-2)actor.field1d3=(previous.count-2)&255;return true;}if(current!==previous.count-1)actor.field1d3=(previous.count-1)&255;return true;}
    return write(previous.count-1);
  }
  previousPath=nextPath;previous=next;previousDirection=nextEncoded&1;
 }
 return false;
}
