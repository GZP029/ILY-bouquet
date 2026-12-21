const changeBrush = (() => {
  const vertexSource = `#version 300 es
  precision highp float;
  layout(location = 0) in vec3 start;
  layout(location = 1) in vec3 across;
  layout(location = 2) in vec3 above;
  layout(location = 3) in vec4 plan;
  layout(location = 4) in vec4 goal;
  layout(location = 5) in vec3 tint;
  layout(location = 6) in vec4 shade;
  layout(location = 7) in vec4 form;
  uniform float time, scale, unit;
  uniform vec2 spin, lean, origin, viewport, words, marks;
  out vec2 word, mark;
  out vec3 color;
  out float strength, turned;

  vec3 pose(vec3 p) {
    p = vec3(p.x * spin.x + p.z * spin.y, p.y, p.z * spin.x - p.x * spin.y);
    return vec3(p.x, p.y * lean.x - p.z * lean.y, p.y * lean.y + p.z * lean.x);
  }
  vec2 cellOf(float n, vec2 sheet) { return vec2(mod(n, sheet.x), floor(n / sheet.x)); }

  void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
    float span = plan.z - plan.y, seed = plan.w;
    float one = fract(seed * 17.31), two = fract(seed * 71.7), three = fract(seed * 233.9);
    float s = clamp((time - plan.y) / span, 0.0, 1.0);
    strength = (time > plan.y ? 1.0 : 0.0) * (1.0 - smoothstep(0.0, 0.35, time - plan.z));

    vec3 p = pose(start), right = pose(across), up = pose(above);
    float front = cross(right, up).z < 0.0 ? -1.0 : 1.0;
    if (form.z > 0.5) up *= front; else right *= front;
    vec2 from = origin + scale * vec2(p.x, -p.y);

    vec2 middle = viewport * vec2(0.5, 0.42);
    float side = seed < 0.5 ? -1.0 : 1.0;
    float turns = side * 6.28318 * (0.25 + 0.075 * span + 0.25 * three);
    vec2 ring = min(viewport.x * 0.46, viewport.y * 0.75) * mix(0.35, 1.0, sqrt(one)) * vec2(1.0, 0.46);
    vec2 away = from - middle;
    float angle = atan(away.y / 0.46, away.x) + turns * s;
    vec2 orbit = middle + ring * vec2(cos(angle), sin(angle)) + vec2(0.0, (two - 0.5) * viewport.y * 0.25);
    float freed = min(0.42, 2.6 / span);
    float loose = smoothstep(0.0, freed, s), home = smoothstep(0.45, 1.0, s);
    vec2 at = mix(mix(from, orbit, loose), goal.xy, home * home * (3.0 - 2.0 * home));

    turned = smoothstep(0.42, 0.78, s);
    float tall = unit * (4.2 + 2.6 * two);
    float tilt = 0.35 * sin(angle * 1.3 + seed * 9.0) * (1.0 - home) + goal.w * home;
    vec2 a = vec2(cos(tilt), sin(tilt)), b = vec2(a.y, -a.x);
    vec2 free = vec2(tall * mix(form.y, 0.6, turned), tall);
    vec2 last = 0.5 * goal.z * vec2(1.0, 1.6667);
    vec2 size = mix(free, last, smoothstep(0.6, 1.0, s));
    float held = 1.0 - smoothstep(0.0, freed * 0.52, s);
    vec2 x = mix(a * size.x, scale * vec2(right.x, -right.y), held);
    vec2 y = mix(b * size.y, scale * vec2(up.x, -up.y), held);
    vec2 pixel = at + x * corner.x + y * corner.y;

    float depth = mix(-p.z / 4.0 - 0.004, -0.9, smoothstep(freed * 0.05, freed * 0.7, s));
    gl_Position = strength > 0.0
      ? vec4(pixel.x / viewport.x * 2.0 - 1.0, 1.0 - pixel.y / viewport.y * 2.0, depth, 1.0)
      : vec4(2.0, 2.0, 2.0, 1.0);
    vec2 inner = vec2(corner.x, -corner.y) * 0.5 + 0.5;
    word = (cellOf(plan.x, words) + inner) / words;
    mark = (cellOf(form.x, marks) + clamp(inner, 0.04, 0.96)) / marks;
    float glow = 0.5 * smoothstep(0.0, freed * 0.2, s) * (1.0 - smoothstep(freed * 0.2, freed * 0.8, s));
    color = mix(mix(tint, vec3(1.0), glow), shade.rgb, smoothstep(0.35, 0.9, s));
    strength *= mix(mix(1.0, 0.72, loose), shade.a, home) * mix(1.0, smoothstep(0.15, 0.9, loose), form.w);
  }`;

  const fragmentSource = `#version 300 es
  precision highp float;
  uniform sampler2D atlas, glyphs;
  in vec2 word, mark;
  in vec3 color;
  in float strength, turned;
  out vec4 result;
  void main() {
    float text = min(1.0, texture(atlas, word).a * 1.5);
    float sign = min(1.0, texture(glyphs, mark, -0.7).g * 1.5);
    float ink = mix(text, sign, turned) * strength;
    result = vec4(color * ink, ink);
  }`;

  const names = "time scale unit spin lean origin viewport words marks atlas glyphs".split(" ");
  const fields = [3, 3, 3, 4, 4, 3, 4, 4];
  const stride = fields.reduce((a, b) => a + b);
  const unit = 7;

  function create(canvas, atlas) {
    const gl = canvas.getContext("webgl2");
    let program, at, vao, buffer, rows;
    let data = null;
    let [count, size, end] = [0, 1, 0];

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
      at = Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)]));
      const sheet = insectBrush.sheet(garden.glyphs);
      rows = sheet.rows;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0);
      vao = gl.createVertexArray();
      buffer = gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      let offset = 0;
      fields.forEach((n, i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, offset * 4);
        gl.vertexAttribDivisor(i, 1);
        offset += n;
      });
      gl.bindVertexArray(null);
      upload();
    }

    function upload() {
      if (!data) return;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    }

    function setFlights(trips, measure) {
      count = trips.length;
      size = measure;
      end = Math.max(...trips.map((f) => f.land)) + 0.4;
      data = new Float32Array(count * stride);
      trips.forEach((f, n) => {
        const { item } = f;
        data.set(
          [
            ...f.target, ...f.right, ...f.up,
            f.index, f.depart, f.land, f.seed,
            item.x, item.y, item.size, item.tilt,
            ...f.color, ...item.color, item.strength,
            garden.glyphs.indexOf(item.glyph), (atlas.aspects || [])[f.index] || 4, f.along ? 1 : 0, f.copy ? 1 : 0,
          ],
          n * stride,
        );
      });
      if (!gl.isContextLost()) upload();
    }

    function draw(time, view, page) {
      if (gl.isContextLost() || !count || time > end) return;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.uniform1i(at.atlas, 0);
      gl.uniform1i(at.glyphs, unit);
      gl.uniform1f(at.time, time);
      gl.uniform1f(at.scale, view.scale);
      gl.uniform1f(at.unit, size);
      gl.uniform2f(at.spin, Math.cos(view.spin), Math.sin(view.spin));
      gl.uniform2f(at.lean, Math.cos(view.lean), Math.sin(view.lean));
      gl.uniform2f(at.origin, view.origin[0], view.origin[1]);
      gl.uniform2f(at.viewport, page.w, page.h);
      gl.uniform2f(at.words, atlas.cols, atlas.rows);
      gl.uniform2f(at.marks, insectBrush.grid, rows);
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
    return { setFlights, draw };
  }
  return { create };
})();
