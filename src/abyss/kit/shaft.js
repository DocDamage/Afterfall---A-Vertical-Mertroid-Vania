// Fixed 120 Hz, metres positive down. No DOM dependencies.
globalThis.Descent = (() => {
  const worlds = [
    [
      "limbo",
      "The choir beneath the water",
      "Strike both suspended bells with X",
      "#99f6e1",
    ],
    [
      "lust",
      "The bridal cyclone",
      "Hold E to swing. Release beyond the gold mark",
      "#ffaccb",
    ],
    [
      "gluttony",
      "The swallowing house",
      "Strike the tongue with X while the teeth part",
      "#c0ff91",
    ],
    [
      "greed",
      "The weight of a sun",
      "Stand on the gold pan until the counterweight rises",
      "#ffcc63",
    ],
    [
      "wrath",
      "The keel of the drowned",
      "Jump over the red wave as it crosses you",
      "#ff8260",
    ],
    [
      "heresy",
      "The burning testament",
      "Strike the three seals from left to right",
      "#e2acff",
    ],
    [
      "violence",
      "The orchard of blades",
      "Strike the root just before its spear erupts",
      "#ff7070",
    ],
    [
      "fraud",
      "The second witness",
      "Press E at the mirror. Strike the unbroken reflection",
      "#95c8ff",
    ],
    [
      "treachery",
      "The lake that remembers",
      "Run across the ice and jump before it breaks",
      "#abfaff",
    ],
  ];
  const starts = [0, 600, 1200, 1800, 2450, 3100, 3800, 4500, 5250, 6000];
  const circle = (row) =>
    Math.min(
      8,
      starts.findLastIndex((n) => row >= n),
    );
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function rowAt(n) {
    const i = circle(n),
      local = n - starts[i],
      end = starts[i + 1] - n;
    const hash = Math.imul(n + 57, 2654435761) >>> 0;
    const region = Passages.region(i, local, end + local);
    const trial = n < 6000 && (local === 5 || end === 2 || local % 100 === 55);
    const kind =
      n === 6000
        ? "nadir"
        : trial
          ? "trial"
          : local % 50 === 12
            ? "chapel"
            : local % 50 === 20
              ? "mirror"
              : local % 50 === 26
                ? "return"
                : local % 50 === 32
                  ? "fracture"
                  : local % 50 === 40
                    ? "arena"
                    : region.pattern[(local + Math.floor(local / 9) + i) % 6];
    const wide = ["trial", "arena", "nadir"].includes(kind);
    const poolSlot = [3, 9, 16, 29, 37, 44, 48].indexOf(local % 50);
    const dominant = [
      "mud",
      "blood",
      "slime",
      "slime",
      "mud",
      "blood",
      "blood",
      "slime",
      "mud",
    ][i];
    const pool =
      poolSlot < 0 || trial
        ? null
        : poolSlot < 3
          ? ["blood", "slime", "mud"][poolSlot]
          : dominant;
    const slot = local % 50;
    const special = Campaign.at(n);
    const feature =
      (special.scene.offset === 0 && special.scene.id >= 0) ||
      special.story !== undefined ||
      trial ||
      n === 6000
        ? null
        : i === 8 && slot === 3
          ? "iceHand"
          : (Life.features[slot] ?? null);
    const bank = trial ? null : Flow.bank(slot);
    const fixed = feature || bank;
    return {
      n,
      i,
      ...Journey.decorate(n, slot),
      kind: pool ? "pool" : fixed && kind !== "arena" ? "shelf" : kind,
      feature,
      pool,
      region,
      y: 5 * n,
      x: wide ? 0 : bank ? bank.x : Math.round(7 * Math.sin(n * 0.79 + i)),
      w: wide
        ? 28
        : bank
          ? bank.w
          : feature || pool
            ? 11 + (hash % 3)
            : 6 + (hash % 5),
      grand: end === 2,
    };
  }
  function pose(r, t, back = false) {
    if (
      back &&
      r.kind !== "trial" &&
      r.kind !== "nadir" &&
      r.kind !== "mirror"
    ) {
      if (r.kind === "return") return { ...r, x: 0, w: 28 };
      if (r.n % 2 === 0)
        return { ...r, x: -r.x * 0.7, w: 9, kind: "echo", pool: null };
    }
    const a = t / 120 + r.n;
    let { x, y } = r;
    if (r.kind === "lift") y += 1.2 * Math.sin(a * 1.7);
    if (r.kind === "shuttle") x += 2.8 * Math.sin(a);
    if (r.kind === "pendulum") {
      x += 3 * Math.sin(a);
      y += Math.cos(2 * a) * 0.6;
    }
    return { ...r, x, y };
  }
  function create(n = 0) {
    const r = Journey.support({}, rowAt(n), 0, 0);
    let gate = n;
    while (gate < 6000 && rowAt(gate).kind !== "trial") gate++;
    return {
      tick: 0,
      x: r.x,
      y: r.y,
      v: 0,
      vx: 0,
      on: n,
      gate,
      back: false,
      secret: false,
      found: [],
      cleared: [],
      hits: 0,
      flash: 0,
      attack: 0,
      face: 1,
      prev: {},
      progress: 0,
      age: 0,
      ride: 0,
      broken: [],
      splashes: [],
      routes: {},
      corpses: [],
      tracks: [],
      reflections: [],
      soundEvents: [],
      rage: 0,
      done: false,
    };
  }
  const phase = (s) => (s.age * (1 + rowAt(s.gate).region.zone * 0.1)) % 360;
  const wave = (s) => -14 + (28 * phase(s)) / 360;
  function targets(i, n) {
    const zone = rowAt(n).region.zone;
    const x = 5 + (zone % 4);
    return [
      [-x, x],
      [5 + zone * 0.5],
      [0],
      [zone % 2 ? 5 : -5],
      [],
      [-x, 0, x],
      [0],
      [zone % 2 ? -x : x],
      [-7, 6],
    ][i];
  }
  function trial(s, k, hit, use, jump) {
    const i = circle(s.gate),
      p = phase(s);
    const near = (x) => Math.abs(s.x - x) < 2;
    let win = false;
    switch (i) {
      case 0:
        targets(i, s.gate).forEach((x, j) => {
          if (hit && near(x)) s.progress |= 1 << j;
        });
        win = s.progress === 3;
        break;
      case 1:
        if (k.use) {
          s.ride++;
          s.x = 9 * Math.sin(s.ride / 75);
          s.y = s.gate * 5 - 3 * (1 - Math.cos(s.ride / 75));
          s.v = 0;
          s.on = null;
        } else if (s.ride) {
          win = s.x > targets(i, s.gate)[0];
          s.ride = 0;
        }
        break;
      case 2:
        win = hit && near(0) && p < 160;
        break;
      case 3:
        s.progress =
          near(targets(i, s.gate)[0]) && s.on === s.gate
            ? Math.min(120, s.progress + 1)
            : Math.max(0, s.progress - 2);
        win = s.progress === 120;
        break;
      case 4:
        if (Math.abs(wave(s) - s.x) < 0.65) {
          win = s.y < s.gate * 5 - 1;
          if (!win) hurt(s);
        }
        break;
      case 5:
        if (hit)
          s.progress = near(targets(i, s.gate)[s.progress])
            ? s.progress + 1
            : 0;
        win = s.progress === 3;
        break;
      case 6:
        win = hit && near(0) && p >= 220 && p < 305;
        if (p >= 305 && near(0)) hurt(s);
        break;
      case 7:
        if (use && near(0)) s.back = !s.back;
        win = s.back && hit && near(targets(i, s.gate)[0]);
        break;
      case 8:
        if (s.x < -6 && s.on === s.gate)
          s.progress = 180 - rowAt(s.gate).region.zone * 7;
        else if (s.progress) s.progress--;
        win = s.progress > 0 && jump && s.x > 4 && s.vx > 8;
    }
    if (win) {
      s.cleared.push(s.gate);
      s.back = false;
      s.flash = 42;
      s.progress = 0;
      s.age = 0;
      do {
        s.gate++;
      } while (s.gate < 6000 && rowAt(s.gate).kind !== "trial");
    }
  }
  function hurt(s) {
    if (s.flash) return;
    s.hits++;
    s.flash = 80;
    s.v = -8;
    s.on = null;
  }
  function splash(s, r, action) {
    const power = Fluid.impact(s, r, action);
    s.splashes.push({
      tick: s.tick,
      n: r.n,
      x: s.x,
      action,
      power,
      kind: r.pool,
    });
  }
  function step(s, k = {}) {
    if (s.done) return;
    const drop = k.down && !s.prev.down;
    const hit = k.hit && !s.prev.hit,
      use = k.use && !s.prev.use,
      jump = k.jump && !s.prev.jump;
    const input = {
      hit,
      use,
      jump,
      drop,
      hold: k.use,
      near: k.near && !s.prev.near,
      far: k.far && !s.prev.far,
      flood: k.flood && !s.prev.flood,
    };
    s.prev = { ...k };
    s.tick++;
    while (s.splashes?.length && s.tick - s.splashes[0].tick >= 90)
      s.splashes.shift();
    s.splashes ??= [];
    if (s.flash) s.flash--;
    if (s.attack) s.attack--;
    if (hit) s.attack = 26;
    if (s.secret) {
      if (use) {
        s.secret = false;
        s.walk = 0;
        return;
      }
      const dir = Number(!!k.right) - Number(!!k.left);
      if (dir) s.face = dir;
      s.walk = clamp((s.walk || 0) + dir * 0.08, -10, 10);
      if (hit && Math.abs(s.walk - 8) < 2 && !s.found.includes(s.on)) {
        s.found.push(s.on);
        s.flash = 42;
      }
      return;
    }
    Omens.step(s, input, hurt);
    if (Journey.cross(s, input)) return;
    const floor =
      s.on === null ? null : Journey.support(s, rowAt(s.on), s.tick);
    Flow.step(s, floor, use);
    Life.step(s, floor, { hit, use, jump, drop }, hurt);
    Journey.tick(s, floor, input, hurt);
    if (floor && !s.back && s.on !== null) {
      Campaign.mark(s, floor, input);
      if (floor.vision >= 0) Abyss.step(s, floor, input, hurt);
      if (Matter.active(floor.n)) Matter.step(s, floor, input, hurt);
    }
    if (floor) {
      const now = floor,
        before = Journey.support(s, rowAt(floor.n), s.tick - 1);
      s.x += now.x - before.x;
      s.y = now.y;
      if (use && floor.kind === "chapel") {
        s.secret = true;
        return;
      }
      if (use && floor.kind === "mirror") {
        s.back = !s.back;
        s.plane = s.back ? 1 : null;
      }
      if (hit && floor.kind === "fracture") {
        s.broken.push(floor.n);
        s.on = null;
        s.v = 28;
        s.chute = Math.min(floor.n + 7, s.gate);
      }
      if (
        floor.kind === "fang" &&
        s.tick % 300 > 250 &&
        Math.abs(s.x - now.x) < 1
      )
        hurt(s);
    }
    const dir = Number(!!k.right) - Number(!!k.left);
    if (dir) s.face = dir;
    const ice = circle(Math.floor(s.y / 5)) === 8;
    const wet = s.back ? floor : Flow.wet(s, floor);
    const pool = wet?.pool;
    Fluid.step(s, wet);
    const sink = clamp(Fluid.depth(s, wet, s.x), 0, 0.5);
    const speed =
      s.grab > 0
        ? 1.4
        : pool === "mud"
          ? 5 - 5 * sink
          : pool === "slime"
            ? 8
            : 12;
    if (pool === "blood") {
      const slope =
        Fluid.depth(s, wet, s.x + 0.35) - Fluid.depth(s, wet, s.x - 0.35);
      s.vx += slope * 0.24;
    }
    const grip = Flow.frozen(s, floor)
      ? 0.012
      : pool === "blood"
        ? 0.022
        : pool
          ? 0.22
          : ice
            ? 0.035
            : 0.19;
    s.vx += (dir * speed - s.vx) * grip;
    if (
      pool &&
      (jump || hit || drop || (Math.abs(s.vx) > 1 && s.tick % 21 === 0))
    )
      splash(s, wet, jump ? "jump" : hit ? "strike" : "step");
    if (floor && !s.back) Matter.drag(s, floor);
    s.x = clamp(
      s.x + s.vx / 120 + (floor?.kind === "wind" ? 0.04 : 0),
      -13,
      13,
    );
    if (jump && s.on !== null) {
      s.v = pool === "slime" ? -10 : pool === "mud" ? -14 + sink * 8 : -14;
      s.on = null;
    }
    const barrier = rowAt(s.gate);
    if (barrier.kind === "trial" && (s.ride || s.y >= barrier.y - 3.5)) {
      s.age++;
      trial(s, k, hit, use, jump);
      if (s.ride) return;
    }
    if (s.on !== null) {
      const r = Journey.support(s, rowAt(s.on), s.tick);
      if (s.on === 6000) {
        s.done = true;
        return;
      }
      if (Math.abs(s.x - r.x) > r.w / 2 || (drop && s.on < s.gate)) s.on = null;
      else return;
    }
    const old = s.y;
    s.v = Math.min(29, s.v + 34 / 120);
    s.y += s.v / 120;
    if (s.chute && s.y >= s.chute * 5) s.chute = 0;
    for (
      let n = Math.max(0, Math.floor(old / 5) - 1);
      n <= Math.min(6000, Math.ceil(s.y / 5) + 1);
      n++
    ) {
      const r = Journey.support(s, rowAt(n), s.tick);
      if (
        n !== s.gate &&
        (drop ||
          n < s.chute ||
          (!s.back && s.broken.includes(n)) ||
          Math.abs(s.x - r.x) > r.w / 2)
      )
        continue;

      if (
        s.v >= 0 &&
        old <= Journey.support(s, rowAt(n), s.tick - 1).y &&
        s.y >= r.y
      ) {
        s.on = n;
        const landing = s.back ? r : Flow.wet(s, r);
        if (landing.pool) splash(s, landing, "land");
        s.y = r.y;
        s.v = 0;
        if (n === 6000) s.done = true;
        if (r.kind === "return" || r.kind === "trial") {
          s.back = false;
          s.plane = null;
        }
        break;
      }
    }
  }
  return {
    worlds,
    starts,
    circle,
    rowAt,
    pose,
    create,
    step,
    phase,
    wave,
    targets,
  };
})();
