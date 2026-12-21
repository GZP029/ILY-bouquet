const test = require("node:test");
const assert = require("node:assert/strict");
const { visit } = require("./browser.cjs");

test("a kiss turns the bouquet into the landscape", () =>
  visit(
    async (view) => {
      await view.mouse.click(20, 20);
      const before = await view.evaluate(() => (play(88), { sky: land.reveal.sky, visitors: visitors.guests.length }));
      assert.equal(before.sky, 0);
      await view.evaluate(() => document.querySelector("#kiss").click());
      const look = () =>
        view.evaluate(() => {
          render(0);
          const c = document.querySelector("#flower");
          const gl = c.getContext("webgl2");
          const strip = (from, to, a, b) => {
            const [x, y, w, h] = [a * c.width, (1 - to) * c.height, (b - a) * c.width, (to - from) * c.height].map(Math.round);
            const px = new Uint8Array(w * h * 4);
            gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
            let sum = 0;
            for (let i = 0; i < px.length; i += 4) sum += px[i] + px[i + 1] + px[i + 2];
            return sum / (w * h);
          };
          return { meadow: strip(0.85, 1, 0, 0.25), bouquet: strip(0.15, 0.5, 0.35, 0.65), error: gl.getError() };
        });
      const start = await look();
      await view.evaluate(() => play(8));
      const half = await look();
      await view.evaluate(() => play(change.done - 7));
      const end = await look();
      assert.ok(start.meadow < 2 && end.meadow > 12, JSON.stringify([start, half, end]));
      assert.ok(end.bouquet < start.bouquet / 3, JSON.stringify([start, half, end]));
      assert.equal(end.error, 0);
      const after = await view.evaluate(() => (play(8), { reveal: Object.values(land.reveal), spots: guests.guests.map((g) => -g.at[1] / h) }));
      assert.ok(after.reveal.every((r) => r === 1));
      assert.equal(after.spots.length, 4);
    },
    { address: "/" },
  ));

test("the change survives a new window size and a lost graphics context", () =>
  visit(
    async (view) => {
      await view.mouse.click(20, 20);
      await view.evaluate(() => (play(86), document.querySelector("#kiss").click(), play(9)));
      await view.setViewportSize({ width: 700, height: 900 });
      const error = await view.evaluate(async () => {
        const gl = document.querySelector("#flower").getContext("webgl2");
        const lose = gl.getExtension("WEBGL_lose_context");
        const wait = (name) => new Promise((done) => document.querySelector("#flower").addEventListener(name, () => setTimeout(done), { once: true }));
        const lost = wait("webglcontextlost");
        lose.loseContext();
        await lost;
        play(0.5);
        const back = wait("webglcontextrestored");
        lose.restoreContext();
        await back;
        play(14);
        return gl.getError();
      });
      assert.equal(error, 0);
    },
    { address: "/" },
  ));

test("with reduced motion the kiss shows the finished landscape at once", () =>
  visit(
    async (view) => {
      await view.mouse.click(20, 20);
      const shown = await view.evaluate(() => {
        play(0.2);
        document.querySelector("#kiss").click();
        play(0.2);
        return [Object.values(land.reveal), guests.guests.map((g) => g.mode)];
      });
      assert.ok(shown[0].every((r) => r === 1));
      assert.ok(shown[1].every((m) => m === "resting"), `${shown[1]}`);
    },
    { address: "/", calm: true },
  ));
