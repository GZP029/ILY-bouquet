const gardenBrush = (() => {
  const vertexSource = `#version 300 es
  void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;

  const fragmentSource = `#version 300 es
  precision highp float;
  precision highp int;
  uniform sampler2D glyphs, cells;
  uniform vec2 canvas, grid, sheet;
  out vec4 result;
  void main() {
    vec2 at = vec2(gl_FragCoord.x, canvas.y - gl_FragCoord.y) / canvas * grid;
    vec4 cell = texelFetch(cells, ivec2(min(at, grid - 1.0)), 0);
    int mark = int(cell.a * 255.0 + 0.5) - 1;
    if (mark < 0) {
      result = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }
    vec2 corner = vec2(mark % int(sheet.x), mark / int(sheet.x));
    vec2 turn = grid / canvas / sheet * 0.7;
    float ink = textureGrad(glyphs, (corner + clamp(fract(at), 0.02, 0.98)) / sheet, vec2(turn.x, 0.0), vec2(0.0, turn.y)).g;
    result = vec4(cell.rgb * min(1.0, ink * 1.5), 1.0);
  }`;

  const names = "glyphs cells canvas grid sheet".split(" ");
  const units = { glyphs: 6, cells: 8 };

  function create(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) return null;
    let program, at, rows, vao;
    let place = null;
    let cells = null;
    let shown = -1;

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
      gl.activeTexture(gl.TEXTURE0 + units.glyphs);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet.canvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0);
      vao = gl.createVertexArray();
      cells = null;
      if (place) plant(place);
    }

    function plant(next) {
      place = next;
      if (gl.isContextLost()) return;
      gl.activeTexture(gl.TEXTURE0 + units.cells);
      if (cells) gl.deleteTexture(cells);
      cells = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, cells);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, place.cols, place.rows);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.activeTexture(gl.TEXTURE0);
      shown = -1;
    }

    function resize(w, h, ratio) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }

    function draw(land) {
      if (gl.isContextLost() || !place) return;
      if (shown !== land.painted) {
        shown = land.painted;
        gl.activeTexture(gl.TEXTURE0 + units.cells);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, place.cols, place.rows, gl.RGBA, gl.UNSIGNED_BYTE, place.data);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);
      gl.useProgram(program);
      gl.uniform1i(at.glyphs, units.glyphs);
      gl.uniform1i(at.cells, units.cells);
      gl.uniform2f(at.canvas, canvas.width, canvas.height);
      gl.uniform2f(at.grid, place.cols, place.rows);
      gl.uniform2f(at.sheet, insectBrush.grid, rows);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.bindVertexArray(null);
    }

    restore();
    canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
    canvas.addEventListener("webglcontextrestored", restore);
    return { plant, resize, draw };
  }
  return { create };
})();
