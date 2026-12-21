const meadow = (() => {
  const { tau, clamp, smooth, mix } = math;
  const { sin, cos, hypot, min, max } = Math;
  const near = 3.2;
  const settles = 15.5;

  function carry(guest, view, width) {
    const flat = (x, y) => [view.origin[0] + view.scale * x, view.scale * y - view.origin[1], near];
    const [m, l] = [cos(view.lean), sin(view.lean)];
    guest.at = flat(guest.at[0], guest.at[1]);
    for (const mark of guest.marks) mark.at = flat(mark.at[0], mark.at[1] * m - mark.at[2] * l);
    guest.width = width * view.scale;
    guest.trail.cell *= view.scale;
    return guest;
  }

  function create(guests, { still = false, random = Math.random } = {}) {
    let place = null;
    let size = null;
    for (const guest of guests) {
      guest.flight = null;
      guest.seat = null;
      guest.since = 0;
      guest.clock ??= 0;
    }

    const hosts = () => place.flowers.filter((f) => f.t > 0.28 && f.top[0] > 30 && f.top[0] < size.w - 30);
    function spot({ seat }) {
      const all = hosts();
      const f = all[seat % all.length];
      return [f.top[0] + f.shift * place.cw, -(f.top[1] - 0.2 * f.head), near];
    }
    function choose(guest) {
      const taken = guests.map((g) => g.seat);
      const free = hosts().map((_, i) => i).filter((i) => !taken.includes(i));
      return free[Math.floor(random() * free.length)] ?? 0;
    }

    function takeOff(guest, time) {
      const from = [...guest.at];
      const { w, h } = size;
      const flight = { from, to: null, time: 0, seed: 40 * random(), rise: h * mix(0.08, 0.24, random()) };
      if (time < settles) {
        flight.to = [w * mix(0.12, 0.88, random()), -h * mix(0.24, 0.5, random()), near];
        flight.span = max(1.8, hypot(flight.to[0] - from[0], flight.to[1] - from[1]) / (0.24 * h));
        guest.seat = null;
      } else {
        guest.seat = choose(guest);
        const [x, y] = spot(guest);
        flight.span = min(6, max(2.4, 1 + hypot(x - from[0], y - from[1]) / (0.22 * h)));
      }
      guest.flight = flight;
      guest.mode = "flying";
    }

    function path(guest, time) {
      const { flight } = guest;
      const u = clamp(time / flight.span);
      const t = mix(u, smooth(u), 0.7);
      const to = flight.to ?? spot(guest);
      const free = smooth(u * 4) * smooth((1 - u) * 4);
      const s = time + flight.seed;
      const flutter = (guest.kind === "bee" ? 4 : 15) * place.unit * free;
      const quick = guest.kind === "bee" ? 2.6 : 1;
      return [
        mix(flight.from[0], to[0], t) + flutter * sin(s * 3.1 * quick),
        mix(flight.from[1], to[1], t) + flight.rise * sin(Math.PI * t) + flutter * sin(s * 4.7 * quick + 1),
        near,
      ];
    }

    function leave(guest, from, to) {
      const far = hypot(to[0] - from[0], to[1] - from[1]);
      const { glyphs, colors } = guest.trail;
      const gap = 14 * place.unit;
      const stray = guest.kind === "bee" ? 1 : 7;
      let at = gap - guest.since;
      for (; at <= far; at += gap) {
        const mark = guest.marks[guest.next % guest.marks.length];
        mark.age = 0;
        mark.at = [0, 1, 2].map((i) => mix(from[i], to[i], at / far) + (i < 2 ? stray * (random() - 0.5) : 0));
        mark.glyph = glyphs[guest.next % glyphs.length];
        mark.color = colors[guest.next % colors.length];
        mark.tilt = guest.kind === "bee" ? Math.atan2(to[1] - from[1], to[0] - from[0]) : 0;
        guest.next++;
      }
      guest.since = far - (at - gap);
    }

    function settle(guest, rate, dt) {
      const turned = 0.9 * sin(guest.seat * 5 + (still ? 0 : guest.rested * 0.4));
      creatures.aim(guest.pose, [sin(turned), 0.7, 0.3], [0.5 * sin(turned), 0.65, 0.75], rate, dt);
    }

    function fly(guest, time, dt) {
      const { flight } = guest;
      const before = guest.at;
      flight.time += dt;
      guest.at = path(guest, flight.time);
      leave(guest, before, guest.at);
      const [x, y] = [guest.at[0] - before[0], guest.at[1] - before[1]];
      const far = hypot(x, y);
      if (far > 20 * dt) creatures.aim(guest.pose, [x / far, (0.8 * y) / far, 0.25], [(-0.35 * x) / far, 0.75, 0.7], 5, dt);
      if (flight.time < flight.span) return;
      if (flight.to) return takeOff(guest, time);
      guest.mode = "resting";
      guest.rested = 0;
      guest.stay = mix(7, 16, random());
    }

    function sit(guest, time, dt) {
      if (guest.seat === null || guest.rested > guest.stay) return takeOff(guest, time);
      guest.rested += dt;
      guest.at = spot(guest);
      settle(guest, 4, dt);
    }

    function update(time, dt, land, page) {
      [place, size] = [land, page];
      for (const guest of guests) {
        for (const mark of guest.marks) mark.age += dt;
        const ease = still ? 1 : 1 - Math.exp(-0.5 * dt);
        const goal = (guest.kind === "bee" ? 3.4 : 3.1) * place.unit;
        guest.width = mix(guest.width ?? goal, goal, ease);
        guest.trail.cell = mix(guest.trail.cell, 8 * place.unit, ease);
        if (still) {
          guest.seat ??= choose(guest);
          guest.at = spot(guest);
          guest.mode = "resting";
          settle(guest, 1e6, 1);
        } else {
          guest.clock += dt;
          if (guest.mode === "away") guest.at = [size.w + 80, -size.h * 0.3, near];
          if (guest.flight && guest.mode === "flying") fly(guest, time, dt);
          else sit(guest, time, dt);
        }
        insects.beat(guest, still);
      }
    }

    return { guests, update, cell: (guest) => guest.width };
  }
  return { create, carry };
})();
