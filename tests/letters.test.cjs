const test = require("node:test");
const assert = require("node:assert/strict");
const { open } = require("./browser.cjs");

test("every phrase has its own inked cell with a clear border", async () => {
  const { page, errors, close } = await open("/blank?scripts=math.js,phrases.js,letters.js,wrap.js");
  try {
    const result = await page.evaluate(async () => {
      await Promise.all([...document.fonts].map((f) => f.load()));
      const { canvas, cols, rows, count } = letters.atlas(
        phrases,
        (px) => "italic " + px + "px Cormorant, Scripts, serif",
        wrap.message,
      );
      const texts = [...phrases.map((p) => p[2]), ...wrap.message];
      const pixels = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      const empty = [];
      const spilled = [];
      for (let i = 0; i < texts.length; i++) {
        let ink = 0;
        let border = 0;
        for (let y = 0; y < 64; y++)
          for (let x = 0; x < 256; x++) {
            const px = (i % cols) * 256 + x;
            const py = Math.floor(i / cols) * 64 + y;
            const alpha = pixels[(py * canvas.width + px) * 4 + 3];
            ink += alpha > 128;
            if (x < 2 || x > 253 || y < 2 || y > 61) border += alpha;
          }
        if (ink < 200) empty.push(texts[i]);
        if (border) spilled.push(texts[i]);
      }
      return { size: [canvas.width, canvas.height], cols, rows, count, empty, spilled };
    });
    assert.deepEqual(result, {
      size: [2048, 2048],
      cols: 8,
      rows: 32,
      count: 238,
      empty: [],
      spilled: [],
    });
    assert.deepEqual(errors, []);
  } finally {
    await close();
  }
});
