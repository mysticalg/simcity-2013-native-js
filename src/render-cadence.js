// Bound active rendering without accumulating timing drift across RAF callbacks.
export class RenderCadence{
 constructor(fps=60){this.interval=1000/fps;this.deadline=null;}
 due(now,dirty){
  if(!dirty){this.deadline=null;return false;}
  if(this.deadline!==null&&now+.75<this.deadline)return false;
  this.deadline=this.deadline===null||now-this.deadline>this.interval?now+this.interval:this.deadline+this.interval;
  return true;
 }
}
