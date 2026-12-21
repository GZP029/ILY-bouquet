const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const run = load("math.js", "tulip.js", "lily.js", "hydrangea.js", "wrap.js", "bouquet.js", "swarm.js", "scene.js");
const seeded = "(() => { let s = 5; return () => (s = (s * 16807) % 2147483647) / 2147483647; })()";
const parts = run(`bouquet.parts("mixed", ${seeded})`);
const papers = parts.filter((p) => p.kind === "paper");
const ribbons = parts.filter((p) => p.kind === "ribbon");
const steps = (n, from = 0, to = 1) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

test("the bouquet comes with ruby paper, striped sheets inside it, and a ribbon", () => {
  assert.ok(papers.length >= 8 && ribbons.length >= 6, `${papers.length} ${ribbons.length}`);
  const ruby = (p) => {
    const [r, g, b] = p.color(0, 0.5);
    return r > 0.75 && g < 0.3 && b < 0.4;
  };
  assert.ok(papers.filter(ruby).length >= 4);
  const striped = papers.filter((p) => {
    const greens = steps(40, -1).map((u) => p.color(u, 0.5)[1]);
    return Math.max(...greens) - Math.min(...greens) > 0.15;
  });
  assert.ok(striped.length >= 3);
});

test("the paper goes up only after the last flower has formed, and the ribbon after the paper", () => {
  const last = run("scene.window")(parts.filter((p) => p.flower === 8 && p.kind === "stem")[0])[1];
  const windows = papers.map(run("scene.window"));
  assert.ok(windows.every(([from]) => from > last), `${last} ${windows}`);
  const tied = ribbons.map(run("scene.window"));
  assert.ok(Math.min(...tied.map((t) => t[0])) > Math.max(...windows.map((t) => t[1])));
});

test("folded, the paper closes around the bouquet with no gaps", () => {
  for (const height of [-1.2, -1]) {
    const seen = new Set();
    for (const sheet of papers)
      for (const u of steps(60, -1)) {
        const line = steps(60).map((v) => sheet.position(u, v, 1));
        if (!line.some((p) => p[1] < height) || !line.some((p) => p[1] > height)) continue;
        const [x, , z] = line[0];
        seen.add(Math.floor(((Math.atan2(x, z) + Math.PI) / (2 * Math.PI)) * 36 - 1e-9));
      }
    assert.ok(seen.size >= 36, `${seen.size} of 36 at ${height}`);
  }
});

test("no petal, leaf or stem pokes through the folded paper", () => {
  const inner = steps(60, -1.42, -0.6).map((y) => {
    let narrow = Infinity;
    for (const sheet of papers)
      for (const u of steps(16, -1)) {
        const line = steps(80).map((v) => sheet.position(u, v, 1));
        for (let i = 1; i < line.length; i++)
          if (line[i - 1][1] <= y && line[i][1] > y) narrow = Math.min(narrow, Math.hypot(line[i][0], line[i][2]));
      }
    return { y, narrow };
  });
  const out = [];
  for (const part of parts.filter((p) => p.flower != null))
    for (const u of steps(6, -1))
      for (const v of steps(10)) {
        const [x, y, z] = part.position(u, v, 1);
        const ring = inner.find((r) => Math.abs(r.y - y) < 0.006);
        if (ring && Math.hypot(x, z) > ring.narrow + 0.01) out.push([part.type, part.kind, part.flower, Math.hypot(x, z) - ring.narrow, y]);
      }
  assert.deepEqual(out.sort((a, b) => b[3] - a[3]).slice(0, 4), []);
});

test("the paper stands in its final shape from the first word", () => {
  for (const sheet of papers)
    for (const u of steps(6, -1))
      for (const v of steps(6)) assert.deepEqual([...sheet.position(u, v, 0)], [...sheet.position(u, v, 1)]);
});

test("the paper rises from the bottom all the way round", () => {
  const list = run(`(() => {
    const parts = bouquet.parts("mixed");
    return swarm.flights(parts, scene.window, 238, 2400).filter((f) => parts[f.part].kind === "paper")
      .map((f) => [f.target[1], f.arrive, Math.atan2(f.target[0], f.target[2])]);
  })()`);
  for (let side = 0; side < 6; side++) {
    const here = list.filter((f) => Math.floor(((f[2] + Math.PI) / (2 * Math.PI)) * 5.999) === side);
    const when = [-2.2, -1.5, -1.1, -0.7, -0.3, 0.3].map((low, i, all) => {
      const some = here.filter(([y]) => y >= low && y < (all[i + 1] ?? 0)).map((f) => f[1]);
      return some.length ? { mean: some.reduce((a, b) => a + b) / some.length, spread: Math.max(...some) - Math.min(...some) } : null;
    }).filter(Boolean);
    assert.ok(when.length >= 4, `${when.length} heights on side ${side}`);
    for (let i = 1; i < when.length; i++) assert.ok(when[i].mean > when[i - 1].mean + 0.3, `side ${side}: ${JSON.stringify(when)}`);
    for (const w of when) assert.ok(w.spread < 3, `side ${side}: ${JSON.stringify(when)}`);
  }
});

test("every ribbon part says the message, and nothing else does", () => {
  const message = run("wrap.message");
  assert.equal(message[0], "I will always love you");
  const said = run(`(() => {
    const parts = bouquet.parts("mixed");
    return swarm.flights(parts, scene.window, 238, 2400).map((f) => [parts[f.part].kind, parts[f.part].name, f.index, f.v]);
  })()`);
  for (const [kind, , index] of said)
    assert.ok(kind === "ribbon" ? index >= 238 && index < 238 + message.length : index < 238, `${kind} ${index}`);
  const says = (id) => message[ribbons.find((p) => p.id === id).says[0]];
  assert.equal([2033, 2036, 2032].map(says).join(" "), message[0]);
});

test("the bouquet turns faster while it is wrapped, smoothly, with the bow tied in front", () => {
  const { speeds, paper, facing } = run(`(() => {
    const parts = bouquet.parts("mixed");
    const show = scene.create({ project: () => [0, 0] }, parts, bouquet);
    show.layout(1280, 800);
    const spin = (time) => (show.update(time), show.view.spin);
    const speeds = Array.from({ length: 700 }, (_, i) => (spin(i / 10 + 0.05) - spin(i / 10 - 0.05)) / 0.1);
    const windows = parts.filter((p) => p.kind === "paper").map(scene.window);
    const knot = parts.find((p) => p.name === "knot");
    const [x, , z] = knot.position(0, 0.5, 1);
    const at = spin(scene.window(knot)[1]);
    return { speeds, facing: (z * Math.cos(at) - x * Math.sin(at)) / Math.hypot(x, z),
      paper: [Math.min(...windows.map((w) => w[0])), Math.max(...windows.map((w) => w[1]))] };
  })()`);
  const usual = (2 * Math.PI) / 24;
  const middle = speeds[Math.round((paper[0] + paper[1]) * 5)];
  assert.ok(middle > usual * 2 && middle < usual * 3, `${middle / usual} times the usual speed`);
  assert.ok(speeds[Math.round(paper[0] * 10) - 30] < usual * 1.05);
  assert.ok(Math.abs(speeds[699] - usual) < 1e-6);
  const jumps = speeds.slice(1).map((s, i) => Math.abs(s - speeds[i]));
  assert.ok(Math.max(...jumps) < usual * 0.12, `${Math.max(...jumps) / usual}`);
  assert.ok(facing > 0.97, `${facing}`);
});
