const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const run = load("math.js", "tulip.js", "lily.js", "hydrangea.js", "ascii.js", "garden.js");
const garden = run("garden");

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const shapes = [[1280, 800], [1920, 1080], [2560, 1080], [390, 844], [844, 390], [768, 1024]];
const quiet = { plant() {}, draw() {} };
function stage({ seed = 7, w = 1280, h = 800, ...options } = {}) {
  const land = garden.create(quiet, { random: seeded(seed), ...options });
  land.layout(w, h);
  let time = 0;
  const play = (seconds, each = () => {}, dt = 1 / 30) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      land.update((time += dt), dt);
      each(time);
    }
  };
  return { land, play };
}
const of = (items, group) => items.filter((i) => i.group === group);

for (const [w, h] of shapes)
  test(`every character of a ${w}x${h} scene has a group, a home, a glyph, a color and a size`, () => {
    const { items } = garden.plant(w, h, seeded(3));
    assert.equal([...new Set(items.map((i) => i.group))].sort().join(), [...garden.groups].sort().join());
    for (const item of items) {
      assert.ok([item.x, item.y, item.size, item.tilt, item.strength].every(Number.isFinite), JSON.stringify(item));
      assert.ok(garden.glyphs.includes(item.glyph) && item.glyph.length === 1, item.glyph);
      assert.ok(item.color.length === 3 && item.color.every((c) => c >= 0 && c <= 1), `${item.color}`);
      assert.ok(item.size >= 3.5 && item.size <= 32, `${item.group} ${item.glyph} ${item.size}`);
      assert.ok(item.when >= 0 && item.when <= 1, `${item.when}`);
    }
    assert.ok(items.length > 3000 && items.length < 26000, `${items.length}`);
  });

for (const [w, h] of shapes)
  test(`a ${w}x${h} scene is typed on one grid, upright, one character per cell`, () => {
    const { items, cols, rows, cw, ch, data } = garden.plant(w, h, seeded(6));
    assert.ok(Math.abs(cols * cw - w) < 1e-6 && Math.abs(rows * ch - h) < 1e-6);
    assert.ok(ch / cw > 1.5 && ch / cw < 1.85, `${ch / cw}`);
    const taken = new Set();
    for (const { x, y, tilt, size } of items) {
      const [c, r] = [x / cw - 0.5, y / ch - 0.5];
      assert.ok(Math.abs(c - Math.round(c)) < 1e-6 && Math.abs(r - Math.round(r)) < 1e-6);
      assert.ok(tilt === 0 && size === cw);
      taken.add(Math.round(r) * cols + Math.round(c));
    }
    assert.equal(taken.size, items.length);
    for (let i = 0; i < cols * rows; i++) if (!taken.has(i)) assert.equal(data[4 * i] + data[4 * i + 1] + data[4 * i + 2] + data[4 * i + 3], 0);
  });

test("the picture is typed again at most 30 times a second", () => {
  const { land, play } = stage();
  play(20);
  const before = land.painted;
  play(1, () => land.draw(), 1 / 120);
  assert.ok(land.painted - before >= 24 && land.painted - before <= 32, `${land.painted - before}`);
});

test("the meadow is below, the ocean behind it and the sky on top", () => {
  for (const [w, h] of shapes) {
    const { items, horizon, moon } = garden.plant(w, h, seeded(5));
    assert.ok(horizon > 0.5 * h && horizon < 0.68 * h);
    for (const i of of(items, "sky")) assert.ok(i.y < horizon);
    for (const i of of(items, "moon")) assert.ok(i.y < horizon && Math.hypot(i.x - moon.x, i.y - moon.y) < 2.7 * moon.r);
    for (const i of of(items, "ocean")) assert.ok(i.y > horizon - i.size && i.y < 0.86 * h);
    for (const i of of(items, "grass")) assert.ok(i.y > horizon);
    const lowest = Math.max(...of(items, "grass").map((i) => i.y));
    assert.ok(lowest > h * 0.97);
  }
});

test("tulips, lilies and hydrangeas stand in the meadow, in many colors", () => {
  for (const seed of [1, 5, 9, 11]) {
    const { flowers } = garden.plant(1280, 800, seeded(seed));
    for (const kind of ["tulip", "lily", "hydrangea"]) {
      const some = flowers.filter((f) => f.kind === kind && f.head > 25);
      assert.ok(some.length >= 2, `${kind} ${seed}`);
      assert.ok(new Set(some.map((f) => f.version)).size >= 2, kind);
    }
  }
});

test("most of the sky stays open for the portrait, and the moon stands aside", () => {
  for (const [w, h] of shapes) {
    const place = garden.plant(w, h, seeded(4));
    const { items, moon } = place;
    const stars = of(items, "sky");
    const cells = place.cols * place.sea;
    assert.ok(stars.length < 0.09 * cells, `${stars.length / cells}`);
    assert.ok(moon.x - moon.r > w * 0.55 && moon.x + moon.r < w * 0.97, `${moon.x}`);
    const levels = stars.map((s) => Math.max(...s.color));
    assert.ok(Math.max(...levels) > 3 * Math.min(...levels));
  }
});

