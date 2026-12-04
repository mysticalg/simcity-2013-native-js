import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
test('bundled UI sound identities follow typed original Wwise events and retain source node hashes',()=>{
 const source=read('../assets/audio/source-paths.json'),previous=read('../assets/audio/provenance.json');
 assert.equal(source.bankVersion,65);
 for(const [name,path] of Object.entries(source.clips)){
  assert.equal(path.event,previous[name].event);assert.equal(path.media,previous[name].media);
  assert.equal(path.mediaBytes,previous[name].sourceBytes);
  assert.equal(path.nodes[path.event].type,4);assert.equal(path.nodes[path.action].type,3);assert.equal(path.nodes[path.sound].type,2);
  assert.equal(createHash('sha256').update(readFileSync(new URL('../assets/audio/'+name+'.ogg',import.meta.url))).digest('hex'),path.bundledOggSha256);
 }
 const fixture=read('./fixtures/ui-direct-sound-source.json'),bank=readFileSync(new URL('./fixtures/ui-direct-sound.bnk',import.meta.url));
 assert.equal(createHash('sha256').update(bank).digest('hex'),fixture.fixtureSha256);
 for(const [id,node] of Object.entries(fixture.nodes))assert.equal(node.sha256,source.clips.select.nodes[id].sha256);
 const result=spawnSync(process.platform==='win32'?'python':'python3',['tests/wwise_bank_test.py'],{encoding:'utf8'});
 assert.equal(result.status,0,result.stdout+result.stderr);
});
