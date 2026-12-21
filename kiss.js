const kiss = (() => {
  const { tau, clamp, smooth, mix, hex } = math;
  const { sin, cos, hypot, PI } = Math;
  const number = (mark) => ascii.number[mark];

  const comes = 15.5;
  const pops = 1.3;
  const lands = [1.9, 3.8];

  const text = [
    "##  ## ##              ",
    "## ##       ####  #### ",
    "####   ## ##    ##     ",
    "## ##  ##  ####  ####  ",
    "##  ## ##     ##    ## ",
    "##  ## ## #####  ####  ",
    "",
    "    ### ##   ####  ",
    "    ## # ## ##  ## ",
    "    ## # ## ###### ",
    "    ## # ## ##     ",
    "    ## # ##  ##### ",
  ];
  const tall = 1.6667;

  function outline(count) {
    const at = (t) => [sin(t) ** 3, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 16 + 0.1];
    const fine = Array.from({ length: 721 }, (_, i) => at((i / 720) * tau));
    const far = [0];
    for (let i = 1; i < fine.length; i++)
      far.push(far[i - 1] + hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
    return Array.from({ length: count }, (_, k) => fine[far.findIndex((d) => d >= (k / count) * far[720])]);
  }

  function create({ random = Math.random, still = false, kissed = () => {} } = {}) {
    const [rose, gold, pale] = [hex("#ff5f9e"), hex("#ffc94d"), hex("#fff1e0")];
    const rows = text.length;
    const cols = Math.max(...text.map((row) => row.trimEnd().length));
    const letter = (part, mark, x, y, color) => ({
      part,
      home: [x, y],
      way: [random() - 0.5, random() - 0.35],
      seed: random(),
      own: color,
      glyph: number(mark),
      at: [0, 0, 3],
      width: 0,
      tilt: 0,
      strength: 0,
      color: [...color],
      hides: 0.9,
    });
    const letters = [
      ...outline(54).map(([x, y], i) => letter("heart", "*o+~"[i % 4], x, y, i % 2 ? hex("#ff2f6d") : rose)),
      ...outline(40).map(([x, y], i) => letter("heart", ".:'"[i % 3], x * 1.13, y * 1.13, hex("#a83a6a"))),
      ...text.flatMap((row, r) =>
        [...row].flatMap((mark, c) => {
          if (mark === " ") return [];
          const color = rose.map((v, i) => mix(v, gold[i], smooth(r / (rows - 1))));
          return [letter("words", mark, c - (cols - 1) / 2, -(r - (rows - 1) / 2), color)];
        }),
      ),
    ];

    const crumbs = [..."*.~+:',"].map(number);
    const reds = [hex("#ff2b45"), hex("#ff8a7a"), hex("#ffd0c4")];
    const guest = {
      kind: "butterfly",
      model: creatures.butterfly("ruby"),
      mode: "away",
      at: [0, 0, 3],
      pose: { ahead: [-1, 0, 0], back: [0, 0.7, 0.7] },
      flap: 0.3,
      clock: 0,
      faces: -1,
      trail: { life: 2.4, cell: 8, glyphs: crumbs, colors: reds },
      marks: Array.from({ length: insects.trailLimit }, () => ({ age: Infinity, at: [0, 0, 3], glyph: 0, color: null, tilt: 0 })),
      next: 0,
      since: 0,
      flight: null,
      rested: 0,
      stay: 0,
    };

    const box = { x: 0, y: 0, w: 0, h: 0 };
    let page = { w: 1, h: 1 };
    let clock = 0;
    let pressed = null;
    let warm = { x: 0, v: 0 };
    let near = false;
    const button = { letters, guests: [guest], box, ready: false, update, press, hover: (on) => (near = on), cell };

    function place() {
      const { w, h } = page;
      const wide = w > h * 1.15;
      const size = wide ? Math.min(w * 0.17, h * 0.33) : Math.min(w * 0.36, h * 0.155);
      return { size, x: wide ? w - size * 0.62 : w / 2, y: wide ? h * 0.47 : h - size * 0.6 };
    }

    function cell() {
      return Math.max(2.8, place().size * 0.0145);
    }

    function press() {
      if (!button.ready || pressed !== null) return;
      pressed = clock;
      button.ready = false;
      kissed();
    }

    const seat = () => [box.x + box.w * 0.08, -(box.y + box.h * 0.03), 3.1];

    function loop() {
      const from = [...guest.at];
      const { size } = place();
      const up = size * 0.5;
      guest.flight = {
        from,
        one: [from[0] - size * 0.45, from[1] + up, 3.1],
        two: [from[0] + size * 0.4, from[1] + up, 3.1],
        time: 0,
        span: 2.6,
      };
      guest.mode = "flying";
    }

    function arrive() {
      const start = [page.w + 90, -page.h * 0.88, 3.1];
      const { size } = place();
      guest.at = [...start];
      guest.flight = {
        from: start,
        one: [page.w - size * 0.2, -page.h * 0.72, 3.1],
        two: [box.x - size * 0.35, -(box.y - size * 0.45), 3.1],
        time: 0,
        span: lands[1],
      };
      guest.mode = "flying";
    }

    function path(flight, time) {
      const u = clamp(time / flight.span);
      const t = mix(u, smooth(u), 0.6);
      const r = 1 - t;
      const end = seat();
      const free = smooth(u * 5) * smooth((1 - u) * 4);
      const p = [0, 1, 2].map(
        (i) => flight.from[i] * r ** 3 + 3 * flight.one[i] * r * r * t + 3 * flight.two[i] * r * t * t + end[i] * t ** 3,
      );
      p[0] += free * 14 * sin(time * 4.1);
      p[1] += free * 13 * sin(time * 5.7 + 1);
      return p;
    }

    function leave(from, to) {
      const far = hypot(to[0] - from[0], to[1] - from[1]);
      const gap = 15;
      let at = gap - guest.since;
      for (; at <= far; at += gap) {
        const mark = guest.marks[guest.next % guest.marks.length];
        mark.age = 0;
        mark.at = [0, 1, 2].map((i) => mix(from[i], to[i], at / far) + (i < 2 ? 9 * (random() - 0.5) : 0));
        mark.glyph = crumbs[guest.next % crumbs.length];
        mark.color = reds[guest.next % reds.length];
        guest.next++;
      }
      guest.since = far - (at - gap);
    }

    function flutter(dt) {
      for (const mark of guest.marks) mark.age += dt;
      guest.rested += dt;
      guest.clock += dt;
      if (guest.mode === "flying") {
        const { flight } = guest;
        const start = flight.time;
        flight.time += dt;
        const before = guest.at;
        for (let i = 1; i <= 4; i++) {
          const at = path(flight, mix(start, flight.time, i / 4));
          leave(guest.at, at);
          guest.at = at;
        }
        const [x, y] = [guest.at[0] - before[0], guest.at[1] - before[1]];
        const far = hypot(x, y);
        if (far > 20 * dt) creatures.aim(guest.pose, [x / far, (0.8 * y) / far, 0.25], [(-0.35 * x) / far, 0.75, 0.7], 5, dt);
        insects.beat(guest);
        if (flight.time < flight.span) return;
        guest.mode = "resting";
        guest.rested = 0;
        guest.stay = 9 + 8 * random();
      } else if (guest.mode === "resting") {
        sit(dt);
        if (!still && guest.rested > guest.stay) loop();
      }
    }

    function sit(dt) {
      guest.at = seat();
      const turned = still ? 0.3 : 0.75 * sin(guest.rested * 0.55);
      const ahead = [sin(turned) * 0.8 - 0.25, 0.9, 0.35];
      creatures.aim(guest.pose, ahead, [sin(turned) * 0.7, 0.3, 0.85], still ? 1e6 : 4, still ? 1 : dt);
      insects.beat(guest, still);
    }

    function update(since, dt, size) {
      if (since === null || since < -1e-6) return;
      page = size;
      const age = still ? 100 : since - comes;
      clock = still ? 0 : since;
      if (age < 0) return;
      const spot = place();
      const time = still ? 0 : age;
      math.spring(warm, near && pressed === null ? 1 : 0, dt);
      const beat = still ? 0 : Math.max(0, sin(time * 2.6)) ** 6 + 0.5 * Math.max(0, sin(time * 2.6 - 0.9)) ** 8;
      const half = (spot.size / 2 / 1.13) * (1 + 0.025 * beat + 0.06 * warm.x);
      const middle = [spot.x + 4 * sin(time * 0.7), spot.y + 9 * sin(time * 1.25)];
      const rock = 0.035 * sin(time * 0.9);
      const [c, s] = [cos(rock), sin(rock)];
      box.w = 2 * half * 1.13;
      box.h = 1.9 * half * 1.13;
      box.x = middle[0] - box.w / 2;
      box.y = middle[1] - box.h * 0.52;
      const gone = pressed === null ? 0 : still ? 1 : clamp((since - pressed) / 1.6);
      const width = (half * 1.22) / cols;
      for (const l of letters) {
        const words = l.part === "words";
        const own = clamp((age - (words ? 0.45 : 0) - 0.5 * l.seed) / (pops - 0.95));
        const grown = own === 1 ? 1 : smooth(own) * (1 + 0.5 * sin(PI * own));
        const [x, y] = words ? [l.home[0] * width, l.home[1] * width * tall + half * 0.13] : [l.home[0] * half, l.home[1] * half];
        const fly = gone * (2 - gone) * spot.size * 1.6;
        l.at[0] = middle[0] + x * c - y * s + l.way[0] * fly;
        l.at[1] = -middle[1] + x * s + y * c + l.way[1] * fly;
        l.at[2] = 3;
        l.tilt = rock + gone * 5 * l.way[0];
        const shine = words
          ? smooth(1 - Math.abs(((time * 0.42) % 2.2) - 0.6 - (x + y * 0.4) / half) / 0.3)
          : 0.6 * Math.max(0, sin(time * 2.2 + l.seed * 40)) ** 4;
        const glow = still ? 0 : Math.min(1, shine + 0.35 * warm.x);
        for (let i = 0; i < 3; i++) l.color[i] = mix(l.own[i], pale[i], 0.8 * glow);
        l.width = (words ? width * 1.12 : half * 0.105) * grown;
        l.strength = Math.min(1, own * 1.5) * (1 - smooth(gone * 1.1));
      }
      button.ready = pressed === null && age > pops;
      if (guest.mode === "away" && pressed === null && age > lands[0]) {
        if (still) {
          guest.mode = "resting";
          sit(0);
        } else arrive();
      } else if (!still && pressed === null) flutter(dt);
    }

    return button;
  }
  return { create };
})();
