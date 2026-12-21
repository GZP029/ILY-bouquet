const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const run = load("math.js", "ascii.js", "creatures.js");
const ascii = run("ascii");
const creatures = run("creatures");

function draw(model, { spin = 0, flap = 0.1, cell = 0.02 } = {}) {
  const [c, s] = [Math.cos(spin), Math.sin(spin)];
  const pose = { ahead: [0, 1, 0], back: [s, 0, c] };
  const out = [];
  creatures.draw(model, pose, flap, cell, (x, y, z, glyph, color) => out.push({ x, y, z, glyph: ascii.glyphs[glyph], color: [...color] }));
  return out;
}
const width = (out) => Math.max(...out.map((o) => o.x)) - Math.min(...out.map((o) => o.x));

test("brighter places get characters with more ink", () => {
  const ramp = [0, 0.2, 0.4, 0.6, 0.8, 1].map((l) => ascii.glyphs[ascii.shade(l)]);
  assert.equal(new Set(ramp).size, 6);
  assert.ok(".:'".includes(ramp[0]) && "#@%8".includes(ramp[5]), `${ramp}`);
});

test("a shape's edges are drawn with lines that follow them", () => {
  const paper = ascii.raster(41, 41);
  for (let x = -12; x <= 12; x += 0.25) for (let y = -12; y <= 12; y += 0.25) if (Math.abs(x) + Math.abs(y) * 1.6667 <= 12) paper.dot(20 + x, 20 + y, 0, 0.9, 1, 1, 1, 0);
  const seen = {};
  paper.finish((c, r, z, glyph) => (seen[`${Math.sign(c - 20)},${Math.sign(r - 20)}`] ??= []).push(ascii.glyphs[glyph]));
  const share = (key, mark) => seen[key].filter((g) => g === mark).length;
  assert.ok(share("-1,-1", "/") > 3 && share("-1,-1", "\\") === 0, `${seen["-1,-1"]}`);
  assert.ok(share("1,-1", "\\") > 3 && share("-1,1", "\\") > 3 && share("1,1", "/") > 3);
});

test("nearer dots hide those behind them, and a finished sheet is empty again", () => {
  const paper = ascii.raster(5, 5);
  paper.dot(2, 2, 1, 1, 1, 0, 0, 0);
  paper.dot(2, 2, 0, 1, 0, 1, 0, 0);
  const got = [];
  paper.finish((c, r, z, g, color) => got.push([...color]));
  assert.equal(got.length, 1);
  assert.ok(got[0][0] > 0.5 && got[0][1] === 0);
  paper.finish(() => assert.fail("not empty"));
});

for (const [name, model] of [["butterfly", creatures.butterfly("morpho")], ["bee", creatures.bee()]])
  test(`the ${name} is solid: it looks different from every side`, () => {
    const views = [0, 0.8, Math.PI / 2, Math.PI].map((spin) => draw(model, { spin }));
    const pictures = views.map((v) => v.map((o) => o.glyph + o.x.toFixed(2) + o.y.toFixed(2)).join());
    assert.equal(new Set(pictures).size, 4);
    assert.ok(views.every((v) => v.length > 20 && v.length < 500), `${views.map((v) => v.length)}`);
    const z = views[2].map((o) => o.z);
    assert.ok(Math.max(...z) - Math.min(...z) > 0.15);
  });

test("a flat butterfly gets narrow when it is seen from the side", () => {
  const model = creatures.butterfly("monarch");
  assert.ok(width(draw(model, { spin: Math.PI / 2 })) < width(draw(model)) * 0.45);
  assert.ok(width(draw(model, { flap: 1.45 })) < width(draw(model)) * 0.45);
});

test("turning toward a new direction is smooth and keeps the axes square", () => {
  const pose = { ahead: [0, 1, 0], back: [0, 0, 1] };
  for (let i = 0; i < 200; i++) {
    const before = [...pose.ahead];
    creatures.aim(pose, [1, 0, 0], [0, 1, 1], 5, 1 / 60);
    assert.ok(Math.hypot(...pose.ahead.map((c, k) => c - before[k])) < 0.2);
    assert.ok(Math.abs(pose.ahead.reduce((s, c, k) => s + c * pose.back[k], 0)) < 1e-6);
    assert.ok(Math.abs(Math.hypot(...pose.ahead) - 1) < 1e-6);
  }
  assert.ok(pose.ahead[0] > 0.99);
});
