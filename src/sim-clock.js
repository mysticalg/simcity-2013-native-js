export function initialCityMinute(clock, ticks = 0) {
 const day=clock?.periods?.find(p=>p.id===clock.dayPeriod);
 if(!Number.isFinite(clock?.tickRate)||clock.tickRate<=0||!day||day.ticks!==1440||day.seconds*clock.tickRate!==day.ticks||!Number.isFinite(day.phase)||day.phase<0||day.phase>=1||!Number.isSafeInteger(ticks)||ticks<0)
  throw Error('Unsupported original city clock configuration');
 // The stored f32 day phase is almost exactly 07:00. Snap its minute-sized
 // presentation offset so float representation does not display 06:59 at tick 0.
 return Math.round(day.phase*1440)+ticks;
}
export function periodState(clock,id,ticks) {
 const period=clock.periods.find(p=>p.id===id);
 if(!period||!Number.isFinite(ticks)||ticks<0||!Number.isFinite(period.ticks)||period.ticks<=0)throw Error('Invalid native period state');
 const elapsed=ticks/period.ticks+period.phase,cycles=Math.floor(elapsed);
 return {cycles,time:elapsed-cycles};
}
