const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const run = load("math.js", "tulip.js", "lily.js", "hydrangea.js", "wrap.js", "bouquet.js");
const distance = (a, b) => Math.hypot(...a.map((c, i) => c - b[i]));
const seeded = (seed) => `(() => { let s = ${seed}; return () => (s = (s * 16807) % 2147483647) / 2147483647; })()`;
const make = (seed) => run(`bouquet.parts("mixed", ${seeded(seed)})`);
const flowersOf = (parts) => {
  const all = new Map();
  for (const p of parts) if (p.flower != null) all.set(p.flower, [...(all.get(p.flower) || []), p]);
  return [...all.values()];
};

test("the bouquet has nine flowers: three of each kind", () => {
  const flowers = flowersOf(make(7));
  assert.equal(flowers.length, 9);
  const kinds = flowers.map((f) => f[0].type).sort();
  assert.deepEqual(kinds, ["hydrangea", "hydrangea", "hydrangea", "lily", "lily", "lily", "tulip", "tulip", "tulip"]);
});

test("no color version repeats in a bouquet, and replays differ", () => {
  const mixes = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    const flowers = flowersOf(make(seed));
    const names = flowers.map((f) => f[0].type + ":" + f[0].version);
    assert.equal(new Set(names).size, 9, names.join());
    mixes.add(names.join());
  }
  assert.ok(mixes.size >= 8, `${mixes.size}`);
});

test("every part has its own id and usable positions", () => {
  const parts = make(3);
  assert.equal(new Set(parts.map((p) => p.id)).size, parts.length);
  for (const part of parts)
    for (const [u, v] of [[-1, 0], [0, 0.5], [1, 1]])
      for (const open of [0, 1]) assert.ok([...part.position(u, v, open)].every(Number.isFinite));
});

test("the stems gather at the bottom and the heads spread apart", () => {
  const flowers = flowersOf(make(5));
  const stems = flowers.map((f) => f.find((p) => p.kind === "stem"));
  for (const s of stems) assert.ok(distance(s.position(0, 0, 1), [0, -bouquetLength(), 0]) < 0.3);
  const heads = stems.map((s) => s.position(0, 1, 1));
  for (let i = 0; i < heads.length; i++)
    for (let j = i + 1; j < heads.length; j++) assert.ok(distance(heads[i], heads[j]) > 0.45, `${i} ${j}`);
});

function crowding(parts) {
  const flowers = flowersOf(parts);
  const cloud = (flower) => {
    const out = [];
    for (const p of flower)
      if (p.kind === "petal") for (let v = 0.1; v <= 1; v += 0.15) for (let u = -1; u <= 1; u += 0.4) out.push(p.position(u, v, 1));
    return out;
  };
  const clouds = flowers.map(cloud);
  let [inside, all] = [0, 0];
  flowers.forEach((flower, n) => {
    if (flower[0].type !== "tulip") return;
    const foot = flower.find((p) => p.kind === "stem").position(0, 1, 1);
    const middle = [0, 1, 2].map((i) => clouds[n].reduce((sum, p) => sum + p[i], 0) / clouds[n].length);
    const long = distance(middle, foot);
    const axis = middle.map((c, i) => (c - foot[i]) / long);
    const where = (p) => {
      const up = p.reduce((sum, c, i) => sum + (c - foot[i]) * axis[i], 0);
      return [Math.floor(up / 0.08), Math.hypot(...p.map((c, i) => c - foot[i] - axis[i] * up))];
    };
    const wide = {};
    for (const [row, r] of clouds[n].map(where)) wide[row] = Math.max(wide[row] ?? 0, r);
    clouds.forEach((other, k) => {
      if (k === n) return;
      for (const [row, r] of other.map(where)) inside += r < (wide[row] ?? 0);
      all += other.length;
    });
  });
  return inside / all;
}

const bouquetLength = () => run("bouquet.length");

test("the tulips leave room for the flowers around them", () => {
  for (const seed of [2, 3, 5, 7]) {
    const share = crowding(make(seed));
    assert.ok(share < 0.0025, `${share} with ${seed}`);
  }
});
