const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const { visit } = require("./browser.cjs");
const run = load("math.js", "tulip.js", "lily.js", "hydrangea.js", "wrap.js", "bouquet.js", "ascii.js", "creatures.js", "insects.js");

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const insects = run("insects");
const bouquet = run("bouquet");
const frame = { w: 1280, h: 800 };
const turn = (2 * Math.PI) / 24;

function stage(seed, options = {}) {
  const random = seeded(seed);
  const parts = bouquet.parts("mixed", random);
  const scene = insects.create(parts, { random, ...options });
  const view = { spin: seed, lean: 0.5, scale: 243, origin: [640, 259], glow: 0, pointer: [0, 0], bend: () => [0, 0] };
  let since = 0;
  const play = (seconds, each = () => {}, dt = 1 / 30) => {
    for (let i = 0; i < Math.round(seconds / dt); i++) {
      since += dt;
      if (!options.still) view.spin += turn * dt;
      scene.update(since, dt, view, frame);
      each(since);
    }
  };
  return { parts, scene, view, play };
}
const kinds = (guests) => guests.map((g) => g.kind).sort().join();
const marksOf = (guest) => guest.marks.filter((m) => m.age < guest.trail.life);

test("nobody comes before the bouquet is finished", () => {
  const { scene, view } = stage(3);
  for (const since of [null, -20, -0.1]) scene.update(since, 0.1, view, frame);
  assert.ok(scene.guests.every((g) => g.mode === "away"));
});

test("two butterflies in different colors and one bee come one at a time", () => {
  const { scene, play } = stage(3);
  assert.equal(kinds(scene.guests), "bee,butterfly,butterfly");
  const colors = scene.guests.filter((g) => g.kind === "butterfly").map((g) => g.coloring);
  assert.equal(new Set(colors).size, 2);
  const came = new Map();
  play(20, (since) => scene.guests.forEach((g) => g.mode !== "away" && !came.has(g) && came.set(g, since)));
  const times = [...came.values()].sort((a, b) => a - b);
  assert.equal(times.length, 3);
  assert.ok(times[0] < 2 && times[1] - times[0] > 2 && times[2] - times[1] > 2 && times[2] < 12, `${times}`);
});

test("they start beyond the edges of the screen", () => {
  const { scene, play } = stage(4);
  const first = new Map();
  play(12, () => scene.guests.forEach((g) => g.mode === "flying" && !first.has(g) && first.set(g, [...g.at])));
  assert.equal(first.size, 3);
  for (const [guest, [x]] of first) {
    const half = guest.kind === "bee" ? 0.17 : 0.25;
    const pixel = 640 + 243 * x;
    assert.ok(pixel < -half * 243 || pixel > 1280 + half * 243, `${guest.kind} at ${pixel}`);
  }
});

test("seats are on petals, face outward and up, and lie outside the paper", () => {
  for (let seed = 1; seed <= 4; seed++) {
    const { scene, parts } = stage(seed);
    const papers = parts.filter((p) => p.kind === "paper");
    assert.ok(new Set(scene.seats.map((s) => s.flower)).size >= 6, "enough flowers to choose from");
    const inner = (y) => {
      let narrow = Infinity;
      for (const p of papers)
        for (let i = 0; i <= 12; i++)
          for (let j = 1; j <= 30; j++) {
            const [a, b] = [p.position(i / 6 - 1, (j - 1) / 30, 1), p.position(i / 6 - 1, j / 30, 1)];
            if (Math.min(a[1], b[1]) <= y && Math.max(a[1], b[1]) > y) narrow = Math.min(narrow, Math.hypot(b[0], b[2]));
          }
      return narrow;
    };
    for (const seat of scene.seats) {
      assert.equal(seat.part.kind, "petal");
      assert.ok(seat.normal[1] > 0, `${seat.normal}`);
      const [x, y, z] = seat.at;
      const wall = inner(y);
      assert.ok(wall === Infinity || y > -0.55 || Math.hypot(x, z) > wall, `${seat.type} at ${seat.at}`);
      assert.ok(seat.clear.filter(Boolean).length >= 1);
    }
  }
});

test("while in view, a seat has its flower under a good part of the insect", () => {
  const { scene, parts } = stage(3);
  const dots = new Map();
  for (const p of parts.filter((p) => p.kind === "petal"))
    for (let i = 0; i <= 8; i++)
      for (let j = 0; j <= 8; j++) dots.set(p.flower, [...(dots.get(p.flower) ?? []), p.position(i / 4 - 1, j / 8, 1)]);
  let bare = 0;
  let all = 0;
  for (const seat of scene.seats)
    seat.clear.forEach((clear, k) => {
      if (!clear) return;
      const spin = (k / 24) * 2 * Math.PI;
      const [x, y] = insects.seen(seat.at, spin, 0.5);
      const near = dots.get(seat.flower).map((p) => insects.seen(p, spin, 0.5)).filter((p) => Math.hypot(p[0] - x, p[1] - y) < 0.17);
      const sides = new Set(near.map((p) => (p[0] > x ? 1 : 0) + (p[1] > y ? 2 : 0)));
      all++;
      if (sides.size < 4) bare++;
    });
      assert.ok(bare / all < 0.12, `${bare} of ${all}`);
});

