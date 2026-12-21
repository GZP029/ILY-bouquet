const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const run = load(
  "math.js", "tulip.js", "lily.js", "hydrangea.js", "wrap.js", "bouquet.js", "swarm.js", "scene.js", "ascii.js", "creatures.js", "insects.js", "garden.js", "change.js", "meadow.js",
);
run(`
  var parts = bouquet.parts("mixed");
  var place = garden.plant(1280, 800, math.random ? (() => { let i = 1; return () => math.random(i++); })() : Math.random);
  var trips = change.flights(parts, place.items, 246);
`);
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

test("the bow goes first, then the paper, then the flowers one by one", () => {
  const starts = run(`[...["ribbon", "paper"].map((k) => change.leaving(parts.find((p) => p.kind === k))[0]),
    ...[8, 4, 0].map((n) => change.leaving(parts.find((p) => p.flower === n && p.kind === "petal"))[0])]`);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] > starts[i - 1], `${starts}`);
});

test("a part is whole when its undoing begins, and empty when it ends", () => {
  const [whole, empty, span] = run(`(() => {
    const p = parts.find((p) => p.kind === "petal");
    const [a, b] = change.leaving(p);
    return [change.left(p, a, 3), change.left(p, b, 3), 3];
  })()`);
  assert.ok(whole >= span && empty <= 0);
});

test("the landscape appears from the bottom up", () => {
  const halves = run(`garden.groups.filter((g) => g !== "fireflies").map((g) => {
    let k = 0;
    for (; k < 40 && change.reveal(g, k) < 0.5; k += 0.1);
    return k;
  })`);
  for (let i = 1; i < halves.length; i++) assert.ok(halves[i] > halves[i - 1], `${halves}`);
  assert.ok(run("garden.groups.every((g) => change.reveal(g, 0) === 0 && change.reveal(g, change.done) === 1)"));
});

test("every word leaves the bouquet as its printed twin goes, and has time to fly", () => {
  const bad = run(`trips.filter((f) => {
    const p = parts[f.part];
    const [a, b] = change.leaving(p);
    return !(f.depart >= a && f.depart <= b && f.land - f.depart > 1.5 && f.land <= change.done);
  }).length`);
  assert.equal(bad, 0);
  assert.ok(run("trips.length") > 4000 && run("trips.length") < 8000);
});

test("each word lands on one character of the landscape, just as it appears", () => {
  assert.equal(run("new Set(trips.map((f) => f.item)).size === trips.length"), true);
  const off = run(`trips.map((f) => {
    const i = f.item;
    const shown = change.reveal(i.group, f.land) * 1.16 - i.when;
    return shown > 0 && shown < 0.16;
  }).filter((ok) => !ok).length`);
  assert.equal(off, 0);
});

test("petals become flowers, green becomes grass, and the ribbon becomes the moon and stars", () => {
  const kinds = (group) => run(`[...new Set(trips.filter((f) => f.item.group === "${group}").map((f) => parts[f.part].kind))]`);
  assert.ok(kinds("flowers").every((k) => k === "petal" || k === "center"), `${kinds("flowers")}`);
  assert.ok(kinds("grass").includes("stem") && !kinds("grass").includes("petal"));
  assert.deepEqual([...kinds("moon")], ["ribbon"]);
  assert.deepEqual([...kinds("sky")], ["ribbon"]);
  const blue = run(`trips.filter((f) => f.item.group === "ocean").map((f) => f.color[2] - f.color[0])`);
  assert.ok(mean([...blue]) > 0.1, `${mean([...blue])}`);
});

test("flowers take words of about their own color", () => {
  const far = "(a, b) => Math.hypot(...a.map((c, i) => c - b[i]))";
  const [matched, mixed] = run(`(() => {
    const far = ${far};
    const list = trips.filter((f) => f.item.group === "flowers");
    const sum = (shift) => list.reduce((s, f, i) => s + far(f.color, list[(i + shift) % list.length].item.color), 0) / list.length;
    return [sum(0), sum(997)];
  })()`);
  assert.ok(matched < mixed * 0.75, `${matched} ${mixed}`);
});

test("the butterflies and the bee go down to the garden without jumps, and rest on different flowers", () => {
  const { jump, modes, seats, inside } = run(`(() => {
    const page = { w: 1280, h: 800 };
    const guest = (kind, at) => ({ kind, at, mode: "resting", pose: { ahead: [1, 0, 0], back: [0, 0.7, 0.7] }, faces: 1, marks: Array.from({ length: 64 }, () => ({ age: Infinity, at: [0, 0, 0] })), trail: { life: 2, cell: 8, glyphs: [1], colors: [[1, 1, 1]] }, next: 0, since: 0, clock: 0, rested: 0 });
    const guests = [guest("butterfly", [500, -300, 1]), guest("butterfly", [700, -350, 1]), guest("bee", [600, -250, 1]), guest("butterfly", [1100, -300, 1])];
    let seed = 1;
    const life = meadow.create(guests, { random: () => math.random(seed++) });
    let jump = 0;
    const until = change.done + 5;
    for (let k = 0; k < until; k += 0.02) {
      const before = guests.map((g) => [...g.at]);
      life.update(k, 0.02, place, page);
      guests.forEach((g, i) => (jump = Math.max(jump, Math.hypot(g.at[0] - before[i][0], g.at[1] - before[i][1]))));
    }
    return {
      jump, modes: guests.map((g) => g.mode), seats: new Set(guests.map((g) => g.seat)).size,
      inside: guests.every((g) => -g.at[1] > place.horizon && -g.at[1] < 800),
    };
  })()`);
  assert.ok(jump < 25, `${jump}`);
  assert.ok([...modes].filter((m) => m === "resting").length >= 2, `${modes}`);
  assert.equal(seats, 4);
  assert.ok(inside);
});

test("a word that splits into several shows only once where it was printed", () => {
  const [words, firsts] = run(`[
    new Set(trips.map((f) => [f.part, f.u, f.v].join())).size,
    new Set(trips.filter((f) => !f.copy).map((f) => [f.part, f.u, f.v].join())).size,
  ]`);
  assert.equal(firsts, words);
  assert.equal(run("trips.filter((f) => !f.copy).length"), words);
});
