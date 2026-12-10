import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";

const digest = (value) => createHash("sha256").update(value).digest("hex");
const token = () => randomBytes(32).toString("base64url");
export class RegionStore {
  constructor(path, { now = () => Date.now(), sessionDays = 30 } = {}) {
    this.now = now;
    this.sessionMs = sessionDays * 86400000;
    this.db = new DatabaseSync(path);
    this.db
      .exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS guests(id TEXT PRIMARY KEY, created INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY, guest TEXT NOT NULL REFERENCES guests(id), expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS regions(id TEXT PRIMARY KEY, name TEXT NOT NULL, template TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sites(region TEXT NOT NULL REFERENCES regions(id), uid INTEGER NOT NULL, name TEXT NOT NULL,
        owner TEXT REFERENCES guests(id), state TEXT, revision INTEGER NOT NULL DEFAULT 0, updated INTEGER,
        PRIMARY KEY(region,uid));
      CREATE TABLE IF NOT EXISTS actions(region TEXT NOT NULL, uid INTEGER NOT NULL, id TEXT NOT NULL,
        guest TEXT NOT NULL, result TEXT NOT NULL, PRIMARY KEY(region,uid,id),
        FOREIGN KEY(region,uid) REFERENCES sites(region,uid));`);
    if(!this.db.prepare('PRAGMA table_info(sites)').all().some(column=>column.name==='protected'))
      this.db.exec('ALTER TABLE sites ADD COLUMN protected INTEGER NOT NULL DEFAULT 0');
    if(!this.db.prepare('PRAGMA table_info(guests)').all().some(column=>column.name==='displayName'))
      this.db.exec("ALTER TABLE guests ADD COLUMN displayName TEXT NOT NULL DEFAULT 'Guest mayor'");
  }
  transaction(fn) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  seedRegion({ id, name, template, sites }) {
    this.transaction(() => {
      this.db
        .prepare("INSERT OR IGNORE INTO regions VALUES(?,?,?)")
        .run(id, name, template);
      const insert = this.db.prepare(
        "INSERT OR IGNORE INTO sites(region,uid,name) VALUES(?,?,?)",
      );
      for (const site of sites) insert.run(id, site.uid, site.name);
    });
  }
  session(secret) {
    if (typeof secret !== "string" || secret.length > 128) return null;
    return (
      this.db
        .prepare(
          "SELECT guest,expires FROM sessions WHERE hash=? AND expires>?",
        )
        .get(digest(secret), this.now()) ?? null
    );
  }
  createSession() {
    const secret = token(),
      guest = token(),
      now = this.now();
    this.transaction(() => {
      this.db.prepare("INSERT INTO guests(id,created) VALUES(?,?)").run(guest, now);
      this.db
        .prepare("INSERT INTO sessions VALUES(?,?,?)")
        .run(digest(secret), guest, now + this.sessionMs);
    });
    return { secret, guest, expires: now + this.sessionMs };
  }
  linkedSession(guest){
    if(!this.db.prepare('SELECT id FROM guests WHERE id=?').get(guest))throw Error('Unknown guest');
    const secret=token(),expires=this.now()+this.sessionMs;
    this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(secret),guest,expires);
    return {secret,guest,expires};
  }
  displayName(guest){return this.db.prepare('SELECT displayName FROM guests WHERE id=?').get(guest)?.displayName||'Guest mayor';}
  setDisplayName(guest,name){
    if(typeof name!=='string'||!name.trim()||name.trim().length>40||/[\u0000-\u001f\u007f]/.test(name))throw Error('invalid_command');
    this.db.prepare('UPDATE guests SET displayName=? WHERE id=?').run(name.trim(),guest);return name.trim();
  }
  listRegions(guest) {
    return this.db
      .prepare("SELECT * FROM regions ORDER BY id")
      .all()
      .map((region) => ({
        ...region,
        sites: this.db
          .prepare(
            "SELECT uid,name,owner,revision,updated,protected FROM sites WHERE region=? ORDER BY uid",
          )
          .all(region.id)
          .map(({ owner, ...site }) => ({
            ...site,
            claimed: !!owner,
            mine: owner === guest,
            editable:!!owner&&(owner===guest||!site.protected),
            creatorName:owner?this.displayName(owner):null,
          })),
      }));
  }
  claim(region, uid, guest, initialState) {
    return this.transaction(() => {
      const site = this.db
        .prepare("SELECT owner FROM sites WHERE region=? AND uid=?")
        .get(region, uid);
      if (!site) return { ok: false, code: "unknown_site" };
      if (site.owner === guest) return { ok: true };
      if (site.owner) return { ok: false, code: "already_claimed" };
      this.db
        .prepare(
          "UPDATE sites SET owner=?,state=?,updated=? WHERE region=? AND uid=? AND owner IS NULL",
        )
        .run(guest, initialState, this.now(), region, uid);
      return { ok: true };
    });
  }
  city(region, uid) {
    return (
      this.db
        .prepare("SELECT * FROM sites WHERE region=? AND uid=?")
        .get(region, uid) ?? null
    );
  }
  // Called with server-validated commands or a canonical, validated simulation
  // checkpoint. Revision, identity and permissions apply to both paths.
  edit(region, uid, guest, revision, actionId, apply, {ownerOnly=false}={}) {
    if (typeof actionId !== "string" || !/^[a-zA-Z0-9_-]{8,80}$/.test(actionId))
      return { ok: false, code: "invalid_action_id" };
    return this.transaction(() => {
      const site = this.city(region, uid);
      if (!site || !site.owner || (site.owner !== guest && (ownerOnly||site.protected)))
        return { ok: false, code: "not_owner" };
      const previous = this.db
        .prepare(
          "SELECT guest,result FROM actions WHERE region=? AND uid=? AND id=?",
        )
        .get(region, uid, actionId);
      if (previous)
        return previous.guest === guest
          ? JSON.parse(previous.result)
          : { ok: false, code: "invalid_action_id" };
      if (revision !== site.revision)
        return { ok: false, code: "stale_revision", revision: site.revision };
      const { state, result } = apply(site.state);
      const response = { ...result, revision: site.revision + 1 };
      this.db
        .prepare(
          "UPDATE sites SET state=?,revision=revision+1,updated=? WHERE region=? AND uid=?",
        )
        .run(state, this.now(), region, uid);
      this.db
        .prepare("INSERT INTO actions VALUES(?,?,?,?,?)")
        .run(region, uid, actionId, guest, JSON.stringify(response));
      return response;
    });
  }
  close() {
    this.db.close();
  }
}
