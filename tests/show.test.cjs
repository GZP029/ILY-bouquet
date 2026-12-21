const test = require("node:test");
const assert = require("node:assert/strict");
const { visit } = require("./browser.cjs");

test("an unknown flower falls back to the bouquet", () =>
  visit(async (page) => assert.ok(await page.evaluate(() => flower === bouquet)), {
    address: "/?flower=constructor&version=ivory",
  }));

test("the page opens on the bouquet, and the whole of it ends up in view", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const result = await page.evaluate(() => {
        play(62);
        const parts = bouquet.parts("mixed");
        const heads = parts.filter((p) => p.kind === "stem").map((p) => brush.project(p.position(0, 1, 1), show.view));
        const foot = show.foot();
        return { mine: flower === bouquet, heads, foot, w: innerWidth, h: innerHeight };
      });
      assert.ok(result.mine);
      for (const [x, y] of result.heads) {
        assert.ok(x > result.w * 0.12 && x < result.w * 0.88, `x ${x}`);
        assert.ok(y > result.h * 0.12 && y < result.h * 0.8, `y ${y}`);
      }
      assert.ok(result.foot[1] < result.h * 0.97, `foot ${result.foot[1]}`);
    },
    { address: "/" },
  ));

test("in the bouquet, the camera visits each flower as it is built", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const result = await page.evaluate(() => {
        const stems = bouquet.parts("mixed").filter((p) => p.kind === "stem");
        const shots = [];
        let time = 0;
        for (const n of [0, 3, 6, 8]) {
          const at = scene.window(stems[n])[1] + 1;
          play(at - time);
          time = at;
          const [x, y] = brush.project(stems[n].position(0, 1, 1), show.view);
          shots.push({ n, x: x / innerWidth, y: y / innerHeight, scale: show.view.scale });
        }
        play(62 - time);
        return { shots, end: show.view.scale };
      });
      for (const s of result.shots) {
        assert.ok(Math.abs(s.x - 0.5) < 0.2, `flower ${s.n} at x ${s.x}`);
        assert.ok(s.y > 0.2 && s.y < 0.75, `flower ${s.n} at y ${s.y}`);
        assert.ok(s.scale > result.end * 1.4, `flower ${s.n} close: ${s.scale} and ${result.end}`);
      }
    },
    { address: "/" },
  ));

test("in the bouquet, the camera glides and never jumps", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const worst = await page.evaluate(() => {
        let last = null;
        let move = 0;
        let zoom = 0;
        for (let i = 0; i < 620; i++) {
          play(0.1);
          const { origin, scale } = show.view;
          if (last) {
            move = Math.max(move, Math.hypot(origin[0] - last.origin[0], origin[1] - last.origin[1]) / innerHeight);
            zoom = Math.max(zoom, Math.abs(Math.log(scale / last.scale)));
          }
          last = { origin: [...origin], scale };
        }
        return { move, zoom };
      });
      assert.ok(worst.move < 0.04, `moved ${worst.move} of the screen in a tenth of a second`);
      assert.ok(worst.zoom < 0.04, `zoomed ${worst.zoom} in a tenth of a second`);
    },
    { address: "/" },
  ));

test("on a tall phone screen the whole bouquet fits across", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const result = await page.evaluate(() => {
        play(62);
        const parts = bouquet.parts("mixed");
        const xs = parts
          .filter((p) => p.kind === "stem" || p.kind === "petal" || p.kind === "paper")
          .map((p) => brush.project(p.position(0, 1, 1), show.view)[0]);
        return { low: Math.min(...xs), high: Math.max(...xs), w: innerWidth };
      });
      assert.ok(result.low > result.w * 0.03 && result.high < result.w * 0.97, JSON.stringify(result));
    },
    { address: "/", viewport: { width: 390, height: 844 } },
  ));

