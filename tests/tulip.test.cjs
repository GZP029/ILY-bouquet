const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const run = load("math.js", "tulip.js");
const tulip = run("tulip");
const names = ["flame", "sunset", "peony", "ivory"];
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
const radius = ([x, , z]) => Math.hypot(x, z);
const turn = ([x, , z]) => (Math.atan2(x, z) * 180) / Math.PI;
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const petals = (name) => tulip.parts(name).filter((p) => p.kind === "petal");
const widest = (p, open) => Math.max(...steps(40).map((v) => radius(p.position(0, v, open))));

test("the versions match the four reference photos", () => {
  assert.deepEqual(Object.keys(tulip.versions), names);
});

for (const name of names) {
  test(`${name} has the right parts`, () => {
    const parts = tulip.parts(name);
    const count = (kind) => parts.filter((p) => p.kind === kind).length;
    assert.equal(count("petal"), name === "peony" ? 14 : 6);
    assert.equal(count("stem"), 1);
    assert.ok(count("leaf") >= 2);
    assert.equal(new Set(parts.map((p) => p.id)).size, parts.length);
  });

  test(`${name} has usable positions and colors everywhere`, () => {
    for (const part of tulip.parts(name))
      for (const u of [-1, 0, 1])
        for (const v of [0, 0.5, 1]) {
          for (const open of [0, 0.5, 1]) assert.ok([...part.position(u, v, open)].every(Number.isFinite));
          assert.ok([...part.color(u, v)].every((c) => c >= 0 && c <= 1));
        }
  });

  test(`${name} opens from a slim bud into a cup`, () => {
    const outer = petals(name).slice(0, 6);
    for (const p of outer) assert.ok(widest(p, 0) < 0.3, `bud ${widest(p, 0)}`);
    const open = Math.max(...outer.map((p) => widest(p, 1)));
    assert.ok(open > 0.38 && open < 0.6, `open ${open}`);
    for (const p of outer) assert.ok(radius(p.position(0, 1, 1)) < 1.15 * widest(p, 1));
  });

  test(`${name} alternates two rings and leaves no gaps`, () => {
    const outer = petals(name).slice(0, 6);
    const angles = outer.map((p) => turn(p.position(0, 0.5, 1)));
    for (const a of angles.slice(0, 3)) {
      const nearest = Math.min(...angles.slice(3).map((b) => apart(a, b)));
      assert.ok(Math.abs(nearest - 60) < 8, `${nearest}`);
    }
    const covered = outer.flatMap((p) => steps(60).map((k) => turn(p.position(2 * k - 1, 0.5, 1))));
    covered.sort((a, b) => a - b);
    const gaps = covered.map((a, i) => (i ? a - covered[i - 1] : a + 360 - covered.at(-1)));
    assert.ok(Math.max(...gaps) < 20, `${Math.max(...gaps)}`);
  });
}

test("the stem meets the flower and starts below it", () => {
  const stem = tulip.parts("ivory").find((p) => p.kind === "stem");
  const middle = (v) => stem.position(0, v, 1).map((c, i) => (c + stem.position(1, v, 1)[i]) / 2);
  assert.ok(Math.hypot(...middle(1)) < 0.02);
  assert.ok(middle(0)[1] < -1.2);
});

test("the leaves stay small beside the flower", () => {
  for (const leaf of tulip.parts("ivory").filter((p) => p.kind === "leaf")) {
    const points = steps(20).flatMap((v) => [-1, 0, 1].map((u) => leaf.position(u, v, 1)));
    const heights = points.map((p) => p[1]);
    assert.ok(Math.max(...heights) - Math.min(...heights) < 0.7);
    assert.ok(Math.max(...points.map(radius)) < 0.4);
  }
});

test("flame is red at the heart and yellow at the rim", () => {
  const [petal] = petals("flame");
  const [low, high, edge] = [petal.color(0, 0.1), petal.color(0, 0.95), petal.color(1, 0.6)];
  assert.ok(low[0] - low[1] > high[0] - high[1] + 0.4);
  assert.ok(edge[0] > 0.9 && edge[1] > 0.7 && edge[2] < 0.2);
});