test("never two insects on one flower", () => {
  for (const seed of [2, 9]) {
    const { scene, play } = stage(seed);
    play(150, () => {
      const taken = scene.guests.filter((g) => g.seat).map((g) => g.seat.flower);
      assert.equal(new Set(taken).size, taken.length);
    });
  }
});

test("they fly and rest by turns, and never jump", () => {
  for (const seed of [1, 5]) {
    const { scene, play } = stage(seed);
    const last = new Map();
    const landings = new Map(scene.guests.map((g) => [g, 0]));
    let worst = 0;
    play(180, () => {
      for (const g of scene.guests) {
        if (g.mode === "away") continue;
        const was = last.get(g);
        if (was) {
          worst = Math.max(worst, Math.hypot(...g.at.map((c, i) => c - was.at[i])) * 30);
          if (was.mode === "flying" && g.mode === "resting") landings.set(g, landings.get(g) + 1);
        }
        last.set(g, { at: [...g.at], mode: g.mode });
      }
    });
    assert.ok(worst < 6, `${worst} units a second`);
    for (const [g, n] of landings) assert.ok(n >= 5, `${g.kind} landed ${n} times`);
  }
});

test("in flight they stay in front of the flowers", () => {
  const { scene, view, parts, play } = stage(6);
  const cloud = parts
    .filter((p) => p.kind === "petal" || p.kind === "paper")
    .flatMap((p) => [-0.7, 0, 0.7].flatMap((u) => [0.3, 0.6, 1].map((v) => p.position(u, v, 1))));
  let behind = 0;
  let flying = 0;
  play(90, () => {
    const points = cloud.map((p) => insects.seen(p, view.spin, view.lean));
    for (const g of scene.guests) {
      if (!g.flight) continue;
      const u = g.flight.time / g.flight.span;
      if (u < 0.15 || u > 0.8) continue;
      flying++;
      const [x, y, z] = g.at;
      if (points.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.1 && p[2] > z)) behind++;
    }
  }, 1 / 10);
  assert.ok(flying > 50 && behind / flying < 0.02, `${behind} of ${flying}`);
});

test("they are in sight most of the time, although the bouquet turns", () => {
  const { scene, view, play } = stage(8);
  let [shown, all] = [0, 0];
  let longest = 0;
  const hidden = new Map();
  play(200, (since) => {
    if (since < 20) return;
    for (const g of scene.guests) {
      all++;
      const facing = g.mode === "flying" || insects.seen(g.seat.normal, view.spin, view.lean)[2] > 0.1;
      if (facing) shown++;
      hidden.set(g, facing ? 0 : (hidden.get(g) ?? 0) + 1 / 30);
      longest = Math.max(longest, hidden.get(g));
    }
  });
  assert.ok(shown / all > 0.95, `${shown / all}`);
  assert.ok(longest < 3, `${longest} seconds`);
});

test("trails appear only in flight, stay where they were left, and fade", () => {
  const { scene, play } = stage(7);
  let most = 0;
  let clean = 0;
  const places = new Map();
  play(180, () => {
    for (const g of scene.guests) {
      const marks = marksOf(g);
      most = Math.max(most, marks.length);
      if (g.mode === "resting" && g.rested > g.trail.life) {
        assert.equal(marks.length, 0);
        clean++;
      }
      for (const m of marks) {
        const was = places.get(m);
        if (was && was.age < m.age) assert.deepEqual([...m.at], was.at);
        places.set(m, { age: m.age, at: [...m.at] });
      }
    }
  });
  assert.ok(clean > 0);
  assert.ok(most >= 12 && most <= insects.trailLimit, `${most} marks`);
});

test("marks are spaced by distance, not by frame", () => {
  const spaces = [1 / 60, 1 / 10].map((dt) => {
    const { scene, play } = stage(5);
    play(2.4, () => {}, dt);
    const g = scene.guests[0];
    const marks = marksOf(g).sort((a, b) => a.age - b.age);
    assert.ok(marks.length > 5, `${marks.length}`);
    return marks.length;
  });
  assert.ok(Math.abs(spaces[0] - spaces[1]) <= 3, `${spaces}`);
});

