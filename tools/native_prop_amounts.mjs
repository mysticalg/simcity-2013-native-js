import { readFileSync } from "node:fs";
import { initializeResourceBins } from "../src/resource-init.js";
const requests=JSON.parse(readFileSync(0,"utf8"));
const definitions=JSON.parse(readFileSync(new URL("../assets/rules/resource-init.json",import.meta.url)));
const result={};
for(const request of requests){
  const {bins}=initializeResourceBins(definitions.assets[request.asset]);
  result[request.asset]=Object.fromEntries(request.resources.map(id=>{
    const value=bins.get(parseInt(id,16));
    if(!value)throw Error("Missing native prop resource "+id);
    return [id,value];
  }));
}
process.stdout.write(JSON.stringify(result));
