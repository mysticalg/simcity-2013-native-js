import {ResourceBins} from './bin-rules.js';
import {selectedGlobalBins,globalBinDeclaration} from './global-bins.js';

const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
function validateDefinitions(definitions,bootstrap){
 const resources=definitions?.selected?.resources,source=bootstrap?.snapshot?.source;
 if(definitions?.selected?.format!==1||!Array.isArray(resources)||!resources.length||resources.length>4096||!resources.every(uint)||new Set(resources).size!==resources.length||typeof bootstrap?.key!=='string'||!bootstrap.key.length||bootstrap.key.length>128||!source||!/^[0-9a-f]{64}$/.test(source.decompressedSha256))throw Error('Original selected global definitions and site bootstrap required');
 const site=definitions.selected.sites?.find(site=>site.key===bootstrap.key);
 if(!site||site.sourceSha256!==source.decompressedSha256)throw Error('Original global bootstrap site or source differs');
 return {resources,origin:{site:bootstrap.key,sha256:source.decompressedSha256}};
}

// Owned selected original globals. Only construction of a fresh city uses
// the original site bootstrap. Restoring legacy state must not refill bins.
export class NativeCityGlobals{
 constructor(definitions,bootstrap){
  const {resources,origin}=validateDefinitions(definitions,bootstrap);
  this.definitions=definitions;this.resources=resources.slice();this.origin=origin;
  this.bins=selectedGlobalBins(definitions.declarations,bootstrap.snapshot,resources);
  const controls=bootstrap.snapshot.controlWords;
  if(!Array.isArray(controls)||controls.length!==2||!controls.every(uint))throw Error('Original global control words required');
  this.controlWords=[...controls];
 }
 snapshot(){
  if(this.bins.bins.size!==this.resources.length)throw Error('Unregistered native global resource cannot be saved');
  const rows=this.resources.map(resource=>{const bin=this.bins.get(resource);if(!bin)throw Error('Missing owned native global resource');return [resource,bin.amount,bin.capacity];});
  // Validate even if a caller changed a mutable bin directly.
  this.validateRows(rows);
  if(this.controlWords!==undefined&&(!Array.isArray(this.controlWords)||this.controlWords.length!==2||!this.controlWords.every(uint)))throw Error('Invalid owned global control words');
  return {format:1,origin:{...this.origin},resources:this.resources.slice(),bins:rows,...(this.controlWords===undefined?{}:{controlWords:[...this.controlWords]})};
 }
 validateRows(rows,resources=this.resources){
  if(!Array.isArray(resources)||!resources.length||resources.length>this.definitions.selected.resources.length||!resources.every(uint)||new Set(resources).size!==resources.length||resources.some(resource=>!this.definitions.selected.resources.includes(resource))||!Array.isArray(rows)||rows.length!==resources.length)throw Error('Native global snapshot coverage differs');
  const wanted=new Set(resources),pending=new ResourceBins();
  for(const row of rows){
   if(!Array.isArray(row)||row.length!==3||!uint(row[0])||!wanted.delete(row[0]))throw Error('Duplicate or unknown native global resource');
   const declaration=globalBinDeclaration(this.definitions.declarations,row[0]);
   if(row[2]!==declaration.capacity)throw Error('Native global resource capacity differs');
   pending.set(...row);
  }
  return pending;
 }
 restore(snapshot){
  if(snapshot?.format!==1||snapshot.origin?.site!==this.origin.site||snapshot.origin?.sha256!==this.origin.sha256)throw Error('Native global snapshot belongs to another original site');
  const pending=this.validateRows(snapshot.bins,snapshot.resources),controls=snapshot.controlWords;
  if(controls!==undefined&&(!Array.isArray(controls)||controls.length!==2||!controls.every(uint)))throw Error('Invalid native global control word snapshot');
  this.bins=pending;this.resources=snapshot.resources.slice();
  if(controls===undefined)delete this.controlWords;else this.controlWords=[...controls];
  return this;
 }
}
