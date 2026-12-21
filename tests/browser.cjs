const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const root = path.join(__dirname, "..");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };

function serve() {
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, "http://localhost");
    if (url.pathname === "/blank") {
      const scripts = (url.searchParams.get("scripts") || "").split(",").filter(Boolean);
      response.setHeader("content-type", "text/html");
      return response.end(
        '<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">' +
          '<link rel="stylesheet" href="/scripts.css"><link rel="stylesheet" href="/style.css">' +
          scripts.map((s) => `<script src="/${s}"></script>`).join(""),
      );
    }
    const file = path.join(root, url.pathname === "/" ? "index.html" : url.pathname);
    fs.readFile(file, (error, data) => {
      if (error) return response.writeHead(404).end();
      response.setHeader("content-type", mime[path.extname(file)] || "application/octet-stream");
      response.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

async function open(
  address,
  { viewport = { width: 1280, height: 800 }, scale = 1, init, manual = true, launch, url, outside, calm = false } = {},
) {
  const server = await serve();
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    ...launch,
  });
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale, hasTouch: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  if (manual)
    await page.addInitScript(() => {
      window.requestAnimationFrame = (fn) => {
        window.nextFrame = fn;
        return 1;
      };
      window.step = (ms) => {
        const f = window.nextFrame;
        window.nextFrame = null;
        f(ms);
      };
    });
  if (init) await page.addInitScript(init);
  if (calm) await page.emulateMedia({ reducedMotion: "reduce" });
  if (outside)
    await page.route(/^(https?|wss?):/, (route) => {
      outside.push(route.request().url());
      return route.abort();
    });
  const close = async () => {
    await browser.close();
    server.close();
  };
  try {
    await page.goto(url || `http://127.0.0.1:${server.address().port}${address}`);
  } catch (e) {
    await close();
    throw e;
  }
  return { page, errors, close };
}

async function visit(run, { address = "/?flower=tulip", ...options } = {}) {
  const session = await open(address, options);
  const { page } = session;
  try {
    await page.waitForFunction(() => !!window.nextFrame, null, { polling: 20 });
    await page.evaluate(() => {
      let now = 0;
      step(0);
      window.play = (seconds) => {
        for (let i = 0; i < Math.round(seconds * 10); i++) step((now += 100));
        return show && show.state();
      };
      window.skip = (seconds) => step((now += seconds * 1000));
      window.lit = () => {
        step((now += 1));
        const canvas = document.querySelector("#flower");
        const gl = canvas.getContext("webgl2");
        const { width, height } = canvas;
        const data = new Uint8Array(width * height * 4);
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
        let count = 0;
        let low = 1;
        let high = 0;
        for (let p = 0; p < width * height; p++) {
          if (Math.max(data[4 * p], data[4 * p + 1], data[4 * p + 2]) < 40) continue;
          const y = 1 - Math.floor(p / width) / height;
          count++;
          low = Math.min(low, y);
          high = Math.max(high, y);
        }
        return { count, share: count / (width * height), top: low, bottom: high };
      };
    });
    await run(page, session);
    assert.deepEqual(session.errors, []);
  } finally {
    await session.close();
  }
}

module.exports = { open, visit };
