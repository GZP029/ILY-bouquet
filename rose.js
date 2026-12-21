const rose = (() => {
  const { smooth, clamp, mix, tau } = stem;
  const { sin, cos, pow, abs, PI } = Math;
  const duration = 11;
  const count = 37;
  const views = [];
  const line = 34,
    cell = 184;
  const tiles = new Map();
  let prepared = 0;

  function warmup() {
    const start = performance.now();
    while (prepared < entries.length && performance.now() - start < 3) tile(entries[prepared++][2]);
    if (prepared === entries.length && views.length < count + 5) prepare(views.length + 1);
  }

  function tile(text) {
    if (!tiles.has(text)) {
      const image = document.createElement("canvas");
      image.width = cell;
      image.height = line;
      const pen = image.getContext("2d");
      pen.textAlign = "center";
      pen.fillStyle = pen.strokeStyle = "#fff";
      pen.font = type(line * 1.19);
      const m = pen.measureText(text);
      const y = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
      pen.translate(cell / 2, line / 2);
      pen.scale((cell - 9) / m.width, 1);
      pen.lineWidth = 2.15;
      pen.strokeText(text, 0, y);
      pen.fillText(text, 0, y);
      tiles.set(text, image);
    }
    return tiles.get(text);
  }

  function pattern(id, size, leaf) {
    const rows = leaf ? 18 : Math.round(6 + 15 * size);
    const cols = leaf ? 1 : Math.round(1.3 + 4.7 * size);

    const sheet = document.createElement("canvas");
    sheet.width = cols * cell;
    sheet.height = rows * line;
    const pen = sheet.getContext("2d");
    for (let j = 0; j < rows; j++) {
      for (let k = 0; k < cols; k++) {
        const index = (id * 71 + j * 37 + k * 29) % entries.length;
        const text = entries[j === 0 ? (id + k) % 8 : index][2];
        pen.drawImage(tile(text), k * cell, j * line);
      }
    }
    const data = pen.getImageData(0, 0, sheet.width, sheet.height).data;
    const ink = new Uint8Array(data.length / 4);
    for (let i = 0; i < ink.length; i++) ink[i] = data[i * 4 + 3];
    const small = new Uint8Array(ink.length / 4);
    for (let y = 0; y < sheet.height; y += 2) {
      for (let x = 0; x < sheet.width; x += 2) {
        const i = y * sheet.width + x;
        small[(y / 2) * (sheet.width / 2) + x / 2] =
          (ink[i] + ink[i + 1] + ink[i + sheet.width] + ink[i + sheet.width + 1]) >> 2;
      }
    }
    return { ink, small, width: sheet.width, height: sheet.height };
  }

  function prepare(limit = count + 5) {
    for (let id = views.length; id < Math.min(count + 5, limit); id++) {
      const leaf = id >= count;
      const size = leaf ? 1 : pow(0.926, Math.max(0, id - 3)) * (0.962 + 0.067 * random(id + 51));
      const angle = leaf ? ((id - count) * tau) / 5 + 0.24 : id * 2.4 + 0.02 + random(id + 75) * 0.08;
      const phase = random(id + 13) * tau;
      const cols = leaf ? 8 : Math.round(9 + 21 * size);
      const rows = leaf ? 12 : Math.round(8 + 11 * size);
      const vertices = Array.from({ length: (cols + 1) * (rows + 1) }, () => ({
        x: 0,
        y: 0,
        z: 0,
        u: 0,
        v: 0,
        light: 0,
      }));
      views.push({
        id,
        leaf,
        size,
        angle,
        phase,
        cols,
        rows,
        vertices,
        texture: pattern(id, size, leaf),
      });
    }
    if (views.length === count + 5 && tiles.size) tiles.clear();
    return views;
  }

  function deform(part, t, view) {
    const { id, angle, phase, size: s, cols, rows, vertices, leaf, texture } = part;
    const build = smooth((t - (leaf ? 0.05 : 0.64 + 1.32 * (1 - s))) / (leaf ? 1.55 : 2.48));
    if (!build) return false;
    const open = smooth((t - 4.12 - (1 - s) * 2.58 - 0.38 * random(id + 79)) / (leaf ? 3.4 : 3.9));
    const theta = angle + view.yaw;
    const flip = cos(angle) < 0;
    const span = 0.98 + 0.39 * (1 - s) + 0.06 * sin(phase);
    const unfurl = pow(open, 0.87);

    for (let j = 0; j <= rows; j++) {
      const v = (j / rows) * build;
      const fold = pow(v, 5);
      for (let k = 0; k <= cols; k++) {
        const u = (2 * k) / cols - 1;
        const edge = u * u,
          tip = 1 - edge;
        let a, r, y, light;
        if (leaf) {
          a = theta + u * (0.42 * (1 - v) + 0.018) + 0.17 * v;
          r = 0.066 + v * (0.32 + 0.4 * open) + 0.15 * sin(PI * v);
          y =
            0.048 +
            v * (0.73 - 0.88 * open) +
            0.19 * sin(PI * v) -
            edge * 0.02 +
            open * v * (0.34 * cos(a));
          light = 0.35 + 0.48 * tip + 0.09 * sin(phase);
        } else {
          const ripple =
            0.027 * sin(u * 5 + phase) + 0.012 * sin(u * 11 - phase) + 0.007 * sin(17 * u + phase);
          a =
            theta +
            u * span * (0.45 + 0.55 * sin(1.64 * v)) +
            (0.39 + 0.39 * (1 - s)) * (v - 1) -
            0.38 * (1 - open) * v;
          const tight = (0.053 + 0.315 * s) * sin(v * 2.33 + 0.18) * (1 - 0.46 * fold);
          const bowl = s * (0.07 + 0.69 * sin(v * 1.45) + 0.235 * fold);
          r = mix(tight, bowl, unfurl) * (1 - 0.31 * edge + (0.49 - 0.32 * s) * u + ripple * fold);
          const high = 1.11 + 0.086 * sin(phase) * s - 0.048 * s;
          const cup = high * sin(v * 1.48) - s * s * (0.16 + 0.077 * cos(phase)) * fold;
          const bud = (1.16 - 0.096 * s) * sin(v * 1.42);
          y =
            mix(bud, cup, open) +
            v * (ripple * (0.17 + 1.21 * s) - edge * (0.024 + 0.22 * s) + 0.045 * u * s * cos(phase));
          y += 0.09 * s * tip * open * sin(PI * v) + 0.065 * (1 - open) * edge * v;
          const rim = pow(v, 12);
          const lit = 0.5 + 0.5 * cos(a + 0.93);
          light =
            0.12 +
            0.11 * v +
            0.19 * tip +
            0.26 * lit +
            0.58 * rim +
            0.085 * sin(phase + u * 3) * fold +
            0.25 * (1 - open);
          light *= 0.7 + 0.3 * smooth((v - 0.55) * 2.6);
        }
        const x = r * sin(a),
          z = r * cos(a);
        const height = y * view.up - z * view.tilt;
        const pt = vertices[j * (cols + 1) + k];
        pt.x = view.cx + view.scale * (x * view.cr + height * view.sr);
        pt.y = view.cy - view.scale * (height * view.cr - x * view.sr);
        pt.z = y * view.tilt + z * view.up;
        pt.u = (flip ? 1 - k / cols : k / cols) * (texture.width - 1);
        pt.v = (leaf ? 1 - v : 1 - (0.76 * v + 0.24 * pow(v, 3.4))) * (texture.height - 1);
        pt.light = light * smooth(build * 5);
      }
    }
    return true;
  }

  function triangle(buffer, part, A, B, C) {
    const { width, height, depth, pixels, light } = buffer;
    const { texture, leaf } = part;
    let { ink, width: stride, height: lines } = texture;
    const x0 = Math.max(0, Math.ceil(Math.min(A.x, B.x, C.x)));
    const x1 = Math.min(width - 1, Math.floor(Math.max(A.x, B.x, C.x)));
    const y0 = Math.max(0, Math.ceil(Math.min(A.y, B.y, C.y)));
    const y1 = Math.min(height - 1, Math.floor(Math.max(A.y, B.y, C.y)));
    const bx = B.x - A.x,
      by = B.y - A.y,
      cx = C.x - A.x,
      cy = C.y - A.y;
    const det = bx * cy - by * cx;
    if (abs(det) < 0.00001 || x0 > x1 || y0 > y1) return;
    const db = cy / det,
      dc = -by / det;
    const texArea = (B.u - A.u) * (C.v - A.v) - (C.u - A.u) * (B.v - A.v);
    const otherSide = det * texArea < 0;
    const downsample = abs(texArea) > abs(det) * 3;
    if (downsample) {
      ink = texture.small;
      stride /= 2;
      lines /= 2;
    }
    const reverseY = otherSide && (B.x - A.x) * (B.u - A.u) + (C.x - A.x) * (C.u - A.u) > 0;
    for (let y = y0; y <= y1; y++) {
      let b = ((x0 - A.x) * cy - (y - A.y) * cx) / det;
      let c = ((y - A.y) * bx - (x0 - A.x) * by) / det;
      for (let x = x0; x <= x1; x++, b += db, c += dc) {
        const a = 1 - b - c;
        if (a < -0.00001 || b < -0.00001 || c < -0.00001) continue;
        const p = y * width + x;
        const z = a * A.z + b * B.z + c * C.z;
        if (z <= depth[p]) continue;
        depth[p] = z;
        let u = a * A.u + b * B.u + c * C.u;
        let v = a * A.v + b * B.v + c * C.v;
        if (reverseY) v = texture.height - 1 - v;
        else if (otherSide) u = texture.width - 1 - u;
        if (downsample) {
          u *= 0.5;
          v *= 0.5;
        }
        const ix = Math.min(stride - 2, u | 0),
          iy = Math.min(lines - 2, v | 0),
          offset = iy * stride + ix;
        const mask = mix(
          mix(ink[offset], ink[offset + 1], Math.min(1, u - ix)),
          mix(ink[offset + stride], ink[offset + stride + 1], Math.min(1, u - ix)),
          Math.min(1, v - iy),
        );
        const l = a * A.light + b * B.light + c * C.light;
        const i = p * 4;
        light[p] = leaf ? -l : l;
        pixels[i] = mask;
        pixels[i + 3] = 255;
      }
    }
  }

  function shade({ width, height, depth, pixels, light, scale }) {
    const dist = Math.round(scale * 0.038);
    const samples = [
      dist,
      -dist,
      dist * width,
      -dist * width,
      dist * (width - 1),
      dist * (width + 1),
      -dist * (width - 1),
      -dist * (width + 1),
    ];
    for (let p = 0; p < depth.length; p++) {
      const i = p * 4;
      if (!pixels[i + 3] || !pixels[i]) continue;
      const mask = pixels[i] / 255;
      if (light[p] < 0) {
        pixels[i] = (32 - 86 * light[p]) * mask;
        pixels[i + 1] = (66 - 155 * light[p]) * mask;
        pixels[i + 2] = (28 - 43 * light[p]) * mask;
        continue;
      }
      let edge = 0,
        shadow = 0;
      for (let q = 0; q < 8; q++) {
        const delta = depth[p] - depth[p + samples[q]];
        edge += clamp((delta - 0.035) * 8);
        shadow += clamp((-delta - 0.02) * 8);
      }
      const l = light[p] * (1 - 0.165 * shadow) + edge * 0.14;
      const glint = clamp((l - 0.75) * 1.69);
      pixels[i] = Math.min(255, 13 + 371 * l) * mask;
      pixels[i + 1] = (3 + 16 * l + 104 * glint * glint) * mask;
      pixels[i + 2] = (13 + 39 * l + 74 * glint) * mask;
    }
  }

  function rasterizer(radius, scale) {
    const layer = document.createElement("canvas");
    layer.width = Math.ceil(2.64 * scale);
    layer.height = Math.ceil(2.2 * scale);
    const pen = layer.getContext("2d");
    const image = pen.createImageData(layer.width, layer.height);
    const buffer = {
      width: layer.width,
      height: layer.height,
      depth: new Float32Array(layer.width * layer.height),
      light: new Float32Array(layer.width * layer.height),
      scale,
      pixels: image.data,
    };
    const cx = layer.width / 2,
      cy = 1.54 * scale;
    return function draw(ctx, x, y, t) {
      const turn = smooth((t - 2) / 9);
      const elevation = 0.22 + 0.61 * smooth((t - 3.62) / 6.9);
      const roll = -0.075 + 0.033 * turn;
      const view = {
        cx,
        cy,
        scale,
        yaw: (turn - 1) * 2.26,
        tilt: sin(elevation),
        up: cos(elevation),
        cr: cos(roll),
        sr: sin(roll),
      };
      buffer.pixels.fill(0);
      buffer.depth.fill(-Infinity);
      for (const part of prepare()) {
        if (!deform(part, t, view)) continue;
        const { vertices, cols, rows } = part;
        const start = part.id >= count || part.id < 6 ? 0 : part.id < 14 ? 0.39 : 0.68;
        for (let j = Math.floor(rows * start); j < rows; j++)
          for (let k = 0; k < cols; k++) {
            const i = j * (cols + 1) + k;
            const a = vertices[i],
              b = vertices[i + 1],
              c = vertices[i + cols + 1],
              d = vertices[i + cols + 2];
            triangle(buffer, part, a, b, d);
            triangle(buffer, part, a, d, c);
          }
      }
      shade(buffer);
      pen.putImageData(image, 0, 0);
      const fac = radius / scale;
      ctx.drawImage(layer, x - cx * fac, y - cy * fac, layer.width * fac, layer.height * fac);
    };
  }
  function gather(ctx, x, y, radius, time) {
    const width = ctx.canvas.clientWidth;
    const height = ctx.canvas.clientHeight;
    for (let i = 0; i < 53; i++) {
      const life = 1.28 + 0.45 * random(i + 40);
      const u = (time + 0.98 - i * 0.072) / life;
      if (u <= 0 || u >= 1) continue;
      const side = i % 2 ? 1 : -1;
      const p = smooth(u);
      const phase = sin(PI * p);
      const startX = x + side * width * (0.22 + 0.205 * random(i + 300));
      const startY = height * (0.1 + 0.68 * random(i + 49));
      const rise = smooth((time - 0.34) / 3);
      const endY = y - radius * rise * (0.35 + 0.58 * random(i + 6));
      const px = mix(startX, x + side * radius * 0.15, p);
      const py = mix(startY, endY, p) - phase * radius * 0.23;
      const size = Math.min(height * 0.025, width * 0.039) * (0.77 + random(i) * 0.42) * (1 - p * 0.52);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(side * (0.14 * phase + p * 0.44));
      ctx.globalAlpha = smooth(u * 4) * smooth((1 - u) * 3.1) * 0.87;
      ctx.font = type(size);
      ctx.textAlign = "center";
      ctx.fillStyle = i < 8 ? "#9add69" : color([255, 175 - 153 * p, 176 - 126 * p]);
      ctx.fillText(
        entries[(i * 29) % entries.length][2],
        0,
        0,
        Math.min(width * 0.21, 2 * (Math.min(px, width - px) - 2)),
      );
      ctx.restore();
    }
  }

  function renderer(radius, dpr) {
    let animation, still;
    return (ctx, x, y, t) => {
      if (t <= -1) return;
      if (t < 4.6) gather(ctx, x, y, radius, t);
      if (t <= 0) return;
      const scale = Math.min(735, Math.ceil(radius * dpr * 1.35));
      if (t < duration) {
        animation ??= rasterizer(radius, Math.min(254, scale));
        animation(ctx, x, y, t);
      } else {
        animation = null;
        still ??= rasterizer(radius, scale);
        still(ctx, x, y, t);
      }
    };
  }

  return { renderer, duration, warmup };
})();
