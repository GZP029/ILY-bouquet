const test = require("node:test");
const assert = require("node:assert/strict");
const { visit } = require("./browser.cjs");

const alive = async (page) => {
  await page.mouse.click(5, 5);
  await page.evaluate(() => play(25));
};
const target = (page) =>
  page.evaluate(() => [show.view.origin[0] + 20, show.view.origin[1] - 0.6 * show.view.scale]);

test("petals near the pointer bend and light up, then recover", () =>
  visit(async (page) => {
    await alive(page);
    const [x, y] = await target(page);
    await page.mouse.move(x, y);
    const near = await page.evaluate(() => play(0.5));
    assert.ok(near.bend > 0.5 && near.glow > 0.5, JSON.stringify(near));
    await page.mouse.move(8, 8);
    const far = await page.evaluate(() => play(1));
    assert.ok(far.bend < 0.02, `${far.bend}`);
  }));

test("words near the pointer get brighter", () =>
  visit(async (page) => {
    await alive(page);
    const [plain, lit] = await page.evaluate(() => {
      const { origin, scale } = show.view;
      const at = [origin[0] + 20, origin[1] - 0.6 * scale];
      const canvas = document.querySelector("#flower");
      const gl = canvas.getContext("webgl2");
      const ratio = canvas.width / innerWidth;
      return [0, 1].map((glow) => {
        brush.draw({ ...show.view, bend: () => null, pointer: at, glow });
        const n = Math.round(50 * ratio);
        const data = new Uint8Array(n * n * 4);
        gl.readPixels(at[0] * ratio - n / 2, canvas.height - at[1] * ratio - n / 2, n, n, gl.RGBA, gl.UNSIGNED_BYTE, data);
        return data.reduce((sum, v, i) => (i % 4 === 3 ? sum : sum + v), 0);
      });
    });
    assert.ok(lit > plain * 1.15, `${plain} to ${lit}`);
  }));

test("a petal leans away from the pointer", () =>
  visit(async (page) => {
    await alive(page);
    const leans = await page.evaluate(() => {
      const { origin, scale } = show.view;
      const sideways = (dx) => {
        show.pointer(origin[0] + dx * scale, origin[1] - 0.6 * scale);
        play(1);
        const all = tulip.parts("peony").filter((p) => p.kind === "petal").map((p) => show.view.bend(p)[0]);
        return all.reduce((a, b) => a + b);
      };
      return [sideways(-0.6), sideways(0.6)];
    });
    assert.ok(leans[0] > 0.2 && leans[1] < -0.2, `${leans}`);
  }));

test("petals in front move most, so none poke through the flower", () =>
  visit(async (page) => {
    await alive(page);
    const bends = await page.evaluate(() => {
      const { view } = show;
      const all = tulip.parts("peony").filter((p) => p.kind === "petal");
      return all.map((p) => {
        const [x, , z] = p.position(0, 0.6, 1);
        const at = brush.project(p.position(0, 0.6, 1), view);
        show.pointer(at[0] + 1, at[1]);
        for (let i = 0; i < 60; i++) show.update(22, 1 / 60);
        const facing = (z * Math.cos(view.spin) - x * Math.sin(view.spin)) / Math.hypot(x, z);
        return { id: p.id, facing, bend: Math.hypot(...view.bend(p)) };
      });
    });
    const outer = bends.filter((b) => b.id < 6);
    const front = Math.max(...outer.filter((b) => b.facing > 0.5).map((b) => b.bend));
    const back = Math.max(...outer.filter((b) => b.facing < -0.5).map((b) => b.bend));
    const core = Math.max(...bends.filter((b) => b.id >= 6).map((b) => b.bend));
    assert.ok(front > 0.8, `front ${front}`);
    assert.ok(back < front * 0.4, `back ${back}`);
    assert.ok(core < front * 0.5, `core ${core}`);
  }));

test("growth and bloom ignore the pointer", () =>
  visit(async (page) => {
    await page.mouse.click(5, 5);
    const [x, y] = await target(page);
    await page.mouse.move(x, y);
    const states = await page.evaluate(() => [play(7), play(8)]);
    for (const s of states) assert.deepEqual([s.bend, s.glow], [0, 0]);
  }));

for (const [name, kind, where, init] of [
  ["leaving the window", "pointerleave", "document.documentElement", { pointerType: "mouse" }],
  ["a cancelled touch", "pointercancel", "document.body", { pointerType: "touch", bubbles: true }],
  ["lifting a finger", "pointerup", "document.body", { pointerType: "touch", bubbles: true }],
  ["switching windows", "blur", "window", null],
])
  test(`${name} lets the petals spring back`, () =>
    visit(async (page) => {
      await alive(page);
      const [x, y] = await target(page);
      await page.mouse.move(x, y);
      const [before, after] = await page.evaluate(
        ([kind, where, init]) => {
          const before = play(1);
          const element = { window, "document.body": document.body }[where] || document.documentElement;
          element.dispatchEvent(init ? new PointerEvent(kind, init) : new Event(kind));
          return [before, play(1)];
        },
        [kind, where, init],
      );
      assert.ok(before.bend > 0.5);
      assert.ok(after.bend < 0.02 && after.glow < 0.02, JSON.stringify(after));
      const turned = ((after.spin - before.spin) * 180) / Math.PI;
      assert.ok(Math.abs(turned - 15) < 0.5, `${turned}`);
    }));

test("with the pointer far from the flower, it does no pointer work", () =>
  visit(
    async (page) => {
      await alive(page);
      const calls = await page.evaluate(() => {
        const original = brush.project;
        let count = 0;
        brush.project = (...rest) => (count++, original(...rest));
        const frames = 20;
        play(frames / 10);
        brush.project = original;
        return count / frames;
      });
      assert.ok(calls <= 1, `${calls} per frame`);
    },
    { address: "/?flower=hydrangea" },
  ));