test("with reduced motion, the whole bouquet is there at once and stays still", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const [first, later] = await page.evaluate(() => {
        const look = () => {
          const { phase, open, spin } = play(2);
          return { phase, open, spin, origin: [...show.view.origin], scale: show.view.scale };
        };
        return [look(), look()];
      });
      assert.equal(first.phase, "alive");
      assert.ok(first.open > 0.99, `${first.open}`);
      assert.deepEqual(later, first);
    },
    { address: "/", calm: true },
  ));

test("in the bouquet, no finished head is cut off at the top of the screen", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const tops = await page.evaluate(() => {
        const stems = bouquet.parts("mixed").filter((p) => p.kind === "stem");
        const out = [];
        for (let time = 1; time <= 56; time++) {
          play(1);
          stems.forEach((stem, n) => {
            if (time < scene.window(stem)[1] + 3) return;
            const [x, y, z] = stem.position(0, 1, 1);
            out.push({ time, n, top: brush.project([x, y + 0.3, z], show.view)[1] / innerHeight });
          });
        }
        return out;
      });
      const cut = tops.filter((t) => t.top < 0.02);
      assert.deepEqual(cut.slice(0, 5), []);
    },
    { address: "/" },
  ));

test("the wrapped bouquet fits the screen, with its bow toward the viewer", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const result = await page.evaluate(() => {
        const wrapped = bouquet.parts("mixed").filter((p) => p.kind === "paper" || p.kind === "ribbon");
        const knot = wrapped.find((p) => p.name === "knot");
        play(Math.ceil(scene.window(knot)[1]));
        const { spin } = show.view;
        const [x, , z] = knot.position(0, 0.5, 1);
        const facing = (z * Math.cos(spin) - x * Math.sin(spin)) / Math.hypot(x, z);
        play(3);
        const folded = wrapped.map((p) => show.view.open(p));
        const dots = wrapped.flatMap((p) =>
          [-1, 0, 1].flatMap((u) => [0, 1].map((v) => brush.project(p.position(u, v, 1), show.view))),
        );
        const range = (i) => [Math.min(...dots.map((d) => d[i])), Math.max(...dots.map((d) => d[i]))];
        return { facing, folded: Math.min(...folded), x: range(0), y: range(1), w: innerWidth, h: innerHeight };
      });
      assert.ok(result.facing > 0.85, `${result.facing}`);
      assert.ok(result.folded > 0.99, `${result.folded}`);
      assert.ok(result.x[0] > 0 && result.x[1] < result.w, `${result.x}`);
      assert.ok(result.y[0] > 0 && result.y[1] < result.h * 0.98, `${result.y}`);
    },
    { address: "/" },
  ));

test("as the wrapped bouquet turns all the way round, every petal stays on the screen", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const top = await page.evaluate(() => {
        const tips = bouquet
          .parts("mixed")
          .filter((p) => p.kind === "petal")
          .flatMap((p) => [-0.5, 0, 0.5].map((u) => p.position(u, 1, 1)));
        play(64);
        let highest = Infinity;
        for (let i = 0; i < 25; i++) {
          play(1);
          for (const tip of tips) highest = Math.min(highest, brush.project(tip, show.view)[1]);
        }
        return highest;
      });
      assert.ok(top > 4, `${top}`);
    },
    { address: "/" },
  ));

test("the finished bouquet is drawn the same way in every frame", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const odd = await page.evaluate(async () => {
        play(64);
        const canvas = document.querySelector("#flower");
        const gl = canvas.getContext("webgl2");
        const data = new Uint8Array(canvas.width * canvas.height * 4);
        const look = () => {
          brush.draw(show.view);
          gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) sum = (sum * 31 + data[i] + 7 * data[i + 1]) | 0;
          return sum;
        };
        const first = look();
        const start = performance.now();
        let odd = 0;
        for (let i = 0; performance.now() - start < 6000; i++) {
          if (i % 4 === 0) await new Promise((done) => setTimeout(done, 100));
          odd += look() !== first;
        }
        return odd;
      });
      assert.equal(odd, 0);
    },
    { address: "/" },
  ));
