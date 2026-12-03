import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { roadSurfaces, roadWidth } from "../src/road-surfaces.js";
import { City } from "../src/simulation.js";
const json = (p) =>
  JSON.parse(readFileSync(new URL("../assets/" + p, import.meta.url)));
const profiles = json("roads/catalog.json");
test("original avenue and street ribbons preserve their recovered dimensions and atlas intervals", () => {
  const avenue = {
    sourceEntry: 0x82e62ca6,
    a: { x: 0, y: 0 },
    b: { x: 16, y: 0 },
  };
  assert.equal(roadWidth(profiles, avenue), 48);
  assert.equal(roadWidth(profiles, {}), 24);
  const result = roadSurfaces([avenue], profiles, (x, y) => y / 10);
  assert.equal(result.batches.size, 2);
  assert.equal(result.fallback.length, 0);
  const positions = [...result.batches.values()].flatMap((b) => b.positions);
  const ys = positions.filter((_, i) => i % 3 === 1);
  assert.equal(Math.min(...ys), -24);
  assert.equal(Math.max(...ys), 24);
  for (let i = 0; i < positions.length; i += 3)
    assert.ok(
      Math.abs(positions[i + 2] - (positions[i + 1] / 10 + 0.16)) < 1e-6,
    );
  const split = roadSurfaces(
    [
      { ...avenue, b: { x: 8, y: 0 } },
      { ...avenue, a: { x: 8, y: 0 } },
    ],
    profiles,
  );
  const vertices = (surfaces) =>
    [...surfaces.batches].map(([id, b]) => [
      id,
      [
        ...new Set(
          b.uv
            .map((_, i) =>
              i % 2 === 0
                ? `${b.positions[(i / 2) * 3]},${b.positions[(i / 2) * 3 + 1]}:${b.uv[i]},${b.uv[i + 1]}`
                : null,
            )
            .filter(Boolean),
        ),
      ].sort(),
    ]);
  assert.deepEqual(vertices(split), vertices(result));
});
test("new zoning clears the complete native avenue surface and wider street collision blocks overlap", () => {
  const city = new City(json("catalog.json"), json("rules/economy.json"), {
    roadTypes: profiles,
    roads: [
      {
        id: 0,
        gateway: true,
        sourceEntry: 0x82e62ca6,
        a: { x: -500, y: 0 },
        b: { x: 500, y: 0 },
      },
    ],
  });
  const lot = city.parcel({ x: 0, y: 50 }, "r");
  assert.equal(city.canPlace(lot), "");
  assert.ok(lot.y - lot.h / 2 >= 26);
  assert.equal(
    city.canPlace({ ...lot, y: lot.y - 4 }),
    "Keep the building clear of the road.",
  );
  assert.equal(city.plop({ x: 0, y: 50 }, "r").ok, true);
  assert.equal(city.road({ x: -100, y: 32 }, { x: 100, y: 32 }).ok, false);
});
