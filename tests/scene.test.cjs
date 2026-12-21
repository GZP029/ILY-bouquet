const test = require("node:test");
const assert = require("node:assert/strict");
const { open, visit } = require("./browser.cjs");

test("the words wait and drift until someone starts", () =>
  visit(async (page) => {
    const result = await page.evaluate(() => {
      const picture = () => document.querySelector("#words").toDataURL();
      const first = picture();
      const { phase } = play(120);
      return { phase, moved: picture() !== first, text: words[0].text, center: [words[0].x / innerWidth, words[0].y / innerHeight] };
    });
    assert.deepEqual(result, { phase: "waiting", moved: true, text: "I love you", center: [0.5, 0.5] });
  }));

for (const [name, act] of [
  ["a click", (page) => page.mouse.click(20, 20)],
  ["a tap", (page) => page.touchscreen.tap(400, 700)],
  ["Enter", (page) => page.keyboard.press("Enter")],
  ["Space", (page) => page.keyboard.press("Space")],
])
  test(`${name} starts the flower once`, () =>
    visit(async (page) => {
      await act(page);
      const first = await page.evaluate(() => play(7));
      assert.equal(first.phase, "growing");
      await act(page);
      const second = await page.evaluate(() => play(8));
      assert.equal(second.phase, "blooming");
    }));

for (const [name, act] of [
  ["click", (page) => page.mouse.click(300, 300)],
  ["key press", (page) => page.keyboard.press("Enter")],
])
  test(`a ${name} while the fonts load still starts the flower`, async () => {
    const { page, errors, close } = await open("/?flower=tulip", {
      init: () => {
        const load = FontFace.prototype.load;
        const gate = new Promise((release) => (window.releaseFonts = release));
        FontFace.prototype.load = function () {
          return gate.then(() => load.call(this));
        };
      },
    });
    try {
      await act(page);
      assert.equal(await page.evaluate(() => !!window.nextFrame), false);
      await page.evaluate(() => releaseFonts());
      await page.waitForFunction(() => !!window.nextFrame, null, { polling: 20 });
      assert.equal(await page.evaluate(() => (step(0), show.state().phase)), "growing");
      assert.deepEqual(errors, []);
    } finally {
      await close();
    }
  });

test("the tulip grows, opens, then turns steadily", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const states = await page.evaluate(() => Array.from({ length: 45 }, () => play(1)));
    assert.equal(states[6].phase, "growing");
    assert.equal(states[14].phase, "blooming");
    assert.equal(states[20].phase, "alive");
    assert.ok(states[6].grow > 0.2 && states[6].grow < 1 && states[6].open === 0);
    states.forEach((s, i) => assert.ok(!i || s.open >= states[i - 1].open));
    assert.equal(states[20].open, 1);
    const speed = ((states[44].spin - states[20].spin) * 180) / Math.PI / 24;
    assert.ok(Math.abs(speed - 15) < 0.5, `${speed} degrees per second`);
  }));

test("the camera climbs with the stem, then pulls back to the whole flower", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const shots = await page.evaluate(() =>
      Array.from({ length: 22 }, () => {
        const { grow } = play(1);
        const tip = brush.project([0, (grow - 1) * tulip.length, 0], show.view);
        return { scale: show.view.scale, tip: tip[1] / innerHeight, base: show.view.origin[1] };
      }),
    );
    const end = shots[20];
    for (const s of shots.slice(2, 7)) {
      assert.ok(s.scale > end.scale * 1.6, `close: ${s.scale} and ${end.scale}`);
      assert.ok(s.tip > 0.3 && s.tip < 0.75, `tip at ${s.tip}`);
    }
    assert.ok(shots[6].base - shots[2].base > 200, "the view rises");
    for (let i = 8; i < 14; i++) assert.ok(shots[i].scale <= shots[i - 1].scale + 0.01);
    assert.ok(shots[14].scale < end.scale * 1.06);
  }));

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
])
  test(`the finished tulip fits ${viewport.width}x${viewport.height}`, () =>
    visit(
      async (page) => {
        await page.mouse.click(20, 20);
        const { top, bottom, count } = await page.evaluate(() => (play(22), lit()));
        assert.ok(count > 5000);
        assert.ok(top > 0.03 && bottom < 0.97, `${top} to ${bottom}`);
      },
      { viewport },
    ));

test("resizing mid-bloom keeps the animation going", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const before = await page.evaluate(() => play(15));
    await page.setViewportSize({ width: 700, height: 900 });
    await page.waitForFunction(() => {
      const c = document.querySelector("#flower");
      return Math.abs(c.width / c.height - 700 / 900) < 0.01;
    }, null, { polling: 20 });
    const { after, view } = await page.evaluate(() => ({ view: lit(), after: show.state() }));
    assert.equal(after.phase, before.phase);
    assert.ok(Math.abs(after.open - before.open) < 0.01);
    assert.ok(view.count > 5000 && view.top > 0.03 && view.bottom < 0.97);
  }));

