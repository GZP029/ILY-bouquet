const math = (() => {
  const tau = 2 * Math.PI;
  const clamp = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const smooth = (x) => ((x = clamp(x)), x * x * (3 - 2 * x));
  const mix = (a, b, t) => a + (b - a) * t;
  const random = (i) => {
    const x = Math.sin(i * 78.233 + 5.1) * 43758.5453;
    return x - Math.floor(x);
  };
  const hex = (text) => [1, 3, 5].map((i) => parseInt(text.slice(i, i + 2), 16) / 255);

  const pace = Math.sqrt(60);
  function spring(state, target, dt) {
    const offset = state.x - target;
    const drive = state.v + pace * offset;
    const decay = Math.exp(-pace * dt);
    state.x = target + (offset + drive * dt) * decay;
    state.v = (state.v - pace * drive * dt) * decay;
  }
  return { tau, clamp, smooth, mix, random, hex, spring };
})();
