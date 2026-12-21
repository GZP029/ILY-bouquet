const test = require("node:test");
const assert = require("node:assert/strict");
const { open } = require("./browser.cjs");

async function stage(run) {
  const session = await open("/blank?scripts=math.js,phrases.js,letters.js,tulip.js,lily.js,renderer.js");
  try {
    await session.page.evaluate(async () => {
      await Promise.all([...document.fonts].map((f) => f.load()));
      window.type = (px) => "italic " + px + "px Cormorant, Scripts, serif";
      window.view = (changes) => ({
        spin: 0, lean: 0.35, scale: 272, origin: [640, 400], time: 1000, mist: 0,
        built: () => [1000, 1],
        open: () => 1, bend: () => 0, pointer: [0, 0], glow: 0, ...changes,
      });
      window.make = (atlas, parts) => {
        const canvas = document.createElement("canvas");
        const r = renderer.create(canvas, atlas);
        r.resize(1280, 800, 1);
        r.setParts(parts);
        const look = (v) => {
          r.draw(v);
          const gl = canvas.getContext("webgl2");
          const data = new Uint8Array(1280 * 800 * 4);
          gl.readPixels(0, 0, 1280, 800, gl.RGBA, gl.UNSIGNED_BYTE, data);
          const box = [1280, 800, 0, 0];
          const sum = [0, 0, 0];
          const columns = new Array(1280).fill(0);
          const lines = new Array(800).fill(0);
          let lit = 0;
          for (let y = 0; y < 800; y++)
            for (let x = 0; x < 1280; x++) {
              const p = ((799 - y) * 1280 + x) * 4;
              if (Math.max(data[p], data[p + 1], data[p + 2]) < 40) continue;
              lit++;
              columns[x]++;
              lines[y]++;
              for (let c = 0; c < 3; c++) sum[c] += data[p + c];
              box[0] = Math.min(box[0], x);
              box[1] = Math.min(box[1], y);
              box[2] = Math.max(box[2], x + 1);
              box[3] = Math.max(box[3], y + 1);
            }
          const area = (box[2] - box[0]) * (box[3] - box[1]);
          return { lit, fill: lit / area, box, rgb: sum.map((c) => c / lit), columns, lines, error: gl.getError() };
        };
        return { r, look, canvas };
      };
    });
    await run(session.page);
    assert.deepEqual(session.errors, []);
  } finally {
    await session.close();
  }
}

const hues = {
  flame: ([r, g, b]) => g / r > 0.3 && g / r < 0.85 && b / r < 0.3,
  sunset: ([r, g, b]) => g / r > 0.2 && g / r < 0.65 && b / r < 0.5,
  peony: ([r, g, b]) => r > b * 1.15 && b > g * 1.1,
  ivory: (rgb) => Math.min(...rgb) / Math.max(...rgb) > 0.78,
};

test("each version is drawn from letters, in its own color, from every side", () =>
  stage(async (page) => {
    for (const name of Object.keys(hues)) {
      const looks = await page.evaluate((name) => {
        const parts = tulip.parts(name).filter((p) => p.kind === "petal" || p.kind === "center");
        const { look } = make(letters.atlas(phrases, type), parts);
        return [0, 1, 2, 3].map((k) => look(view({ spin: (k * Math.PI) / 2 })));
      }, name);
      for (const { fill, rgb, error } of looks) {
        assert.equal(error, 0);
        assert.ok(fill > 0.25 && fill < 0.85, `${name} fill ${fill}`);
        assert.ok(hues[name](rgb), `${name} color ${rgb}`);
      }
      const widths = looks.map(({ box }) => box[2] - box[0]);
      assert.ok(Math.min(...widths) > Math.max(...widths) * 0.75, `${name} widths ${widths}`);
    }
  }));

test("words read left to right on both sides of a petal", () =>
  stage(async (page) => {
    const [front, back, climbing, climbingBack] = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 2048;
      const pen = canvas.getContext("2d");
      pen.fillStyle = "#fff";
      for (let i = 0; i < 256; i++) {
        const x = (i % 8) * 256;
        const y = Math.floor(i / 8) * 64;
        pen.fillRect(x + 30, y + 6, 30, 52);
        pen.fillRect(x + 30, y + 6, 190, 12);
        pen.fillRect(x + 30, y + 26, 130, 8);
      }
      const atlas = { canvas, cols: 8, rows: 32, count: 238 };
      const sides = [[1, false], [-1, false], [1, true], [-1, true]];
      return sides.map(([side, along]) => {
        const flat = {
          id: 0, kind: "petal", grid: [4, 4], words: [1, 1], delay: 0, along,
          color: () => [1, 1, 1],
          position: (u, v) => [side * u * 0.5, v, 0],
        };
        return make(atlas, [flat]).look(view({ lean: 0 }));
      });
    });
    const half = (counts, from, to) => {
      const middle = (from + to) / 2;
      const sum = (a, b) => counts.slice(Math.round(a), Math.round(b)).reduce((x, y) => x + y, 0);
      return [sum(from, middle), sum(middle, to)];
    };
    for (const { columns, lines, box } of [front, back]) {
      const [left, right] = half(columns, box[0], box[2]);
      const [top, bottom] = half(lines, box[1], box[3]);
      assert.ok(left > right * 1.3, `left ${left} right ${right}`);
      assert.ok(top > bottom * 1.3, `top ${top} bottom ${bottom}`);
    }
    for (const { columns, lines, box } of [climbing, climbingBack]) {
      const [left, right] = half(columns, box[0], box[2]);
      const [top, bottom] = half(lines, box[1], box[3]);
      assert.ok(left > right * 1.3, `climbing left ${left} right ${right}`);
      assert.ok(bottom > top * 1.3, `climbing top ${top} bottom ${bottom}`);
    }
  }));