test("near plants are painted over far ones", () => {
  const { plants } = garden.plant(1280, 800, seeded(4));
  assert.ok(plants.length > 500);
  for (let i = 1; i < plants.length; i++) assert.ok(plants[i].foot >= plants[i - 1].foot);
});

test("the same randomness gives the same scene, also after a resize", () => {
  const { land } = stage();
  const before = JSON.stringify(land.items);
  land.layout(700, 900);
  assert.notEqual(JSON.stringify(land.items), before);
  land.layout(1280, 800);
  assert.equal(JSON.stringify(land.items), before);
  assert.notEqual(JSON.stringify(stage({ seed: 8 }).land.items), before);
});

test("the scene appears from the bottom up", () => {
  const { land, play } = stage();
  const full = {};
  assert.deepEqual(Object.values(land.reveal), [0, 0, 0, 0, 0, 0]);
  play(land.settled + 0.1, (t) => {
    for (const g of garden.groups) if (land.reveal[g] >= 1) full[g] ??= t;
  });
  assert.ok(full.grass < full.ocean && full.ocean < full.moon && full.moon < full.sky, JSON.stringify(full));
  assert.ok(full.sky < 16 && full.flowers && full.fireflies);
  const early = (group) => {
    const all = of(land.items, group);
    const mean = (list) => list.reduce((sum, i) => sum + i.y, 0) / list.length;
    return mean(all.filter((i) => i.when < 0.3)) - mean(all.filter((i) => i.when > 0.7));
  };
  for (const group of ["grass", "ocean", "moon", "sky"]) assert.ok(early(group) > 0, group);
});

test("other code can reveal the groups itself", () => {
  const { land, play } = stage({ paced: false });
  land.reveal.ocean = 0.4;
  play(20);
  assert.deepEqual({ ...land.reveal }, { grass: 0, flowers: 0, fireflies: 0, ocean: 0.4, moon: 0, sky: 0 });
});

test("a shooting star crosses the sky every 8 to 20 seconds, irregularly", () => {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const { land, play } = stage({ w, h });
    const starts = [];
    let was = false;
    play(300, (t) => {
      const { meteor } = land;
      if (meteor.active && !was) starts.push(t);
      was = meteor.active;
      if (was) assert.ok(meteor.y < land.horizon * 0.8 && meteor.y > -10, `${meteor.y}`);
    });
    const gaps = starts.slice(1).map((t, i) => t - starts[i]);
    assert.ok(gaps.length > 10);
    assert.ok(gaps.every((g) => g >= 7.9 && g <= 20.1), `${gaps}`);
    assert.ok(Math.max(...gaps) - Math.min(...gaps) > 4);
  }
});

test("fireflies blink, wander, and drift toward the cursor", () => {
  const { land, play } = stage();
  play(20);
  const [low, high] = [Array(land.count).fill(1), Array(land.count).fill(0)];
  play(20, () => {
    for (let i = 0; i < land.count; i++) {
      assert.ok(land.flies[4 * i + 1] > land.horizon * 0.9 && land.flies[4 * i + 1] < 800);
      low[i] = Math.min(low[i], land.flies[4 * i + 2]);
      high[i] = Math.max(high[i], land.flies[4 * i + 2]);
    }
  });
  assert.ok(land.count >= 10);
  assert.ok(high.every((c, i) => c > 0.8 && low[i] < 0.25), `${low} ${high}`);
  const near = () => {
    let sum = 0;
    for (let i = 0; i < land.count; i++) sum += Math.hypot(land.flies[4 * i] - 640, land.flies[4 * i + 1] - 660) < 110;
    return sum;
  };
  let before = 0;
  play(10, () => (before += near()));
  land.pointer(640, 660);
  play(5);
  let after = 0;
  play(10, () => (after += near()));
  assert.ok(after > before * 1.5 && after > 300, `${before} ${after}`);
  land.release();
});

test("under reduced motion all of it is there at once and nothing moves", () => {
  const { land, play } = stage({ still: true });
  play(0.1);
  assert.ok(garden.groups.every((g) => land.reveal[g] === 1));
  const now = () => JSON.stringify([land.clock, [...land.flies], land.meteor.active, land.touch.strength]);
  const before = now();
  land.pointer(640, 700);
  play(60, () => assert.equal(now(), before));
});

test("long and short steps lead to the same place", () => {
  const [a, b] = [stage(), stage()];
  a.play(6, undefined, 1 / 60);
  b.play(6, undefined, 1 / 10);
  assert.deepEqual([...a.land.flies].map((n) => n.toFixed(1)), [...b.land.flies].map((n) => n.toFixed(1)));
});
