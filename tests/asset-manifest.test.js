import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
test('runtime asset cache addresses match the actual bundled bytes across checkouts',()=>{
 const manifest=JSON.parse(readFileSync('assets/cache-manifest.json'));
 for(const [path,hash]of Object.entries(manifest))assert.equal(createHash('sha256').update(readFileSync('assets/'+path)).digest('hex'),hash,path);
});
