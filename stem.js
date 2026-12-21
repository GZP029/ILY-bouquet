const stem = (() => {
  const turns = 78;
  const sides = 5;
  const tau = 2 * Math.PI;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
  const mix = (a, b, t) => a + (b - a) * t;
  const bell = (x) => Math.exp(-x * x);
  const twist = (row) => 0.24 * Math.sin(row * 0.27) + 0.08 * Math.sin(row * 1.1);

  function motion(time, first, last) {
    const u = clamp((time - first) / (last - first));
    const ramp = 0.1;
    const distance =
      u < ramp
        ? (u * u) / (2 * ramp)
        : u > 1 - ramp
          ? 1 - ramp - (1 - u) ** 2 / (2 * ramp)
          : u - ramp / 2;
    const spin = (2 * tau * distance) / (1 - ramp);
    const float = smooth(u * 9) * smooth((1 - u) * 9);
    return {
      spin,
      cos: Math.cos(spin),
      sin: Math.sin(spin),
      dx: 0.32 * float * Math.sin(tau * 1.5 * u),
      dy: 0.022 * float * Math.sin(tau * 3 * u),
    };
  }

  function geometry(width, height) {
    const length = height * 0.77,
      bottom = height * 0.93;
    const radius = Math.min(length * 0.058, width * 0.094);
    const pitch = length / turns;
    function center(t) {
      return radius * (1 - t) * (-0.72 - 0.99 * Math.sin(2.05 * Math.PI * t + 0.095) + 3.2 * t);
    }
    function ring(t) {
      const node = 0.1 * bell((t - 0.29) / 0.027) + 0.12 * bell((t - 0.67) / 0.024);
      const r =
        radius * (1.08 - 0.27 * t + node + 0.075 * bell(t / 0.024) + 0.07 * bell((1 - t) / 0.029));
      const slope = (center(t + 0.001) - center(t - 0.001)) / (0.002 * length);
      return { x: center(t), y: bottom - t * length, r, slope };
    }
    function project(ring, pose) {
      return {
        x: width * 0.5 + ring.x * pose.cos + radius * pose.dx,
        y: ring.y + height * pose.dy,
        angle: Math.atan(ring.slope * pose.cos),
      };
    }
    return { length, radius, pitch, ring, project, bottom };
  }

  const section = Array.from({ length: 1025 }, (_, i) => {
    const a = Math.asin(i / 512 - 1);
    const diffuse = Math.max(0, Math.cos(a + 0.54));
    const face = Math.cos(a),
      gloss = diffuse ** 10;
    return {
      u: a / tau,
      z: face,
      red: 10 + 74 * diffuse + 70 * gloss + 10 * face,
      green: 58 + 106 * diffuse + 30 * gloss + 74 * face,
      blue: 21 + 33 * diffuse + 26 * gloss + 19 * face,
    };
  });
  const stride = 1024,
    line = 30;
  function typeset(words, type) {
    const sheet = document.createElement("canvas");
    sheet.width = stride;
    sheet.height = line * turns;
    const pen = sheet.getContext("2d");
    const cell = stride / sides;
    pen.textAlign = "center";
    pen.fillStyle = pen.strokeStyle = "#fff";
    pen.lineWidth = 1.1;
    for (const word of words) {
      pen.save();
      pen.translate(cell * (word.side + 0.5), line * (turns - word.row - 0.5));
      const size = line * 1.23;
      pen.font = type(size, word.i === 0);
      pen.scale((cell * 0.94) / (size * word.ratio), 1);
      pen.strokeText(word.text, 0, size * word.offset);
      pen.fillText(word.text, 0, size * word.offset);
      pen.restore();
    }
    const pixels = pen.getImageData(0, 0, sheet.width, sheet.height).data;
    const alpha = new Uint8Array(stride * sheet.height);
    for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
    return alpha;
  }

  function coverage(alpha, u, v, landed) {
    if (v < 0 || v >= turns) return 0;
    const x = (u - Math.floor(u)) * stride;
    const row = turns - 1 - Math.floor(v);
    const visibility = clamp(landed - row * sides - Math.floor((x * sides) / stride));
    if (!visibility) return 0;
    const y = v * line,
      ix = x | 0,
      iy = y | 0,
      fx = x - ix,
      fy = y - iy;
    const offset = iy * stride + ix;
    const next = iy * stride + ((ix + 1) % stride);
    const a = mix(alpha[offset], alpha[next], fx);
    const b = mix(alpha[offset + stride] || 0, alpha[next + stride] || 0, fx);
    return (mix(a, b, fy) * visibility) / 255;
  }

  function surface(shape, dpr, height, alpha) {
    const layer = document.createElement("canvas");
    layer.width = 2 * Math.ceil(shape.radius * dpr * 2.9);
    layer.height = Math.ceil(height * dpr);
    const pen = layer.getContext("2d");
    const pixels = pen.createImageData(layer.width, layer.height);
    const data = pixels.data;
    const rows = Array.from({ length: layer.height }, (_, j) => {
      const t = (shape.bottom - j / dpr) / shape.length;
      return { ...shape.ring(clamp(t)), v: (1 - t) * turns, twist: twist(t * turns - 0.5) / tau };
    });
    return function draw(target, pose, landed) {
      const first = Math.max(0, Math.floor(dpr * (shape.bottom - (landed / sides + 4) * shape.pitch)));
      const end = Math.min(layer.height, Math.ceil(dpr * (shape.bottom + shape.pitch * 4)));
      data.fill(0, first * layer.width * 4, end * layer.width * 4);
      for (let j = first; j < end; j++) {
        const row = rows[j];
        const cx = layer.width / 2 + row.x * pose.cos * dpr;
        const r = row.r * dpr;
        const origin = 0.5 / sides - pose.spin / tau - row.twist;
        const slope = (row.slope * pose.cos) / (shape.pitch * dpr);
        for (let k = Math.ceil(cx - r); k <= cx + r; k++) {
          const s = section[Math.round(512 * (1 + (k - cx) / r))];
          const v = row.v - (k - cx) * slope;
          const front = coverage(alpha, origin + s.u, v - 0.57 * s.z, landed);
          const rear = coverage(alpha, origin + 0.5 - s.u, v + 0.57 * s.z, landed) * (1 - front);
          const p = (j * layer.width + k) * 4;
          data[p] = s.red * front + 9 * rear;
          data[p + 1] = s.green * front + 48 * rear;
          data[p + 2] = s.blue * front + 22 * rear;
          data[p + 3] = 255;
        }
      }
      pen.putImageData(pixels, 0, 0, 0, first, layer.width, end - first);
      target.save();
      target.globalCompositeOperation = "lighter";
      target.drawImage(
        layer,
        0,
        first,
        layer.width,
        end - first,
        target.canvas.width / dpr / 2 - layer.width / dpr / 2 + shape.radius * pose.dx,
        first / dpr + height * pose.dy,
        layer.width / dpr,
        (end - first) / dpr,
      );
      target.restore();
    };
  }
  return { turns, sides, geometry, motion, typeset, surface, smooth, clamp, mix, tau, twist };
})();
