const { open } = require("./browser.cjs");

(async () => {
  const { page, close } = await open(process.argv[2] || "/", { manual: false, launch: { headless: false } });
  try {
    await page.waitForFunction(() => typeof show !== "undefined" && show, null, { polling: 100 });
    await page.mouse.click(20, 20);
    const result = await page.evaluate(
      () =>
        new Promise((done) => {
          const frames = { growing: [], blooming: [], alive: [] };
          let last;
          const watch = (now) => {
            const { phase } = show.state();
            const time = elapsed - startedAt;
            if (last && time > 2) frames[phase].push(now - last);
            last = now;
            if (time < 28) return requestAnimationFrame(watch);
            const gl = document.querySelector("#flower").getContext("webgl2");
            const info = gl.getExtension("WEBGL_debug_renderer_info");
            const summary = Object.entries(frames).map(([name, list]) => {
              list.sort((a, b) => a - b);
              const at = (share) => +list[Math.floor((list.length - 1) * share)].toFixed(1);
              return [name, { frames: list.length, median: at(0.5), p95: at(0.95), slowest: at(1) }];
            });
            done({
              ...Object.fromEntries(summary),
              quality,
              pixels: [gl.drawingBufferWidth, gl.drawingBufferHeight],
              screenScale: devicePixelRatio,
              hidden: document.hidden,
              chip: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
              browser: navigator.userAgent.split(" ").slice(-2).join(" "),
            });
          };
          requestAnimationFrame(watch);
        }),
    );
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
