const renderer = (() => {
  const { mix, smooth } = math;
  const stages = 5;

  const vertexSource = `#version 300 es
  layout(location = 0) in vec3 fromPlace;
  layout(location = 1) in vec3 fromNormal;
  layout(location = 2) in vec3 toPlace;
  layout(location = 3) in vec3 toNormal;
  layout(location = 4) in vec2 uv;
  layout(location = 5) in vec3 tint;
  layout(location = 6) in vec4 traits;
  layout(location = 7) in vec4 spoken;
  layout(location = 8) in vec2 extra;
  flat out vec4 kind, message;
  flat out vec2 more;
  uniform float blend, scale;
  uniform vec2 spin, lean, origin, viewport, push;
  out vec2 place;
  out vec3 normal, color;

  vec3 pose(vec3 p) {
    p = vec3(p.x * spin.x + p.z * spin.y, p.y, p.z * spin.x - p.x * spin.y);
    return vec3(p.x, p.y * lean.x - p.z * lean.y, p.y * lean.y + p.z * lean.x);
  }

  void main() {
    vec3 p = pose(mix(fromPlace, toPlace, blend));
    p.xy += push * uv.y * uv.y;
    p.y -= 0.35 * dot(push, push) * uv.y * uv.y;
    vec2 pixel = origin + scale * vec2(p.x, -p.y);
    gl_Position = vec4(pixel.x / viewport.x * 2.0 - 1.0, 1.0 - pixel.y / viewport.y * 2.0, -p.z / 4.0, 1.0);
    normal = pose(mix(fromNormal, toNormal, blend));
    place = uv;
    color = tint;
    kind = traits;
    message = spoken;
    more = extra;
  }`;

  const fragmentSource = `#version 300 es
  precision highp float;
  precision highp int;
  uniform sampler2D atlas;
  uniform vec2 sheet, words, pointer;
  uniform float since, span, ripe, glow, reach;
  uniform int id, count;
  flat in vec4 kind, message;
  flat in vec2 more;
  in vec2 place;
  in vec3 normal, color;
  out vec4 result;

  void main() {
    bool outside = gl_FrontFacing;
    int along = int(kind.x + 0.5), petal = int(kind.y + 0.5), saying = int(more.y + 0.5);
    float paper = kind.z, rim = kind.w, cup = more.x;
    vec2 sheetPlace = vec2(outside ? place.x : 1.0 - place.x, place.y);
    if (along == 1) sheetPlace = vec2(sheetPlace.y, 1.0 - sheetPlace.x);
    vec2 spot = sheetPlace * words;
    ivec2 cell = ivec2(min(floor(spot), words - 1.0));
    int index = saying > 0
      ? count + int(message[(cell.y * int(words.x) + cell.x) % saying] + 0.5)
      : (id * 71 + cell.y * 37 + cell.x * 29) % count;
    float height = along == 1 ? (float(cell.x) + 0.5) / words.x : (float(cell.y) + 0.5) / words.y;
    if (rim < 1.0) {
      float beside = along == 1 ? (float(cell.y) + 0.5) / words.y : (float(cell.x) + 0.5) / words.x;
      height *= mix(rim, 1.0, pow(1.0 - abs(2.0 * beside - 1.0), 1.15));
    }
    float landed = since - span * (0.04 + 0.8 * height + 0.14 * float((index * 53) % 97) / 97.0);
    if (landed < 0.0) discard;
    vec2 corner = vec2(index % int(sheet.x), index / int(sheet.x));
    vec2 inner = clamp(spot - vec2(cell), 0.0, 1.0);
    vec2 turn = vec2(1.0, -1.0) / sheet;
    float ink = textureGrad(atlas, (corner + vec2(inner.x, 1.0 - inner.y)) / sheet,
      dFdx(spot) * turn, dFdy(spot) * turn).a;
    ink = min(1.0, ink * 1.5) * smoothstep(0.0, 0.3, landed);

    vec3 n = normalize(normal) * (outside ? 1.0 : -1.0);
    float key = 0.5 + 0.5 * dot(n, normalize(vec3(-0.5, 0.6, 0.65)));
    float light = 0.42 + 0.92 * key * key;
    vec3 paint = color;
    if (petal == 1) {
      float side = abs(place.x * 2.0 - 1.0);
      paint = mix(vec3(0.42, 0.62, 0.27), paint, smoothstep(0.15, 1.0, place.y * 0.85 + ripe * 1.4));
      light *= outside ? mix(0.8, 1.0, smoothstep(0.0, 0.35, place.y)) : mix(mix(0.9, 0.22, cup), 0.95, smoothstep(0.1, 0.95, place.y));
      light += 0.1 * pow(side, 7.0) + 0.16 * pow(place.y, 12.0);
      light += 0.12 * pow(max(0.0, dot(n, normalize(vec3(-0.35, 0.45, 0.85)))), 24.0);
    }
    if (paper > 0.0) {
      light = 0.72 + 0.34 * key;
      float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.99, 78.23))) * 437.585);
      if (ink < paper && grain > landed / 0.5) discard;
      ink = max(ink, paper);
    }
    float fresh = exp(-landed * 1.7);
    paint = mix(paint, vec3(1.0), 0.3 * fresh);
    light += 0.5 * fresh;
    float near = 1.0 - smoothstep(0.0, reach, distance(gl_FragCoord.xy, pointer));
    light *= 1.0 + 0.6 * glow * near;
    result = vec4(paint * light * ink, 1.0);
  }`;

  const swarmVertexSource = `#version 300 es
  layout(location = 0) in vec3 target;
  layout(location = 1) in vec3 across;
  layout(location = 2) in vec3 above;
  layout(location = 3) in vec3 facing;
  layout(location = 4) in vec3 tint;
  layout(location = 5) in vec4 plan;
  layout(location = 6) in vec3 form;
  layout(location = 7) in vec3 hub;
  uniform float time, scale, wide, middle, ground, tall;
  uniform vec2 spin, lean, origin, viewport, sheet;
  uniform int mist;
  out vec2 uv;
  out vec3 color;
  out float strength, drift;

  vec3 turn(vec3 p) { return vec3(p.x * spin.x + p.z * spin.y, p.y, p.z * spin.x - p.x * spin.y); }
  vec3 tip(vec3 p) { return vec3(p.x, p.y * lean.x - p.z * lean.y, p.y * lean.y + p.z * lean.x); }

  void main() {
    vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
    float depart = plan.y, arrive = plan.z, seed = plan.w;
    float one = fract(seed * 17.31), two = fract(seed * 71.7), three = fract(seed * 233.9);
    vec3 home = turn(target);
    vec3 outward = normalize(turn(facing));
    float front = tip(outward).z < 0.0 ? -1.0 : 1.0;
    vec3 place, right, up;
    drift = seed * 40.0 + time * 0.35;

    if (mist == 1) {
      float life = (time - arrive + 0.5) / 1.9;
      strength = smoothstep(0.0, 0.3, life) * (1.0 - smoothstep(0.35, 1.0, life)) * (front > 0.0 ? 1.0 : 0.45) * form.z;
      float size = mix(0.05, 0.12, life) * (0.8 + 0.5 * one);
      place = tip(home) + vec3(0.02 * sin(drift), 0.05 * life, 0.0);
      right = vec3(size, 0.0, 0.0);
      up = vec3(0.0, size, 0.0);
      uv = corner;
      color = mix(tint, vec3(0.92, 0.95, 1.0), 0.45);
    } else {
      float s = clamp((time - depart) / (arrive - depart), 0.0, 1.0);
      strength = (time > depart ? 1.0 : 0.0) * (1.0 - smoothstep(0.1, 0.4, time - arrive));
      float circle = mix(0.22, 1.0, one * one);
      float radius = mix(wide * 1.08 + 0.15, circle, 1.0 - pow(1.0 - min(1.0, s / 0.8), 1.8));
      float angle = (seed < 0.5 ? 0.0 : 3.14159) + (two - 0.5) * 1.1 + s * s * 6.28318 * (1.3 + 0.9 * three);
      float rise = mix(ground + tall * (0.65 * three - 0.05), target.y + 0.25 * (two - 0.4), smoothstep(0.1, 1.0, s));
      vec3 center = turn(vec3(hub.x, 0.0, hub.y));
      float close = smoothstep(0.0, 0.7, s);
      vec3 path = vec3(mix(middle, center.x, close) + radius * cos(angle), rise, center.z * close + radius * sin(angle));
      if (hub.z > 0.5) {
        float left = 1.0 - s;
        angle = atan(home.z, home.x) + 6.28318 * (1.1 + 0.9 * three) * pow(left, 1.5);
        radius = length(home.xz) + (0.06 + 0.42 * one * one) * smoothstep(0.0, 0.4, left);
        rise = target.y + 0.34 * (two - 0.4) * smoothstep(0.0, 0.5, left);
        vec3 edge = vec3(middle + (seed < 0.5 ? 1.0 : -1.0) * (wide * 1.08 + 0.15), ground + tall * (0.65 * three - 0.05), 0.0);
        path = mix(edge, vec3(radius * cos(angle), rise, radius * sin(angle)), smoothstep(0.0, 0.5, s));
      }
      float settle = smoothstep(0.66, 1.0, s);
      place = tip(mix(path, home + outward * front * 0.006, settle));
      float size = (0.0105 + 0.008 * two) * (hub.z > 0.5 ? 1.25 : 1.0);
      float tilt = 0.3 * sin(angle + seed * 9.0);
      float turned = front;
      vec3 finalRight = tip(turn(across)) * (form.y > 0.5 ? 1.0 : turned);
      vec3 finalUp = tip(turn(above)) * (form.y > 0.5 ? turned : 1.0);
      float fit = smoothstep(0.72, 1.0, s);
      right = mix(vec3(cos(tilt), sin(tilt), 0.0) * size * form.x, finalRight, fit);
      up = mix(vec3(-sin(tilt), cos(tilt), 0.0) * size, finalUp, fit);
      float crossing = smoothstep(0.05, 0.3, place.z) * (1.0 - smoothstep(0.05, 0.3, abs(place.x - center.x)));
      strength *= 1.0 - (hub.z > 0.5 ? 0.2 : 0.75) * crossing * (1.0 - fit);
      vec2 cell = vec2(mod(plan.x, sheet.x), floor(plan.x / sheet.x));
      uv = (cell + vec2(corner.x, -corner.y) * 0.5 + 0.5) / sheet;
      float depth = clamp(0.5 + place.z * 0.55, 0.0, 1.0);
      color = mix(vec3(0.95), tint, smoothstep(0.25, 0.9, s)) * mix(hub.z > 0.5 ? 0.45 : 0.22, 1.0, mix(depth * depth, 0.8, fit));
    }
    vec3 p = place + right * corner.x + up * corner.y;
    vec2 pixel = origin + scale * vec2(p.x, -p.y);
    gl_Position = strength > 0.0
      ? vec4(pixel.x / viewport.x * 2.0 - 1.0, 1.0 - pixel.y / viewport.y * 2.0, -p.z / 4.0, 1.0)
      : vec4(2.0, 2.0, 2.0, 1.0);
  }`;

  const swarmFragmentSource = `#version 300 es
  precision highp float;
  precision highp int;
  uniform sampler2D atlas;
  uniform int mist;
  uniform float haze;
  in vec2 uv;
  in vec3 color;
  in float strength, drift;
  out vec4 result;

  float grain(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 437.585); }
  float cloud(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(grain(i), grain(i + vec2(1, 0)), f.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), f.x), f.y);
  }

  void main() {
    if (mist == 1) {
      float body = max(0.0, 1.0 - length(uv));
      float wisps = 0.35 + 0.9 * cloud(uv * 1.8 + drift) * cloud(uv * 3.7 - drift);
      float alpha = body * body * wisps * strength * haze;
      result = vec4(color * alpha, alpha * 0.8);
    } else {
      float ink = min(1.0, texture(atlas, uv).a * 1.5) * strength;
      result = vec4(color * ink, ink);
    }
  }`;

  const uniforms =
    "spin lean origin viewport push sheet words pointer blend scale since span ripe glow reach id count".split(" ");

  const swarmUniforms = "time scale wide middle ground tall spin lean origin viewport sheet mist haze".split(" ");

  const rigid = (part) => ["stem", "leaf", "paper"].includes(part.kind);

  function bake(part) {
    const [cols, rows] = part.grid;
    const across = cols + 1;
    const total = across * (rows + 1);
    const still = rigid(part);
    const count = still ? 1 : stages;
    const shape = new Float32Array(total * 6 * count);
    const surface = new Float32Array(total * 5);
    const indices = new Uint16Array(cols * rows * 6);
    for (let k = 0; k < count; k++) {
      const points = [];
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++)
          points.push(part.position((2 * i) / cols - 1, j / rows, still ? 1 : k / (stages - 1)));
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const n = j * across + i;
          const left = points[n - (i > 0)],
            right = points[n + (i < cols)];
          const below = points[n - (j > 0) * across],
            above = points[n + (j < rows) * across];
          const a = right.map((c, d) => c - left[d]);
          const b = above.map((c, d) => c - below[d]);
          const normal = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
          const length = Math.hypot(...normal) || 1;
          shape.set([...points[n], ...normal.map((c) => c / length)], (k * total + n) * 6);
        }
    }
    for (let j = 0, at = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++, at += 5)
        surface.set([i / cols, j / rows, ...part.color((2 * i) / cols - 1, j / rows)], at);
    for (let j = 0, at = 0; j < rows; j++)
      for (let i = 0; i < cols; i++, at += 6) {
        const n = j * across + i;
        indices.set([n, n + 1, n + across + 1, n, n + across + 1, n + across], at);
      }
    return { part, shape, surface, indices, total, count };
  }

  function create(canvas, atlas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) return null;
    let program,
      at,
      swarmProgram,
      swarmAt,
      swarmSheet,
      swarmData = null,
      swarmEnd = 0,
      baked = [],
      width = 1,
      height = 1,
      ratio = 1;

    function compile(kind, source) {
      const shader = gl.createShader(kind);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    }

    function upload(mesh) {
      mesh.vao = gl.createVertexArray();
      gl.bindVertexArray(mesh.vao);
      mesh.surfaceBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.surfaceBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.surface, gl.STATIC_DRAW);
      gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(5, 3, gl.FLOAT, false, 20, 8);
      mesh.shapeBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.shapeBuffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh.shape, gl.STATIC_DRAW);
      mesh.indexBuffer = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.indexBuffer);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      for (let i = 0; i < 6; i++) gl.enableVertexAttribArray(i);
    }

    function link(vertex, fragment, names) {
      const made = gl.createProgram();
      gl.attachShader(made, compile(gl.VERTEX_SHADER, vertex));
      gl.attachShader(made, compile(gl.FRAGMENT_SHADER, fragment));
      gl.linkProgram(made);
      if (!gl.getProgramParameter(made, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error(gl.getProgramInfoLog(made));
      return [made, Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(made, name)]))];
    }

    const fields = [3, 3, 3, 3, 3, 4, 3, 3];
    const stride = fields.reduce((a, b) => a + b);
    function uploadSwarm() {
      if (!swarmData) return;
      swarmSheet = gl.createVertexArray();
      gl.bindVertexArray(swarmSheet);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, swarmData, gl.STATIC_DRAW);
      let offset = 0;
      fields.forEach((size, slot) => {
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride * 4, offset * 4);
        gl.vertexAttribDivisor(slot, 1);
        offset += size;
      });
    }

    function setSwarm(flights) {
      swarmEnd = Math.max(...flights.map((f) => f.arrive)) + 1.5;
      swarmData = new Float32Array(
        flights.flatMap((f) => {
          const own = f.petal ? smooth((f.v * 0.85 - 0.15) / 0.85) : 1;
          const color = f.color.map((c, i) => mix([0.42, 0.62, 0.27][i], c, own));
          return [
            ...f.target, ...f.right, ...f.up, ...f.normal, ...color,
            f.index, f.depart, f.arrive, f.seed, (atlas.aspects || [])[f.index] || 4, f.along ? 1 : 0, f.copy ? 0 : f.petal ? 0.3 : 0.9,
            ...f.hub, f.wraps ? 1 : 0,
          ];
        }),
      );
      uploadSwarm();
    }

    function drawSwarm(view) {
      if (!swarmData || view.time < 0 || view.time > swarmEnd) return;
      gl.useProgram(swarmProgram);
      gl.bindVertexArray(swarmSheet);
      gl.uniform1f(swarmAt.time, view.time);
      gl.uniform1f(swarmAt.scale, view.scale);
      gl.uniform1f(swarmAt.wide, width / 2 / view.scale);
      gl.uniform1f(swarmAt.middle, (width / 2 - view.origin[0]) / view.scale);
      gl.uniform1f(swarmAt.ground, (view.origin[1] - height) / view.scale);
      gl.uniform1f(swarmAt.tall, height / view.scale);
      gl.uniform1f(swarmAt.haze, view.mist);
      gl.uniform2f(swarmAt.spin, Math.cos(view.spin), Math.sin(view.spin));
      gl.uniform2f(swarmAt.lean, Math.cos(view.lean), Math.sin(view.lean));
      gl.uniform2f(swarmAt.origin, ...view.origin);
      gl.uniform2f(swarmAt.viewport, width, height);
      gl.uniform2f(swarmAt.sheet, atlas.cols, atlas.rows);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (const mist of [0, 1]) {
        if (mist) gl.disable(gl.DEPTH_TEST);
        gl.uniform1i(swarmAt.mist, mist);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, swarmData.length / stride);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    function restore() {
      [program, at] = link(vertexSource, fragmentSource, uniforms);
      [swarmProgram, swarmAt] = link(swarmVertexSource, swarmFragmentSource, swarmUniforms);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 4);
      const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
      if (sharp)
        gl.texParameterf(
          gl.TEXTURE_2D,
          sharp.TEXTURE_MAX_ANISOTROPY_EXT,
          Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
        );
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 1);
      baked.forEach(upload);
      uploadSwarm();
    }

    function setParts(parts) {
      for (const mesh of baked) {
        gl.deleteVertexArray(mesh.vao);
        for (const b of [mesh.surfaceBuffer, mesh.shapeBuffer, mesh.indexBuffer]) gl.deleteBuffer(b);
      }
      baked = parts.map(bake);
      baked.forEach(upload);
    }

    function resize(w, h, dpr) {
      [width, height, ratio] = [w, h, dpr];
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    function project([x, y, z], view) {
      const [c, s] = [Math.cos(view.spin), Math.sin(view.spin)];
      const depth = z * c - x * s;
      return [
        view.origin[0] + view.scale * (x * c + z * s),
        view.origin[1] - view.scale * (y * Math.cos(view.lean) - depth * Math.sin(view.lean)),
      ];
    }

    const reachOut = Math.tan((14 * Math.PI) / 180);
    function push(part, view) {
      const bend = part.kind === "petal" && view.bend(part);
      return bend ? [bend[0] * reachOut, -bend[1] * reachOut] : [0, 0];
    }

    function draw(view, over = false) {
      if (gl.isContextLost()) return;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(over ? gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(at.viewport, width, height);
      gl.uniform2f(at.origin, ...view.origin);
      gl.uniform2f(at.sheet, atlas.cols, atlas.rows);
      gl.uniform1i(at.count, atlas.count);
      gl.uniform1f(at.scale, view.scale);
      gl.uniform2f(at.spin, Math.cos(view.spin), Math.sin(view.spin));
      gl.uniform2f(at.lean, Math.cos(view.lean), Math.sin(view.lean));
      gl.uniform1f(at.glow, view.glow);
      gl.uniform1f(at.reach, 70 * ratio);
      gl.uniform2f(at.pointer, view.pointer[0] * ratio, canvas.height - view.pointer[1] * ratio);
      for (const mesh of baked) {
        const { part, total, count } = mesh;
        const [since, span] = view.built(part);
        if (since <= 0) continue;
        const open = rigid(part) ? 1 : view.open(part);
        const stage = Math.min(count - 1, Math.max(0, open * (count - 1)));
        const first = Math.min(Math.max(0, count - 2), Math.floor(stage));
        const next = Math.min(count - 1, first + 1);
        gl.bindVertexArray(mesh.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.shapeBuffer);
        for (const [slot, k] of [
          [0, first],
          [2, next],
        ]) {
          gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 24, k * total * 24);
          gl.vertexAttribPointer(slot + 1, 3, gl.FLOAT, false, 24, k * total * 24 + 12);
        }
        gl.uniform2f(at.push, ...push(part, view));
        gl.uniform2f(at.words, ...part.words);
        gl.uniform1f(at.blend, stage - first);
        gl.uniform1f(at.since, since);
        gl.uniform1f(at.span, span);
        gl.uniform1f(at.ripe, open);
        gl.uniform1i(at.id, part.id);
        const paper = part.kind === "paper" ? 0.16 : part.kind === "ribbon" ? 0.13 : 0;
        gl.vertexAttrib4f(6, part.along ? 1 : 0, part.kind === "petal" ? 1 : 0, paper, part.rim ?? 1);
        const says = part.says || [];
        gl.vertexAttrib4f(7, says[0] || 0, says[1] || 0, says[2] || 0, says[3] || 0);
        gl.vertexAttrib2f(8, part.cup ?? 1, says.length);
        gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
      }
      drawSwarm(view);
    }

    restore();
    canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
    canvas.addEventListener("webglcontextrestored", restore);
    return { atlas, setParts, setSwarm, resize, draw, project, restore };
  }
  return { create };
})();
