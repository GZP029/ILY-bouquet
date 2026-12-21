const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const run = load("math.js", "hydrangea.js");
const hydrangea = run("hydrangea");
const names = ["picotee", "violet", "ocean"];
const steps = (n) => Array.from({ length: n + 1 }, (_, i) => i / n);
const kind = (name, k) => hydrangea.parts(name).filter((p) => p.kind === k);
const distance = (a, b) => Math.hypot(...a.map((c, i) => c - b[i]));
const middle = (p, open = 1) => p.position(0, 0, open);
const average = (p) => {
  const all = steps(8).flatMap((u) => [0.3, 0.7].map((v) => p.color(2 * u - 1, v)));
  return [0, 1, 2].map((i) => all.reduce((s, c) => s + c[i], 0) / all.length);
};

test("the versions match the three reference photos", () => {
  assert.deepEqual(Object.keys(hydrangea.versions), names);
});

for (const name of names) {
  test(`${name} has the right parts`, () => {
    const parts = hydrangea.parts(name);
    assert.ok(kind(name, "petal").length >= 80);
    assert.equal(kind(name, "center").length, 1);
    assert.equal(kind(name, "stem").length, 1);
    assert.ok(kind(name, "leaf").length >= 4);
    assert.equal(new Set(parts.map((p) => p.id)).size, parts.length);
  });

  test(`${name} has usable positions and colors everywhere`, () => {
    for (const part of hydrangea.parts(name))
      for (const u of [-1, -0.3, 0, 1])
        for (const v of [0, 0.4, 1]) {
          for (const open of [0, 0.5, 1]) assert.ok([...part.position(u, v, open)].every(Number.isFinite));
          assert.ok([...part.color(u, v)].every((c) => c >= 0 && c <= 1));
        }
  });
}

test("the florets cover a dome", () => {
  const florets = kind("ocean", "petal");
  const core = kind("ocean", "center")[0];
  const top = core.position(0, 1, 1);
  const bottom = core.position(0, 0, 1);
  const center = top.map((c, i) => (c + bottom[i]) / 2);
  const radius = distance(top, center);
  for (let k = 0; k < 200; k++) {
    const polar = Math.acos(1 - (1 - Math.cos((100 * Math.PI) / 180)) * ((k + 0.5) / 200));
    const around = k * 2.39996;
    const point = [Math.sin(polar) * Math.sin(around), Math.cos(polar), Math.sin(polar) * Math.cos(around)].map(
      (c, i) => center[i] + c * radius,
    );
    const nearest = Math.min(...florets.map((f) => distance(middle(f), point)));
    assert.ok(nearest < 0.13, `${(polar * 180) / Math.PI} degrees: ${nearest}`);
  }
});

test("florets open from small buds, and lower ones open and are built first", () => {
  const florets = kind("violet", "petal");
  for (const f of florets) {
    const size = (open) => Math.max(...steps(12).map((u) => distance(f.position(2 * u - 1, 1, open), middle(f, open))));
    assert.ok(size(1) > 2 * size(0), `${size(1)} ${size(0)}`);
    assert.ok(Array.isArray(f.when) && f.when[1] > f.when[0]);
  }
  const byHeight = [...florets].sort((a, b) => middle(a)[1] - middle(b)[1]);
  const third = Math.floor(florets.length / 3);
  const [low, high] = [byHeight.slice(0, third), byHeight.slice(-third)];
  const mean = (list, get) => list.reduce((s, f) => s + get(f), 0) / list.length;
  assert.ok(low.length && high.length);
  assert.ok(mean(low, (f) => f.delay) < mean(high, (f) => f.delay));
  assert.ok(mean(low, (f) => f.when[0]) < mean(high, (f) => f.when[0]));
});

test("a touched floret moves by only a little of its own size", () => {
  const reach = Math.tan((14 * Math.PI) / 180);
  for (const f of kind("ocean", "petal")) {
    const ring = steps(16).map((u) => f.position(2 * u - 1, 0, 1));
    const center = [0, 1, 2].map((i) => ring.reduce((s, p) => s + p[i], 0) / ring.length);
    const size = Math.max(...steps(32).map((u) => distance(f.position(2 * u - 1, 1, 1), center)));
    assert.ok(f.give * reach < 0.25 * size, `${f.give * reach} ${size}`);
  }
});

test("picotee florets are double", () => {
  const lobes = (name) => {
    const f = kind(name, "petal")[0];
    const reach = steps(360).map((u) => distance(f.position(2 * u - 1, 1, 1), middle(f)));
    return reach.filter((r, i) => i > 0 && i < 360 && r > reach[i - 1] && r >= reach[i + 1]).length;
  };
  assert.ok(lobes("picotee") > lobes("ocean"), `${lobes("picotee")} ${lobes("ocean")}`);
  assert.ok(lobes("ocean") >= 4);
});

test("ocean is mostly blue with some near-white florets", () => {
  const colors = kind("ocean", "petal").map(average);
  const blue = colors.filter(([r, g, b]) => b > r * 1.3).length;
  const white = colors.filter((c) => Math.min(...c) > 0.82).length;
  assert.ok(blue > colors.length * 0.6, `${blue}`);
  assert.ok(white >= 5, `${white}`);
});

test("violet mixes blue-violet and magenta florets", () => {
  const colors = kind("violet", "petal").map(average);
  const bluish = colors.filter(([r, , b]) => b > r * 1.2).length;
  const magenta = colors.filter(([r, , b]) => r > b * 0.95).length;
  assert.ok(bluish >= 15 && magenta >= 10, `${bluish} ${magenta}`);
});

test("the leaves are broad, oval and small", () => {
  for (const leaf of kind("picotee", "leaf")) {
    const base = leaf.position(0, 0, 1);
    const along = distance(leaf.position(0, 1, 1), base);
    const across = Math.max(...steps(10).map((v) => distance(leaf.position(-1, v, 1), leaf.position(1, v, 1))));
    assert.ok(along < 0.4, `${along}`);
    assert.ok(across > 0.4 * along, `${across} ${along}`);
  }
});

test("an unknown version falls back to the first one", () => {
  assert.equal(hydrangea.parts("nothing")[0].color(0, 0.5).join(), hydrangea.parts("picotee")[0].color(0, 0.5).join());
});
