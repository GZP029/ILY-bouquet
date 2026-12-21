const ascii = (() => {
  const glyphs = "/\\|_-()'`,.\"~:=+o*#@<>OxvV^;%8";
  const tall = 5 / 3;
  const number = Object.fromEntries([...glyphs].map((mark, i) => [mark, i]));

  const ramp = [...".:;=+xo*%8#"].map((mark) => number[mark]);
  const shade = (light) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(light * ramp.length)))];

  const lines = [..."-/|\\"].map((mark) => number[mark]);
  const line = (dx, dy) => {
    const turn = Math.atan2(dy, dx) / Math.PI;
    const part = ((turn % 1) + 1) % 1;
    return lines[part < 0.13 || part > 0.87 ? 0 : part < 0.43 ? 1 : part < 0.57 ? 2 : 3];
  };

  function raster(cols, rows) {
    const size = cols * rows;
    const depth = new Float32Array(size).fill(-Infinity);
    const light = new Float32Array(size);
    const paint = new Float32Array(size * 3);
    const owner = new Int16Array(size);
    const color = [0, 0, 0];
    let [left, right, top, bottom] = [cols, -1, rows, -1];

    function dot(x, y, z, bright, r, g, b, part) {
      const c = Math.round(x);
      const n = Math.round(y);
      if (c < 0 || n < 0 || c >= cols || n >= rows) return;
      const i = n * cols + c;
      if (z <= depth[i]) return;
      depth[i] = z;
      light[i] = bright;
      paint[3 * i] = r;
      paint[3 * i + 1] = g;
      paint[3 * i + 2] = b;
      owner[i] = part;
      if (c < left) left = c;
      if (c > right) right = c;
      if (n < top) top = n;
      if (n > bottom) bottom = n;
    }

    function goesOn(c, r, i) {
      if (c < 0 || r < 0 || c >= cols || r >= rows) return 0;
      const j = r * cols + c;
      return depth[j] > -Infinity && (owner[j] === owner[i] || depth[j] > depth[i]) ? 1 : 0;
    }

    function finish(each) {
      for (let r = top; r <= bottom; r++)
        for (let c = left; c <= right; c++) {
          const i = r * cols + c;
          if (depth[i] === -Infinity) continue;
          const [w, e, n, s] = [goesOn(c - 1, r, i), goesOn(c + 1, r, i), goesOn(c, r - 1, i), goesOn(c, r + 1, i)];
          let glyph;
          if (w + e + n + s === 4) glyph = shade(light[i]);
          else {
            const [nw, ne, sw, se] = [goesOn(c - 1, r - 1, i), goesOn(c + 1, r - 1, i), goesOn(c - 1, r + 1, i), goesOn(c + 1, r + 1, i)];
            const inX = 2 * (e - w) + ne + se - nw - sw;
            const inY = (2 * (n - s) + ne + nw - se - sw) / tall;
            glyph = inX || inY ? line(-inY, inX) : shade(light[i]);
            if (glyph === number["|"] && w !== e) glyph = number[w ? ")" : "("];
          }
          const inside = w + e + n + s === 4;
          const lit = inside ? 0.42 + 0.68 * light[i] : Math.max(0.8, 0.42 + 0.68 * light[i]);
          for (let k = 0; k < 3; k++) color[k] = Math.min(1, paint[3 * i + k] * lit);
          each(c, r, depth[i], glyph, color, i);
        }
      for (let r = top; r <= bottom; r++) depth.fill(-Infinity, r * cols + left, r * cols + right + 1);
      [left, right, top, bottom] = [cols, -1, rows, -1];
    }
    return { dot, finish, cols, rows };
  }

  return { glyphs, number, shade, line, raster, tall };
})();
