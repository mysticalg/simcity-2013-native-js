import { mergeSnapshot } from "./snapshots.js";
/** Same-origin guest transport. City commands are executed by the server. */
export class RegionClient extends EventTarget {
  constructor(base = new URL("./", location.href)) {
    super();
    this.base = new URL(base);
    this.stopped = false;
    this.retry = 1000;
    this.snapshots = new Map();
    this.sequences = new Map();
    this.watching = null;
  }
  async request(path, body) {
    const response = await fetch(new URL(`api/${path}`, this.base), {
      method: body === undefined ? "GET" : "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        ...(path === "regions" ? { "X-SimCity-Region-Templates": "1" } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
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
  async start() {
    await this.request("session", {});
    this.connect();
    return this.regions();
  }
  async regions(fresh = false) {
    if (!fresh && this.regionCache && Date.now() - this.regionCachedAt < 300000)
      return this.regionCache;
    this.regionCache = await this.request("regions");
    this.regionCachedAt = Date.now();
    return this.regionCache;
  }
  path(region, uid) {
    return `regions/${encodeURIComponent(region)}/cities/${uid}`;
  }
  async city(region, uid) {
    const key = this.path(region, uid),
      previous = this.snapshots.get(key),
      sequence = (this.sequences.get(key) || 0) + 1;
    this.sequences.set(key, sequence);
    const snapshot = mergeSnapshot(
      await this.request(
        key + (previous?.layoutKey ? `?layout=${previous.layoutKey}` : ""),
      ),
      previous,
    );
    if (this.sequences.get(key) === sequence) this.snapshots.set(key, snapshot);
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
    return this.request(`${this.path(region, uid)}/commands`, {
      ...command,
      revision,
      id,
    });
  }
  connect() {
    if (this.stopped) return;
    const url = new URL("ws", this.base);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    this.socket = new WebSocket(url);
    this.socket.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === "connected") {
          this.retry = 1000;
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
        this.retry = Math.min(30000, this.retry * 2);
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
