import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { RegionStore } from "../server/store.js";

test("public city ownership, retries and saves survive a database restart", () => {
  const dir = mkdtempSync(join(tmpdir(), "simcity-sql-")),
    path = join(dir, "region.sqlite");
  let store = new RegionStore(path);
  try {
    store.seedRegion({
      id: "cape",
      name: "Cape Trinity",
      template: "CapeTrinity",
      sites: [{ uid: 1026, name: "Trinity Point" }],
    });
    const alice = store.createSession(),
      bob = store.createSession();
    assert.equal(store.session(alice.secret).guest, alice.guest);
    assert.equal(store.session("invalid"), null);
    assert.deepEqual(store.claim("cape", 1026, alice.guest, '{"cash":50000}'), {
      ok: true,
    });
    assert.equal(
      store.claim("cape", 1026, bob.guest, "{}").code,
      "already_claimed",
    );
    store.db.exec('UPDATE sites SET protected=1');
    assert.equal(
      store.edit("cape", 1026, bob.guest, 0, "command_01", () => {
        throw Error("must not run");
      }).code,
      "not_owner",
    );
    let applications = 0;
    const build = (state) => {
      applications++;
      return {
        state: JSON.stringify({ cash: JSON.parse(state).cash - 100 }),
        result: { ok: true },
      };
    };
    assert.deepEqual(
      store.edit("cape", 1026, alice.guest, 0, "command_01", build),
      { ok: true, revision: 1 },
    );
    assert.deepEqual(
      store.edit("cape", 1026, alice.guest, 0, "command_01", build),
      { ok: true, revision: 1 },
    );
    assert.equal(applications, 1);
    assert.equal(
      store.edit("cape", 1026, alice.guest, 0, "command_02", build).code,
      "stale_revision",
    );
    assert.throws(() =>
      store.edit("cape", 1026, alice.guest, 1, "command_03", () => {
        throw Error("simulation failed");
      }),
    );
    assert.equal(store.city("cape", 1026).revision, 1);
    store.close();
    store = new RegionStore(path);
    assert.equal(JSON.parse(store.city("cape", 1026).state).cash, 49900);
    assert.equal(store.session(alice.secret).guest, alice.guest);
    const listing = store.listRegions(bob.guest);
    assert.equal(listing[0].sites[0].claimed, true);
    assert.equal(listing[0].sites[0].mine, false);
    assert.equal("owner" in listing[0].sites[0], false);
  } finally {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("expired sessions cannot recover an editing identity", () => {
  let now = 1000;
  const store = new RegionStore(":memory:", { now: () => now, sessionDays: 1 });
  try {
    const session = store.createSession();
    now += 86400001;
    assert.equal(store.session(session.secret), null);
  } finally {
    store.close();
  }
});
