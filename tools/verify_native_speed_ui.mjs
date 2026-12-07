// Execute the saved installed UI controller in an isolated VM with explicit
// control/command interfaces. No game or browser state is read or changed.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const args=process.argv.slice(2),source=args[args.indexOf('--source')+1];
if(!args.includes('--source')||!source)throw Error('--source requires the saved original SimCityUI_min resource');
const bytes=readFileSync(source),text=bytes.toString('utf8'),start=text.indexOf('simcity.SpeedUI={};'),end=text.indexOf('simcity.CursorAttachment={};',start);
if(start<0||end<0)throw Error('Original speed controller missing');
const fragment=text.slice(start,end),receipt=JSON.parse(readFileSync(new URL('../assets/ui/native-hud/source.json',import.meta.url)));
const sha=data=>createHash('sha256').update(data).digest('hex');
if(sha(bytes)!==receipt.sources[receipt.controller].sha256||sha(fragment)!==receipt.controllerFragmentSha256)throw Error('Original UI source changed');
const cases=[];
for(const initial of [1,3,10])for(const actions of [['cycle','cycle','cycle'],['pause','pause'],['cycle','pause','pause','cycle'],['pause','cycle','cycle','pause','pause'],['external:10','pause','external:3','pause','pause']]){
 let engineSpeed,lastRunning,commands=[];
 const context={simcity:{audio:{},SendSoundEvent(){}},scrui:{cUIHandler:function(){},kMsgTypeButtonClicked:1,IsClientAttached:()=>false,Assert:condition=>{if(!condition)throw Error('Native assertion failed');},BuildCommand:parts=>parts,PostGameCommand:command=>commands.push(command)},goog:{inherits:(child,parent)=>{child.prototype=Object.create(parent.prototype);child.prototype.constructor=child;}}};
 context.scrui.cUIHandler.prototype.HandleUIMessage=function(){};
 vm.runInNewContext(fragment,context,{timeout:1000});
 const sim=context.simcity,handler=new sim.cSpeedUIHandler(),factors=sim.cSpeedUIHandler.kSpeedFactors,browser=[0,1,3,10];
 const buttons=factors.map(()=>({mIsSelected:false,visible:true,SetSelected(value){this.mIsSelected=value;},SetVisibility(value){this.visible=value;}}));
 handler.mSpeedButtons=buttons;handler.mPauseRingLayout={SetVisibility(){}};
 const apply=value=>{engineSpeed=value;if(value!==factors[0])lastRunning=value;handler.SetButtonStateFromSpeed(value);};
 apply(factors[browser.indexOf(initial)]);
 const steps=[];
 for(const action of actions){
  commands=[];
  if(action.startsWith('external:'))apply(factors[browser.indexOf(Number(action.split(':')[1]))]);
  else{
   const index=action==='pause'?0:buttons.findIndex((button,i)=>i>0&&button.visible);
   const selected=action==='pause'?!buttons[0].mIsSelected:true;
   handler.HandleUIMessage(1,sim.cSpeedUIHandler.kSpeedButtonIDs[index],{mIsSelected:selected});
   if(commands.length!==1)throw Error('Expected one original game command');
   const command=commands[0];apply(command[0]==='unpause'?lastRunning:command[1]);
  }
  const visible=buttons.findIndex((button,i)=>i>0&&button.visible);
  steps.push({action,speed:browser[factors.indexOf(engineSpeed)],displaySpeed:browser[visible],paused:buttons[0].mIsSelected,commands:commands.map(command=>Array.from(command))});
 }
 cases.push({initial,steps});
}
const result={format:1,controller:receipt.controller,sourceSha256:sha(bytes),controllerFragmentSha256:sha(fragment),boundaries:['base UI message and audio consumers; UI control setters, selected/visible fields and game-command consumer','explicit game-speed event after each command; unpause restores the last nonzero engine speed','browser values 0/1/3/10 identify existing modes and do not assert native time multipliers'],cases};
const out=args.includes('--out')?args[args.indexOf('--out')+1]:new URL('../tests/fixtures/native-speed-ui.json',import.meta.url);
writeFileSync(out,JSON.stringify(result,null,2)+'\n');
console.log('Captured',cases.length,'original UI sequences,',cases.reduce((n,row)=>n+row.steps.length,0),'state transitions');
