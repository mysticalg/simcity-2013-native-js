// Shared by the independent browser frontend and checkpoint validation server.
// Loading happens once; source runtime data never comes from the region API.
export const nativeCityRuntimeAssetPaths=Object.freeze({
 clock:'assets/rules/clock.json',
 maps:'assets/rules/residential-maps.json',
 unitSinkBindings:'assets/rules/unit-sink-bindings.json',
 creation:'assets/rules/residential-create.json',
 construction:'assets/rules/residential-construction.json',
 roadDefinitionProperties:'assets/rules/road-definition-properties.json',
 workerRoadProperties:'assets/traffic/worker-road-properties.json',
 roadNodeProperties:'assets/traffic/road-node-properties.json',
 traffic:'assets/roads/traffic-runtime.json',
 unitPaths:'assets/traffic/unit-paths.json',
 workerWorldProperties:'assets/traffic/worker-world-properties.json',
 citizenUnitProperties:'assets/traffic/citizen-unit-properties.json',
 carShapeProperties:'assets/rules/car-shape-properties.json',
 carAdmissionProperties:'assets/traffic/car-admission-properties.json',
});

export async function loadNativeCityRuntimeAssets(readJSON){
 if(typeof readJSON!=='function')throw Error('Original native runtime asset reader required');
 return Object.fromEntries(await Promise.all(Object.entries(nativeCityRuntimeAssetPaths).map(async([key,file])=>[key,await readJSON(file)])));
}
