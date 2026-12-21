const test = require("node:test");
const assert = require("node:assert/strict");
const load = require("./load.cjs");
const math = load("math.js")("math");

test("spring settles in under a second without overshoot", () => {
  const s = { x: 1, v: 0 };
  let low = 1;
  for (let i = 0; i < 60; i++) {
    math.spring(s, 0, 1 / 60);
    low = Math.min(low, s.x);
  }
  assert.ok(Math.abs(s.x) < 0.02 && low > -0.001);
});

test("spring stays stable after a long frame", () => {
  const s = { x: 1, v: 0 };
  math.spring(s, 0, 2);
  assert.ok(Math.abs(s.x) < 0.02);
});

test("spring moves the same distance at any frame rate", () => {
  const slow = { x: 0, v: 0 };
  const fast = { x: 0, v: 0 };
  for (let i = 0; i < 3; i++) math.spring(slow, 1, 1 / 30);
  for (let i = 0; i < 12; i++) math.spring(fast, 1, 1 / 120);
  assert.ok(Math.abs(slow.x - fast.x) < 1e-9);
});

test("hex reads a color as fractions", () => {
  assert.deepEqual([...math.hex("#ff0033")], [1, 0, 0.2]);
});

test("smooth eases between its clamped ends", () => {
  assert.deepEqual([-1, 0, 0.5, 1, 2].map(math.smooth), [0, 0, 0.5, 1, 1]);
});
