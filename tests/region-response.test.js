import{test}from'node:test';import assert from'node:assert/strict';import{readFileSync}from'node:fs';import{RegionClient}from'../src/multiplayer.js';
test('HTML proxy failures report status without JSON parser noise and preserve the caller request',async()=>{
 const original=globalThis.fetch;let sent;try{globalThis.fetch=async(url,init)=>{sent=JSON.parse(init.body);return new Response('<html><head><title>413 Request Entity Too Large</title></head></html>',{status:413,headers:{'Content-Type':'text/html'}})};
 const c=new RegionClient('https://example.test/simcity/'),command={type:'batch',actions:[{type:'speed',value:0}]},before=structuredClone(command);
 await assert.rejects(c.command('cape-trinity',1027,3,command,'same_save_request'),e=>e.status===413&&e.code==='non_json_response'&&/retained/.test(e.message)&&!/Unexpected token/.test(e.message));assert.deepEqual(command,before);assert.equal(sent.id,'same_save_request');assert.equal(sent.revision,3);
 for(const status of [502,503,504]){globalThis.fetch=async()=>new Response('<html>gateway failure</html>',{status});await assert.rejects(c.regions(true),e=>e.status===status&&e.message.includes('HTTP '+status));}
 globalThis.fetch=async()=>new Response('not JSON',{status:200});await assert.rejects(c.regions(true),/unexpected response/);
 globalThis.fetch=async()=>Response.json({ok:true,revision:4});assert.equal((await c.command('cape-trinity',1027,3,command,'same_save_request')).revision,4);
 }finally{globalThis.fetch=original}
});
test('JSON API errors retain their machine status and proxy body size matches the API ceiling',async()=>{const original=globalThis.fetch;try{globalThis.fetch=async()=>Response.json({error:'session_required'},{status:401});const c=new RegionClient('https://example.test/simcity/');await assert.rejects(c.regions(true),e=>e.status===401&&e.code==='session_required');}finally{globalThis.fetch=original}
 assert.match(readFileSync('deploy/simcity-native.nginx.conf','utf8'),/client_max_body_size 2m;/);assert.match(readFileSync('server/app.js','utf8'),/2097152/);
});
