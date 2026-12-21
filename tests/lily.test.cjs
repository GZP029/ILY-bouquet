const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const run = load("math.js", "lily.js");
const lily = run("lily");
const names = ["stargazer", "white", "orange", "ember", "blush", "midnight"];
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
const radius = ([x, , z]) => Math.hypot(x, z);
const turn = ([x, , z]) => (Math.atan2(x, z) * 180) / Math.PI;
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const kind = (name, k) => lily.parts(name).filter((p) => p.kind === k);
const dark = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];

test("the versions match the six reference photos", () => {
  assert.deepEqual(Object.keys(lily.versions), names);
});

for (const name of names) {
  test(`${name} has the right parts`, () => {
    const parts = lily.parts(name);
    assert.equal(kind(name, "petal").length, 6);
    assert.equal(kind(name, "stem").length, 1);
    assert.equal(kind(name, "center").length, 7);
    assert.ok(kind(name, "leaf").length >= 5);
    assert.equal(new Set(parts.map((p) => p.id)).size, parts.length);
  });

  test(`${name} has usable positions and colors everywhere`, () => {
    for (const part of lily.parts(name))
      for (const u of [-1, -0.3, 0, 1])
        for (const v of [0, 0.4, 1]) {
          for (const open of [0, 0.5, 1]) assert.ok([...part.position(u, v, open)].every(Number.isFinite));
          assert.ok([...part.color(u, v)].every((c) => c >= 0 && c <= 1));
        }
  });
}

test("the bud is long and slim", () => {
  const points = kind("orange", "petal").flatMap((p) =>
    steps(20).flatMap((v) => [-1, 0, 1].map((u) => p.position(u, v, 0))),
  );
  const wide = Math.max(...points.map(radius));
  const tall = Math.max(...points.map((p) => p[1]));
  assert.ok(wide < 0.16, `${wide}`);
  assert.ok(tall > 3 * wide, `${tall} ${wide}`);
});

test("open, the petals spread into a star with tips curling back", () => {
  for (const p of kind("stargazer", "petal")) {
    const line = steps(40).map((v) => p.position(0, v, 1));
    const tip = line.at(-1);
    assert.ok(radius(tip) > 0.45, `reach ${radius(tip)}`);
    assert.ok(Math.max(...line.map((q) => q[1])) - tip[1] > 0.05, "the tip curls down");
  }
});

test("the six petals point 60 degrees apart and the stamens sit between them", () => {
  const petals = kind("white", "petal").map((p) => turn(p.position(0, 0.6, 1))).sort((a, b) => a - b);
  petals.forEach((a, i) => {
    const gap = i ? a - petals[i - 1] : a + 360 - petals.at(-1);
    assert.ok(Math.abs(gap - 60) < 6, `${gap}`);
  });
  const centers = kind("white", "center");
  const stamens = centers.filter((p) => radius(p.position(0, 1, 1)) > 0.08);
  assert.equal(stamens.length, 6);
  for (const s of stamens) {
    const a = turn(s.position(0, 1, 1));
    assert.ok(Math.min(...petals.map((b) => apart(a, b))) > 15);
  }
  for (const c of centers) assert.ok(radius(c.position(0, 1, 0)) < 0.1);
});

test("open petals stay within their own sixth of the circle, so neighbors never cross", () => {
  for (const name of names)
    for (const p of kind(name, "petal")) {
      const middle = (open) => (v) => turn(p.position(0, v, open));
      for (const open of [0.5, 0.75, 1])
        for (const v of steps(40).slice(1))
          for (const u of [-1, 1]) {
            const off = apart(turn(p.position(u, v, open)), middle(open)(v));
            assert.ok(off < 30, `${name} petal ${p.id} open ${open} v ${v.toFixed(2)}: ${off.toFixed(1)}`);
          }
    }
});

test("an unknown version falls back to the first one", () => {
  assert.equal(lily.parts("nothing")[0].color(0, 0.5).join(), lily.parts("stargazer")[0].color(0, 0.5).join());
});

test("the leaves are small and narrow, and grow from the stem", () => {
  const stem = kind("white", "stem")[0];
  for (const leaf of kind("white", "leaf")) {
    assert.ok(leaf.at > 0 && leaf.at < 0.95);
    const base = leaf.position(0, 0, 1);
    const near = Math.min(...steps(40).map((v) => Math.hypot(...stem.position(0, v, 1).map((c, i) => c - base[i]))));
    assert.ok(near < lily.thick * 2, `${near}`);
    const along = Math.hypot(...leaf.position(0, 1, 1).map((c, i) => c - base[i]));
    assert.ok(along < 0.4, `long ${along}`);
    const across = Math.hypot(...leaf.position(-1, 0.5, 1).map((c, i) => c - leaf.position(1, 0.5, 1)[i]));
    assert.ok(across < 0.12, `wide ${across}`);
  }
});

test("spotted lilies have dark spots inside, the white one has none", () => {
  const shades = (name) => {
    const petal = kind(name, "petal")[0];
    return steps(60).flatMap((v) => steps(30).map((u) => dark(petal.color(2 * u - 1, v)))).sort((a, b) => a - b);
  };
  for (const name of ["stargazer", "orange", "ember"]) {
    const all = shades(name);
    const typical = all[Math.floor(all.length / 2)];
    assert.ok(all[0] < typical - 0.15, `${name} ${all[0]} ${typical}`);
    assert.ok(all[0] > 0.12, `${name} ${all[0]}`);
  }
  assert.ok(shades("white")[0] > 0.75, `${shades("white")[0]}`);
});
