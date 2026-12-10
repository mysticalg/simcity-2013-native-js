import { RegionCache } from "./offline-city.js";
import { mergeSnapshot } from "./snapshots.js";
/** Guest region transport. Edits use commands; live native simulation saves a
 * validated checkpoint because frame timing cannot be replayed as coarse ticks. */
export class RegionClient extends EventTarget {
  constructor(base = new URL("./", location.href),{token,identity,storage}={}) {
    super();
    this.base = new URL(base);
    this.token=token;
    this.crossOrigin=!!globalThis.location&&this.base.origin!==location.origin;
    this.identity=identity;this.cache=storage?new RegionCache(storage,this.base.origin+this.base.pathname,identity):null;this.online=false;this.connectionState="checking";
    storage?.addEventListener?.('error',event=>this.dispatchEvent(new CustomEvent('change',{detail:{type:'cache_error',message:event.detail?.message}})));
    this.stopped = false;
    this.retry = 300000;
    this.snapshots = new Map();
    this.sequences = new Map();
    this.watching = null;
  }
  cacheWrite(...args){try{this.cache?.write(...args);}catch(error){this.dispatchEvent(new CustomEvent('change',{detail:{type:'cache_error',message:error.message}}));}}
  connection(online){const state=online?"online":"offline";if(this.connectionState===state)return;this.connectionState=state;this.online=online;this.dispatchEvent(new CustomEvent("change",{detail:{type:online?'online':'offline'}}));}
  async request(path,body){
    try{const result=await this.performRequest(path,body);this.lastError=null;this.connection(true);return result;}
    catch(error){this.lastError=error;if(!error.status||error.status>=500||error.status===401||error.code==='non_json_response')this.connection(false);throw error;}
  }
  async performRequest(path, body) {
    let payload=body===undefined?undefined:JSON.stringify(body),compressed=false;
    if(body?.state&&path.endsWith('/save')&&payload.length>4096&&typeof CompressionStream==='function'){
      payload=new Uint8Array(await new Response(new Blob([payload]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
      compressed=true;
    }
    const response = await fetch(new URL(`api/${path}`, this.base), {
      method: body === undefined ? "GET" : "POST",
      credentials: this.crossOrigin?"omit":"same-origin",
      //Native checkpoints validate the full city and traffic owners. Large
      //cities need more time on the economical shared backend; retain the
      //short timeout for browsing/session requests. This adds no requests.
      signal:AbortSignal.timeout(body?.state&&path.endsWith('/save')?30000:5000),
      headers: {
        "Content-Type": "application/json",
        ...(compressed?{'Content-Encoding':'gzip'}:{}),
        ...(this.token?{Authorization:`Bearer ${this.token}`} : {}),
        ...(path === "regions" ? { "X-SimCity-Region-Templates": "1" } : {}),
      },
      body:payload,
    });
    // Reverse proxies can return HTML error pages before the API is reached.
    // Decode deliberately so those failures retain a useful status, not a JSON
    // SyntaxError. The save caller retains its draft and idempotent request ID.
    const text=await response.text();let result;
    try{result=JSON.parse(text);}catch{
      const error=new Error(response.status===413
        ? 'The save exceeds the server request limit. Your unsaved changes are retained; try Save again after the server is updated.'
        : response.status===401
          ? 'Your region session is unavailable. Keep this tab open to retain unsaved changes.'
          : `The region service returned an unexpected response (HTTP ${response.status}). Your changes are retained; try Save again.`);
      error.status=response.status;error.code='non_json_response';throw error;
    }
    if(!response.ok){const error=new Error(response.status===413
      ? 'The save exceeds the server request limit. Your unsaved changes are retained.'
      : result.error||`Region service: ${response.status}`);error.status=response.status;error.code=result.error;throw error;}
    if(!result||typeof result!=='object')throw Error('The region service returned an invalid response. Your changes are retained.');
    return result;
  }
  async start({preferCache=false}={}) {
    if(preferCache){
      const cached=this.cache?.read('regions');
      if(cached){this.cachedStartup=true;this.regionCache=cached;this.regionCachedAt=Date.now();return cached;}
    }
    if(this.startFlight)return this.startFlight;
    this.startFlight=(async()=>{
      try{
        const session=await this.request('session',{});
        if(this.identity&&session.identity&&session.identity!==this.identity){
          const error=Object.assign(Error('The guest identity changed. Existing cached work is retained under its original identity.'),{status:401});
          this.lastError=error;this.connection(false);throw error;
        }
        if(session.token)this.token=session.token;this.displayName=session.displayName;
        if(session.identity){this.identity=session.identity;if(this.cache)this.cache.identity=this.identity;}
        // Persist credentials before the slower region download. A refresh
        // during that request must not strand an otherwise valid guest.
        this.dispatchEvent(new CustomEvent('change',{detail:{type:'session'}}));
        if(!this.crossOrigin)this.connect();
        return await this.regions(true);
      }catch(error){const cached=this.cache?.read('regions');if(!cached)throw error;this.regionCache=cached;return cached;}
    })();
    try{return await this.startFlight;}finally{this.startFlight=null;}
  }
  async regions(fresh = false) {
    if(this.connectionState==='offline'){const cached=this.cache?.read('regions');if(cached)return cached;}
    if (!fresh && this.regionCache && Date.now() - this.regionCachedAt < 300000)
      return this.regionCache;
    try{this.regionCache=await this.request('regions');this.regionCachedAt=Date.now();this.cacheWrite('regions',this.regionCache);return this.regionCache;}
    catch(error){const cached=this.cache?.read('regions');if(cached)return cached;throw error;}
  }
  path(region, uid) {
    return `regions/${encodeURIComponent(region)}/cities/${uid}`;
  }
  async city(region, uid) {
    if(!this.online){const cached=this.cache?.read('city',region,uid);if(cached)return {...cached,offline:this.connectionState==='offline',unverified:this.connectionState==='checking'};}
    const key = this.path(region, uid),
      previous = this.snapshots.get(key),
      sequence = (this.sequences.get(key) || 0) + 1;
    this.sequences.set(key, sequence);
    let snapshot;
    try{snapshot=mergeSnapshot(await this.request(key+(previous?.layoutKey?`?layout=${previous.layoutKey}`:'')),previous);}
    catch(error){const cached=this.cache?.read('city',region,uid);if(!cached)throw Error('This city has not been cached yet. Reconnect to the region service to open it.');return {...cached,offline:true};}
    const pending=this.cache?.pending(region,uid),cached=this.cache?.read('city',region,uid);
    if(pending&&cached){return {...cached,remoteRevision:snapshot.revision,remoteMine:snapshot.mine,remoteEditable:!!(snapshot.mine||snapshot.editable)};}
    if(this.sequences.get(key)===sequence){this.snapshots.set(key,snapshot);this.cacheWrite('city',snapshot,region,uid);}
    return snapshot;
  }
  watch(region, uid, paused = false) {
    this.watching = region
      ? { type: "watch", region, uid, paused }
      : { type: "watch", paused };
    if (this.socket?.readyState === 1)
      this.socket.send(JSON.stringify(this.watching));
  }
  claim(region, uid) {
    return this.request(`${this.path(region, uid)}/claim`, {});
  }
  async reset(region,uid,revision,id=crypto.randomUUID()){
    const result=await this.request(`${this.path(region,uid)}/reset`,{revision,id,confirm:true});
    if(result.ok){const key=this.path(region,uid);this.snapshots.delete(key);this.sequences.set(key,(this.sequences.get(key)||0)+1);this.regionCache=null;}
    return result;
  }
  command(region, uid, revision, command, id = crypto.randomUUID()) {
    if(command.type==='snapshot')return this.request(`${this.path(region,uid)}/save`,{state:command.state,revision,id});
    return this.request(`${this.path(region, uid)}/commands`, {
      ...command,
      revision,
      id,
    });
  }
  connect() {
    if (this.stopped || this.socket?.readyState===0 || this.socket?.readyState===1) return;
    const url = new URL("ws", this.base);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    this.socket = new WebSocket(url);
    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === "connected") {
          this.retry = 300000;
          if (this.watching) this.socket.send(JSON.stringify(this.watching));
        }
        if (message.type === "region_changed" && this.regionCache) {
          const region = this.regionCache.find((r) => r.id === message.region),
            site = region?.sites.find((s) => s.uid === message.uid);
          if (site)
            Object.assign(site, {
              claimed: message.claimed ?? true,
              mine: !!message.mine,
            });
        }
        this.dispatchEvent(new CustomEvent("change", { detail: message }));
      } catch {}
    };
    this.socket.onclose = () => {
      this.dispatchEvent(
        new CustomEvent("change", { detail: { type: "disconnected" } }),
      );
      if (!this.stopped) {
        this.timer = setTimeout(() => this.connect(), this.retry);
        this.retry = 300000;
      }
    };
    this.socket.onerror = () => this.socket.close();
  }
  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    this.socket?.close();
  }
}
