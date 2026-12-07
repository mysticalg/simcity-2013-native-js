import{nativeWorkerDepartureFamily}from'./worker-departures.js';

// Original 978b279d/e/f worker departures: pedestrian prototype 8e375d1c,
// handler e7565405. Failed reachability continues to 616feaa6/count1;
// successful batches continue to c8d1eeea/count1. Actor creation and road
// motion remain with that real handler, outside this accounting boundary.
const departure=nativeWorkerDepartureFamily('pedestrian');
export const countWorkerPedestrianDeparture=departure.count;
export const runWorkerPedestrianDeparture=departure.run;