test("a resting insect turns with the bouquet, and stays on its petal", () => {
  const { scene, view, play } = stage(5);
  let [turned, rides] = [0, 0];
  let start = null;
  play(90, () => {
    const g = scene.guests[0];
    if (g.mode !== "resting" || g.rested < 1.5) return (start = null);
    start ??= { back: [...g.pose.back], spin: view.spin };
    const n = insects.seen(g.seat.normal, view.spin, view.lean);
    assert.ok(n.reduce((s, c, i) => s + c * g.pose.back[i], 0) > 0.97, "its back faces the way the petal does");
    if (view.spin - start.spin > 0.8) {
      rides++;
      turned = Math.max(turned, Math.hypot(...g.pose.back.map((c, i) => c - start.back[i])));
    }
  });
  assert.ok(rides > 0 && turned > 0.4, `${rides} ${turned}`);
});

test("the bee faces the way it is going", () => {
  const { scene, play } = stage(11);
  const bee = scene.guests.find((g) => g.kind === "bee");
  let [right, all] = [0, 0];
  let past = [];
  play(120, () => {
    if (bee.mode !== "flying") return (past = []);
    past.push(bee.at[0]);
    const went = bee.at[0] - past[past.length - 16];
    if (!(Math.abs(went) > 0.35)) return;
    all++;
    if (Math.sign(went) === bee.faces) right++;
  });
  assert.ok(all > 60 && right / all > 0.8, `${right} of ${all}`);
});

test("a pointer that comes very close makes an insect take off", () => {
  const { scene, view, play } = stage(3);
  play(20);
  const guest = scene.guests.find((g) => g.mode === "resting") ?? (play(3), scene.guests.find((g) => g.mode === "resting"));
  play(1.1);
  if (guest.mode !== "resting") return;
  guest.stay = 100;
  view.glow = 1;
  view.pointer = [640 + 243 * guest.at[0], 259 - 243 * guest.at[1]];
  play(0.1);
  assert.equal(guest.mode, "flying");
});

test("with reduced motion all three are there at once, resting and still", () => {
  const { scene, view } = stage(3, { still: true });
  scene.update(0, 0, view, frame);
  const look = () => JSON.stringify(scene.guests.map((g) => [g.mode, g.at, g.pose, g.flap, marksOf(g).length]), (key, v) => (typeof v === "number" ? +v.toFixed(9) : v));
  const first = look();
  for (let i = 1; i < 300; i++) scene.update(i / 10, 0.1, view, frame);
  assert.equal(look(), first);
  for (const g of scene.guests) {
    assert.equal(g.mode, "resting");
    assert.ok(insects.seen(g.seat.normal, view.spin, view.lean)[2] > 0.2, "in view");
    assert.equal(marksOf(g).length, 0);
  }
});

test("every character in the drawings has a shape", () => {
  const strokes = load("math.js", "ascii.js", "creatures.js", "insects.js", "insect-brush.js")("insectBrush.strokes");
  for (const mark of run("ascii.glyphs")) assert.ok(strokes[mark], mark);
});

const changed = (page) =>
  page.evaluate(() => {
    const canvas = document.querySelector("#flower");
    const gl = canvas.getContext("webgl2");
    const read = () => {
      const data = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
      return data;
    };
    show.draw();
    read();
    show.draw();
    const without = read();
    show.draw();
    visitors.draw(show.view, { w: innerWidth, h: innerHeight });
    const drawn = read();
    let count = 0;
    for (let i = 0; i < drawn.length; i += 4)
      if (Math.abs(drawn[i] - without[i]) + Math.abs(drawn[i + 1] - without[i + 1]) + Math.abs(drawn[i + 2] - without[i + 2]) > 60) count++;
    return { count, modes: visitors.guests.map((g) => g.mode), error: gl.getError() };
  });

test("on the page they come after the bouquet is finished, and survive a lost graphics context", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      await page.evaluate(() => play(show.settled - 0.5));
      const early = await changed(page);
      assert.equal(early.count, 0);
      assert.deepEqual(early.modes, ["away", "away", "away"]);
      await page.evaluate(() => play(16));
      const here = await changed(page);
      assert.ok(here.count > 1500, `${here.count}`);
      assert.ok(!here.modes.includes("away"));
      assert.equal(here.error, 0);
      await page.evaluate(
        () =>
          new Promise((done) => {
            const canvas = document.querySelector("#flower");
            const loss = canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
            canvas.addEventListener("webglcontextlost", () => {
              play(0.5);
              setTimeout(() => loss.restoreContext());
            });
            canvas.addEventListener("webglcontextrestored", () => done());
            loss.loseContext();
          }),
      );
      await page.evaluate(() => play(0.1));
      const back = await changed(page);
      assert.ok(back.count > here.count * 0.4, `${here.count} then ${back.count}`);
      const marks = await page.evaluate(() => {
        play(90);
        return visitors.guests.map((g) => g.marks.length);
      });
      assert.ok(marks.every((n) => n <= 64));
    },
    { address: "/", viewport: { width: 960, height: 600 } },
  ));

test("a single flower has no visitors", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    assert.equal(await page.evaluate(() => (play(30), visitors)), null);
  }));
