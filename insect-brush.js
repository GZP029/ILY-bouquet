const insectBrush = (() => {
  const { mix } = math;

  const strokes = {
    "/": [[48, 10, 12, 92]],
    "\\": [[12, 10, 48, 92]],
    "|": [[30, 6, 30, 96]],
    _: [[8, 91, 52, 91]],
    "-": [[12, 54, 48, 54]],
    "(": [[42, 8, 27, 26, 21, 50, 27, 76, 42, 94]],
    ")": [[18, 8, 33, 26, 39, 50, 33, 76, 18, 94]],
    "'": [[31, 12, 28, 34]],
    "`": [[29, 12, 32, 34]],
    ",": [[32, 76, 31, 84, 24, 93]],
    ".": [[30, 82, 30, 83]],
    '"': [[19, 12, 19, 34], [41, 12, 41, 34]],
    "~": [[9, 60, 15, 50, 23, 48, 37, 57, 45, 55, 51, 45]],
    ":": [[30, 38, 30, 39], [30, 76, 30, 77]],
    "=": [[10, 43, 50, 43], [10, 66, 50, 66]],
    "+": [[30, 34, 30, 78], [9, 56, 51, 56]],
    o: [["o", 30, 60, 17, 21]],
    O: [["o", 30, 50, 20, 34]],
    "*": [[30, 32, 30, 74], [13, 42, 47, 64], [47, 42, 13, 64]],
    "#": [[23, 16, 16, 86], [44, 16, 37, 86], [8, 38, 53, 38], [7, 64, 52, 64]],
    "@": [["o", 30, 52, 22, 37], ["o", 30, 54, 8, 14], [40, 40, 39, 66, 46, 70, 51, 62]],
    "<": [[48, 24, 12, 53, 48, 82]],
    ">": [[12, 24, 48, 53, 12, 82]],
    x: [[13, 46, 47, 84], [47, 46, 13, 84]],
    v: [[12, 44, 30, 86, 48, 44]],
    V: [[10, 14, 30, 88, 50, 14]],
    "^": [[13, 42, 30, 14, 47, 42]],
    ";": [[31, 38, 31, 39], [32, 74, 31, 82, 25, 92]],
    "%": [["o", 17, 30, 9, 14], ["o", 43, 74, 9, 14], [47, 16, 13, 88]],
    8: [["o", 30, 32, 15, 18], ["o", 30, 70, 19, 21]],
  };
  const grid = 8;

  function sheet(glyphs = ascii.glyphs) {
    const [w, h] = [64, 107];
    const rows = Math.ceil(glyphs.length / grid);
    const canvas = document.createElement("canvas");
    canvas.width = grid * w;
    canvas.height = rows * h;
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#000";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.lineCap = pen.lineJoin = "round";
    pen.globalCompositeOperation = "lighter";
    [...glyphs].forEach((mark, i) => {
      pen.save();
      pen.translate((i % grid) * w, Math.floor(i / grid) * h);
      pen.beginPath();
      pen.rect(0, 0, w, h);
      pen.clip();
      pen.scale(w / 60, h / 100);
      const path = new Path2D();
      for (const line of strokes[mark]) {
        if (line[0] === "o") {
          const [, x, y, a, b] = line;
          path.moveTo(x + a, y);
          path.ellipse(x, y, a, b, 0, 0, 2 * Math.PI);
          continue;
        }
        path.moveTo(line[0], line[1]);
        for (let k = 2; k < line.length; k += 2) path.lineTo(line[k], line[k + 1]);
      }
      pen.strokeStyle = "rgb(64,0,0)";
      for (const width of [26, 34, 42, 50]) {
        pen.lineWidth = width;
        pen.stroke(path);
      }
      pen.strokeStyle = "rgb(0,255,0)";
      pen.lineWidth = "'`,.:\"".includes(mark) ? 19 : 13;
      pen.stroke(path);
      pen.restore();
    });
    return { canvas, rows };
  }

  const vertexSource = `#version 300 es
  layout(location = 0) in vec3 at;
  layout(location = 1) in vec4 form;
  layout(location = 2) in vec4 tint;
  uniform vec2 origin, viewport, sheet;
  uniform float scale;
  out vec2 uv;
  flat out vec4 color;
  flat out float strength;
  void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
    vec2 d = (corner - 0.5) * vec2(1.0, 1.6667) * form.y;
    float c = cos(form.x), s = sin(form.x);
    vec2 pixel = origin + scale * vec2(at.x + d.x * c - d.y * s, -(at.y + d.x * s + d.y * c));
    gl_Position = vec4(pixel.x / viewport.x * 2.0 - 1.0, 1.0 - pixel.y / viewport.y * 2.0, -at.z / 4.0, 1.0);
    uv = (vec2(mod(form.z, sheet.x), floor(form.z / sheet.x)) + vec2(corner.x, 1.0 - corner.y)) / sheet;
    color = tint;
    strength = form.w;
  }`;

  const fragmentSource = `#version 300 es
  precision highp float;
  uniform sampler2D glyphs;
  in vec2 uv;
  flat in vec4 color;
  flat in float strength;
  out vec4 result;
  void main() {
    vec2 seen = texture(glyphs, uv, -0.7).rg;
    float ink = min(1.0, seen.g * 1.5) * strength;
    float dim = (color.a > 1.0 ? 1.0 : min(1.0, seen.r * 1.3) * color.a) * 0.9 * strength;
    result = vec4(color.rgb * (ink + 0.07 * dim * (1.0 - ink)), max(ink, dim));
  }`;

  const fields = [3, 4, 4];
  const stride = 11;
  const unit = 5;

  function create(canvas, scene) {
    const gl = canvas.getContext("webgl2");
    const loose = scene.letters || [];
    const room = scene.guests.length * (insects.trailLimit + 1200) + loose.length;
    const data = new Float32Array(room * stride);
    let program, at, sheetRows, vao, buffer;
    let count = 0;

    function compile(kind, source) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }

    function restore() {
      program = gl.createProgram();
      gl.attachShader(program, compile(gl.VERTEX_SHADER, vertexSource));
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragmentSource));
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error(gl.getProgramInfoLog(program));
      const names = ["origin", "viewport", "sheet", "scale", "glyphs"];
      at = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
      const { canvas: marks, rows } = sheet();
      sheetRows = rows;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, marks);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0);
      vao = gl.createVertexArray();
      buffer = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      let offset = 0;
      fields.forEach((size, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride * 4, offset * 4);
        gl.vertexAttribDivisor(i, 1);
        offset += size;
      });
      gl.bindVertexArray(null);
    }

    function put(x, y, z, tilt, width, glyph, strength, color, hides) {
      if (count === room) return;
      const o = count++ * stride;
      data[o] = x;
      data[o + 1] = y;
      data[o + 2] = z;
      data[o + 3] = tilt;
      data[o + 4] = width;
      data[o + 5] = glyph;
      data[o + 6] = strength;
      data[o + 7] = color[0];
      data[o + 8] = color[1];
      data[o + 9] = color[2];
      data[o + 10] = hides;
    }

    function putInsect(guest, view) {
      const width = scene.cell(guest, view.scale);
      const [x, y, z] = guest.at;
      const deep = view.flat ? 0 : 1;
      creatures.draw(guest.model, guest.pose, guest.flap, width, (dx, dy, dz, glyph, color) =>
        put(x + dx, y + dy, z + dz * deep + 0.05, 0, width, glyph, 1, color, 2));
    }

    function putTrail(guest, view) {
      const { life, cell } = guest.trail;
      const width = Math.max(cell, 4.2 / view.scale);
      const [m, l] = [Math.cos(view.lean), Math.sin(view.lean)];
      for (const { age, at, glyph, color, tilt } of guest.marks) {
        if (age >= life) continue;
        const left = 1 - age / life;
        const [x, y, z] = at;
        put(x, y * m - z * l, y * l + z * m, tilt, width * mix(0.45, 1, left), glyph, Math.min(1, left * 1.8), color, 0.9);
      }
    }

    function draw(view, frame) {
      if (gl.isContextLost()) return;
      count = 0;
      for (const l of loose) if (l.strength > 0) put(...l.at, l.tilt, l.width, l.glyph, l.strength, l.color, l.hides);
      for (const guest of scene.guests) if (guest.mode !== "away") putTrail(guest, view);
      for (const guest of scene.guests) if (guest.mode !== "away") putInsect(guest, view);
      if (!count) return;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * stride);
      gl.uniform1i(at.glyphs, unit);
      gl.uniform2f(at.sheet, grid, sheetRows);
      gl.uniform2f(at.origin, view.origin[0], view.origin[1]);
      gl.uniform2f(at.viewport, frame.w, frame.h);
      gl.uniform1f(at.scale, view.scale);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    }

    restore();
    canvas.addEventListener("webglcontextrestored", restore);
    return { draw };
  }
  return { create, strokes, sheet, grid };
})();
