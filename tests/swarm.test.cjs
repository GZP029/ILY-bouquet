const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const { visit } = require("./browser.cjs");
const run = load("math.js", "tulip.js", "lily.js", "hydrangea.js", "wrap.js", "bouquet.js", "swarm.js", "scene.js");
const close = (a, b, gap) => a.every((c, i) => Math.abs(c - b[i]) < gap);

for (const name of ["flame", "sunset", "peony", "ivory"])
  test(`${name} is built by one flying word for every word on it`, () => {
    const { flights, parts, windows } = run(`(() => {
      const parts = tulip.parts("${name}");
      const flights = swarm.flights(parts, scene.window, 238);
      return { parts, flights, windows: parts.map(scene.window) };
    })()`);
    assert.equal(flights.length, parts.reduce((sum, p) => sum + p.words[0] * p.words[1], 0));
    assert.ok(flights.length > 800, `${flights.length}`);
    const airborne = flights.filter((f) => f.depart < 7 && f.arrive > 7).length;
    assert.ok(airborne > 250, `${airborne} in the air at once`);
    for (const f of flights) {
      const part = parts[f.part];
      const [from, to] = windows[f.part];
      assert.ok(f.depart >= 0 && f.arrive - f.depart > 1, `${f.depart} ${f.arrive}`);
      assert.ok(f.arrive >= from && f.arrive <= to);
      assert.ok(close([...f.target], [...part.position(f.u, f.v, 0)], 1e-9));
    }
  });

test("the lily is built by a crowd of words too", () => {
  const count = run(`swarm.flights(lily.parts("stargazer"), scene.window, 238).length`);
  assert.ok(count > 450, `${count}`);
});

test("the hydrangea is built by a crowd of words, florets after the core", () => {
  const { count, core, florets, when } = run(`(() => {
    const parts = hydrangea.parts("ocean");
    const flights = swarm.flights(parts, scene.window, 238);
    const of = (kind) => flights.filter((f) => parts[f.part].kind === kind).map((f) => f.arrive);
    const floret = parts.find((p) => p.kind === "petal");
    return { count: flights.length, core: Math.min(...of("center")), florets: Math.min(...of("petal")),
      when: scene.window(floret).join() === floret.when.join() };
  })()`);
  assert.ok(count > 450, `${count}`);
  assert.ok(florets > core, `${florets} ${core}`);
  assert.ok(when);
});

test("the flowers and the wrap each send a limited crowd of their own", () => {
  const { blooms, wrapped, flowers, cells, reached } = run(`(() => {
    const parts = bouquet.parts("mixed");
    const list = swarm.flights(parts, scene.window, 238, 2400);
    const blooms = list.filter((f) => parts[f.part].flower != null);
    const wrapped = list.filter((f) => parts[f.part].flower == null);
    return {
      blooms: blooms.length, wrapped: wrapped.length,
      flowers: new Set(blooms.map((f) => parts[f.part].flower)).size,
      cells: parts.filter((p) => p.flower == null).reduce((sum, p) => sum + p.words[0] * p.words[1], 0),
      reached: new Set(wrapped.map((f) => [f.part, f.u, f.v].join())).size,
    };
  })()`);
  assert.ok(blooms <= 2400 && blooms > 2300, `${blooms}`);
  assert.equal(flowers, 9);
  assert.ok(wrapped <= 2400 && wrapped > 2000, `${wrapped}`);
  assert.equal(reached, cells);
});

test("the stem and petals are built from the bottom up", () => {
  const flights = run(`swarm.flights(tulip.parts("peony"), scene.window, 238)`);
  for (const part of new Set(flights.map((f) => f.part))) {
    const own = flights.filter((f) => f.part === part);
    const when = (low, high) => {
      const some = own.filter((f) => f.v >= low && f.v < high).map((f) => f.arrive);
      return some.reduce((a, b) => a + b, 0) / some.length;
    };
    assert.ok(when(0, 0.5) < when(0.5, 1), `part ${part}`);
  }
});