test("a hidden tab pauses instead of jumping ahead", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const [before, hidden, after] = await page.evaluate(() => {
      const before = play(15);
      const hide = (value) => {
        Object.defineProperty(document, "hidden", { value, configurable: true });
        document.dispatchEvent(new Event("visibilitychange"));
      };
      hide(true);
      skip(150);
      skip(150);
      const hidden = show.state();
      hide(false);
      skip(0.016);
      return [before, hidden, show.state()];
    });
    assert.equal(hidden.open, before.open);
    assert.ok(after.open - before.open < 0.02);
  }));

test("the tulip comes back after the graphics context is lost", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const before = await page.evaluate(() => {
      play(22);
      const result = lit();
      window.loss = document.querySelector("#flower").getContext("webgl2").getExtension("WEBGL_lose_context");
      return result;
    });
    await page.evaluate(
      () =>
        new Promise((done) => {
          const canvas = document.querySelector("#flower");
          canvas.addEventListener("webglcontextlost", () => {
            play(0.5);
            setTimeout(() => loss.restoreContext());
          });
          canvas.addEventListener("webglcontextrestored", () => done());
          loss.loseContext();
        }),
    );
    const after = await page.evaluate(() => lit());
    assert.ok(after.share > before.share * 0.8, `${before.share} then ${after.share}`);
  }));

test("a browser without WebGL2 gets the words and an explanation", () =>
  visit(
    async (page) => {
      const message = page.locator("#message");
      assert.ok(await message.isVisible());
      assert.equal(
        await message.textContent(),
        "This browser can't draw the flowers. Try a recent version of Chrome, Edge, Firefox or Safari.",
      );
      const drawn = await page.evaluate(() => {
        play(1);
        const c = document.querySelector("#words");
        return c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((v) => v);
      });
      assert.ok(drawn);
    },
    {
      init: () => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (kind, ...rest) {
          return kind === "webgl2" ? null : original.call(this, kind, ...rest);
        };
      },
    },
  ));

test("a lily's leaves land after the stem has passed them, and the view looks into it", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const result = await page.evaluate(() => {
        const parts = lily.parts("white");
        const stem = parts.find((p) => p.kind === "stem");
        const flights = swarm.flights(parts, scene.window, 238);
        const rows = stem.words[0];
        const stemAt = (height) =>
          Math.max(
            ...flights
              .filter((f) => parts[f.part] === stem && Math.floor(f.v * rows) <= Math.floor(height * rows))
              .map((f) => f.arrive),
          );
        const late = parts
          .filter((p) => p.kind === "leaf")
          .flatMap((leaf) => flights.filter((f) => parts[f.part] === leaf).map((f) => f.arrive - stemAt(leaf.at)));
        play(30);
        const [base, throat] = [0, 0.3].map((y) => brush.project([0, y, 0], show.view)[1]);
        return { early: Math.min(...late), lean: show.view.lean, above: base - throat };
      });
      assert.ok(result.early > 0, `${result.early}`);
      assert.ok(result.lean > 0.5, `${result.lean}`);
      assert.ok(result.above > 20, `${result.above}`);
    },
    { address: "/?flower=lily&version=white" },
  ));

test("dragging turns the flower, which glides on a little after release", () =>
  visit(async (page) => {
    await page.mouse.click(20, 20);
    const center = await page.evaluate(() => (play(25), [show.view.origin[0], show.view.origin[1] - 100]));
    const turn = () => page.evaluate(() => {
      const before = show.view.spin;
      play(0.1);
      return show.view.spin - before;
    });
    const natural = await turn();
    await page.mouse.move(...center);
    await page.mouse.down();
    await page.mouse.move(center[0] + 300, center[1], { steps: 6 });
    const dragged = await turn();
    await page.mouse.up();
    const gliding = await turn();
    await page.evaluate(() => play(5));
    const settled = await turn();
    assert.ok(Math.abs(dragged - natural) > 0.3, `${dragged} ${natural}`);
    assert.ok(Math.abs(gliding - natural) > 0.01, `${gliding} ${natural}`);
    assert.ok(Math.abs(settled - natural) < 0.003, `${settled} ${natural}`);
  }));

test("with reduced motion, the finished flower appears soon and stays still", () =>
  visit(
    async (page) => {
      await page.mouse.click(20, 20);
      const [first, later] = await page.evaluate(() => [play(2), play(3)]);
      assert.equal(first.phase, "alive");
      assert.ok(first.open > 0.99, `${first.open}`);
      assert.equal(later.spin, first.spin);
    },
    { calm: true },
  ));