test("the finished stem is about 11 px in radius", () =>
  stage(async (page) => {
    const spans = await page.evaluate(() => {
      const stem = tulip.parts("ivory").filter((p) => p.kind === "stem");
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 2048;
      canvas.getContext("2d").fillRect(0, 0, 2048, 2048);
      const { look } = make({ canvas, cols: 8, rows: 32, count: 238 }, stem);
      const { lines } = look(view());
      return lines.filter((n) => n).sort((a, b) => a - b);
    });
    const middle = spans[Math.floor(spans.length / 2)];
    assert.ok(Math.abs(middle / 2 - 11) < 1.5, `radius ${middle / 2}`);
  }));

test("the stem and leaves turn together with the flower", () =>
  stage(async (page) => {
    const [before, after] = await page.evaluate(() => {
      const green = tulip.parts("ivory").filter((p) => p.kind === "leaf");
      const { look } = make(letters.atlas(phrases, type), green);
      return [0, Math.PI / 2].map((spin) => look(view({ spin })).box);
    });
    assert.ok(Math.abs(before[0] - after[0]) + Math.abs(before[2] - after[2]) > 25, `${before} ${after}`);
  }));

test("growth reveals the stem from the bottom", () =>
  stage(async (page) => {
    const [none, half, all] = await page.evaluate(() => {
      const { look } = make(letters.atlas(phrases, type), tulip.parts("ivory"));
      const only = (since) => (part) => (part.kind === "stem" ? [since, 1] : [0, 1]);
      return [0, 0.5, 1000].map((since) => look(view({ built: only(since) })));
    });
    assert.equal(none.lit, 0);
    assert.ok(half.box[1] > all.box[1] + 120 && Math.abs(half.box[3] - all.box[3]) < 12);
  }));

test("project agrees with what is drawn", () =>
  stage(async (page) => {
    const { box, points } = await page.evaluate(() => {
      const dot = {
        id: 0, kind: "petal", grid: [2, 2], words: [1, 1], delay: 0,
        color: () => [1, 1, 1],
        position: (u, v) => [0.3 + u * 0.03, 0.8 + v * 0.06, 0.2],
      };
      const { r, look } = make(letters.atlas(phrases, type), [dot]);
      const v = view({ spin: 0.6 });
      return { box: look(v).box, points: r.project([0.3, 0.83, 0.2], v) };
    });
    assert.ok(Math.abs((box[0] + box[2]) / 2 - points[0]) < 5, `${box} ${points}`);
    assert.ok(Math.abs((box[1] + box[3]) / 2 - points[1]) < 5, `${box} ${points}`);
  }));

test("create reports a missing WebGL2 instead of throwing", () =>
  stage(async (page) => {
    assert.equal(
      await page.evaluate(() => {
        const canvas = document.createElement("canvas");
        canvas.getContext = () => null;
        return renderer.create(canvas, letters.atlas(phrases, type));
      }),
      null,
    );
  }));

test("the inside of an open lily is lit, not shadowed like a tulip's cup", () =>
  stage(async (page) => {
    const [open, cupped] = await page.evaluate(() => {
      const petals = lily.parts("white").filter((p) => p.kind === "petal");
      const atlas = letters.atlas(phrases, type);
      const above = view({ lean: 1.2, origin: [640, 300], scale: 400 });
      return [petals, petals.map((p) => ({ ...p, cup: 1 }))].map((parts) => {
        const { rgb } = make(atlas, parts).look(above);
        return rgb.reduce((a, b) => a + b) / 3;
      });
    });
    assert.ok(open > cupped * 1.25, `${open} ${cupped}`);
  }));

test("a part can say a chosen phrase, and its lower edge counts as the start of the front", () =>
  stage(async (page) => {
    const { said, hashed, early, late } = await page.evaluate(() => {
      const sheet = (from, n) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 2048;
        const pen = canvas.getContext("2d");
        for (let i = from; i < from + n; i++) pen.fillRect((i % 8) * 256, Math.floor(i / 8) * 64, 256, 64);
        return { canvas, cols: 8, rows: 32, count: 238 };
      };
      const flat = (changes) => ({
        id: 3, kind: "ribbon", grid: [4, 4], words: [2, 1], delay: 0, says: [1, 1],
        color: () => [1, 1, 1],
        position: (u, v) => [u * 0.5, v, 0],
        ...changes,
      });
      const light = (atlas, part, v) => make(atlas, [part]).look(view({ lean: 0, ...v })).rgb[0] || 0;
      const said = light(sheet(239, 1), flat());
      const hashed = light(sheet(239, 1), flat({ says: undefined }));
      const pointed = flat({ kind: "stem", says: undefined, along: true, words: [1, 3], rim: 0.4 });
      const { look } = make(sheet(0, 238), [pointed]);
      const at = (since) => look(view({ lean: 0, built: () => [since * 100, 100] })).columns.map((n) => n > 0);
      const [early, late] = [at(0.43), at(1)].map((c) => [c[540], c[640], c[740]]);
      return { said, hashed, early, late };
    });
    assert.ok(said > hashed + 40, `${said} ${hashed}`);
    assert.deepEqual(early, [true, false, true]);
    assert.deepEqual(late, [true, true, true]);
  }));
