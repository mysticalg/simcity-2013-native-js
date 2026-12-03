/** Same-origin guest transport. City commands are executed by the server. */
export class RegionClient extends EventTarget {
  constructor(base = new URL("./", location.href)) {
    super();
    this.base = new URL(base);
    this.stopped = false;
    this.retry = 1000;
  }
  async request(path, body) {
    const response = await fetch(new URL(`api/${path}`, this.base), {
      method: body === undefined ? "GET" : "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok)
      throw Error(result.error || `Region service: ${response.status}`);
    return result;
  }
  async start() {
    await this.request("session", {});
    this.connect();
    return this.regions();
  }
  regions() {
    return this.request("regions");
  }
  path(region, uid) {
    return `regions/${encodeURIComponent(region)}/cities/${uid}`;
  }
  city(region, uid) {
    return this.request(this.path(region, uid));
  }
  claim(region, uid) {
    return this.request(`${this.path(region, uid)}/claim`, {});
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
        if (message.type === "connected") this.retry = 1000;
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