test("words come in from both edges, then the air clears", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const [early, late] = await page.evaluate(() => {
      const canvas = document.querySelector("#flower");
      const gl = canvas.getContext("webgl2");
      const edges = () => {
        lit();
        const { width, height } = canvas;
        const n = Math.floor(width / 10);
        return [0, width - n].map((x) => {
          const data = new Uint8Array(n * height * 4);
          gl.readPixels(x, 0, n, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
          return data.filter((v, i) => i % 4 === 1 && v > 60).length;
        });
      };
      play(5);
      const early = edges();
      play(12);
      return [early, edges()];
    });
    assert.ok(Math.min(...early) > 300, `${early}`);
    assert.deepEqual(late, [0, 0]);
  }));

test("a landing word turns into the printed word without a gap", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const levels = await page.evaluate(() => {
      play(3);
      const flat = {
        id: 0, kind: "stem", grid: [2, 2], words: [1, 1], delay: 0,
        color: () => [0.6, 0.6, 0.6],
        position: (u, v) => [u * 0.4, v * 0.2, 0],
      };
      const window_ = () => [3, 4];
      const [flight] = swarm.flights([flat], window_, 238);
      brush.setParts([flat]);
      brush.setSwarm([flight]);
      const canvas = document.querySelector("#flower");
      const gl = canvas.getContext("webgl2");
      const still = { ...show.view, spin: 0, lean: 0, scale: 400, origin: [640, 400], glow: 0, mist: 0 };
      return [-0.02, 0.05, 0.1, 0.17, 0.25, 0.3, 0.5].map((after) => {
        const time = flight.arrive + after;
        brush.draw({ ...still, time, built: () => [time - 3, 1] });
        const data = new Uint8Array(canvas.width * canvas.height * 4);
        gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
        let sum = 0;
        for (let i = 1; i < data.length; i += 4) sum += data[i];
        return sum;
      });
    });
    const last = levels.at(-1);
    assert.ok(last > 0);
    assert.ok(Math.min(...levels) > last * 0.6, `${levels}`);
  }));

test("a bouquet is built one flower after another", () => {
  const { stems, spans, last } = run(`(() => {
    const parts = bouquet.parts("mixed");
    const flights = swarm.flights(parts, scene.window, 238, 2400);
    const of = (n, kind) => flights.filter((f) => parts[f.part].flower === n && (!kind || parts[f.part].kind === kind)).map((f) => f.arrive);
    const range = (list) => [Math.min(...list), Math.max(...list)];
    return {
      stems: Array.from({ length: 9 }, (_, n) => range(of(n, "stem"))),
      spans: Array.from({ length: 9 }, (_, n) => range(of(n))),
      last: Math.max(...flights.map((f) => f.arrive)),
    };
  })()`);
  for (let n = 1; n < 9; n++) {
    assert.ok(stems[n][0] > stems[n - 1][1], `flower ${n}: ${stems[n]} after ${stems[n - 1]}`);
    assert.ok(stems[n][0] - stems[n - 1][0] > 3, `flower ${n}`);
  }
  for (const [n, [from, to]] of spans.entries()) {
    assert.ok(from >= stems[n][0] - 0.01, `flower ${n} starts with its stem`);
    assert.ok(to - from < 10, `flower ${n} takes ${to - from}`);
  }
  assert.ok(last > 40 && last < 63, `${last}`);
});

test("in a bouquet, words circle the flower they are building", () => {
  const far = run(`(() => {
    const parts = bouquet.parts("mixed");
    const stems = new Map(parts.filter((p) => p.kind === "stem").map((p) => [p.flower, p]));
    return Math.max(...swarm.flights(parts, scene.window, 238, 2400).filter((f) => parts[f.part].flower != null).map((f) => {
      const stem = stems.get(parts[f.part].flower);
      const line = Array.from({ length: 41 }, (_, i) => stem.position(0, i / 40, 1));
      return Math.min(...line.map((p) => Math.hypot(p[0] - f.hub[0], p[2] - f.hub[1])));
    }));
  })()`);
  assert.ok(far < 0.06, `${far}`);
});

test("around a single flower, words circle the middle", () => {
  const hubs = run('swarm.flights(tulip.parts("peony"), scene.window, 238).map((f) => f.hub)');
  assert.ok(hubs.every(([x, z]) => x === 0 && z === 0));
});
