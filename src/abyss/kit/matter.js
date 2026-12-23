globalThis.Matter = (() => {
  const names = [
    "Pus",
    "Bile",
    "Living fat",
    "Bone marrow",
    "Saliva",
    "Intestinal gas",
    "Blood scab",
    "Liquid gold",
    "Rotting flesh",
    "Black ichor",
    "Teeth gravel",
    "Hair",
    "Membrane",
    "Living ice",
  ];
  const verbs = [
    "X rupture",
    "V neutralize acid",
    "Space rebound • X melt",
    "X hatch",
    "Jump to stretch",
    "X ignite",
    "X crack",
    "V cool",
    "Jump before decay",
    "Move to evade",
    "X scatter",
    "X sever",
    "Jump to stretch • X burst",
    "Move to prevent freezing",
  ];
  const tones = [
    "#eeee82",
    "#a9ed27",
    "#ffbfa7",
    "#cb4454",
    "#cce9ef",
    "#cfad4f",
    "#a41427",
    "#ffbd19",
    "#955741",
    "#643382",
    "#fff0cf",
    "#bd8e77",
    "#ef6296",
    "#78eaff",
  ];
  const motifs = [
    "Drowned",
    "Sighing",
    "Ravenous",
    "Gilded",
    "Warring",
    "Cindered",
    "Neural",
    "Mirrored",
    "Frozen",
  ];
  const types = [13, 4, 1, 7, 6, 5, 3, 9, 10, 12];
  const forms = [
    "raft",
    "web",
    "duct",
    "crust",
    "levee",
    "bladder",
    "cavity",
    "seep",
    "scree",
    "veil",
  ];
  function profile(n) {
    const d = Campaign.at(n),
      i = Descent.circle(n);
    if (d.media !== undefined)
      return { m: d.media, i: -1, title: names[d.media] };
    if (d.terrain !== undefined) {
      const m = types[d.terrain];
      return { m, i, title: motifs[i] + " " + forms[d.terrain] };
    }
  }
  const active = (n) => !!profile(n) || Campaign.at(n).puzzles !== undefined;
  function hint(s, r) {
    const p = profile(r.n);
    return p ? p.title + "  ·  " + verbs[p.m] : "";
  }
  function pose(s, r, t) {
    const a = s.sites?.[r.n] || {},
      p = profile(r.n),
      m = p.m;
    let w = 16,
      y = r.y,
      x = 0;
    if (m === 2 || m === 12) y += a.sag || 0;
    if (m === 5) y -= a.lift || 0;
    if (m === 7) y += (a.load || 0) * 1.1;
    if (m === 6) w = a.timer > t ? 24 : 9;
    if (m === 13) w = 24 - (a.crack || 0) * 3;
    if (m === 1 || m === 8) w = Math.max(4, 18 - (a.wear || 0) * 12);
    switch (p.i) {
      case 0:
        y += 1.15 * Math.sin(t / 95);
        break;
      case 1:
        x = 4 * Math.sin(t / 115);
        break;
      case 2:
        w *= 1 - 0.26 * Math.sin(t / 72);
        break;
      case 3:
        y += Math.min(1, (a.weight || 0) * 0.009);
        break;
      case 4:
        x = 2 * Math.sin(t / 35);
        break;
      case 5:
        y -= Math.max(0, Math.sin(t / 70));
        break;
      case 6:
        y += Math.sin(t * 0.17) * 0.07 * (s.rage || 0);
        break;
      case 7:
        x = -(s.x || 0) * 0.28;
        break;
      case 8:
        w += 2 * Math.cos(t / 120);
        break;
    }
    return { ...r, x, w, y, kind: "shelf" };
  }
  function burst(s, r, m, count) {
    const parts = (s.chunks ??= []);
    for (let j = 0; j < count; j++) {
      const a = (s.tick + j * 137.5) * 0.01745;
      parts.push({
        m,
        x: s.x,
        y: r.y - 0.4,
        vx: Math.cos(a) * (4 + (j % 6)),
        v: -4 - 9 * Math.abs(Math.sin(a)),
        age: 0,
        bounces: 0,
      });
    }
    if (parts.length > 180) parts.splice(0, parts.length - 180);
  }
  function move(s) {
    if (s.chunks?.length)
      s.chunks = s.chunks.filter((p) => {
        const old = p.y;
        p.age++;
        p.v += p.m === 5 ? -0.09 : 0.25;
        if (p.m === 9) {
          p.vx += (s.x - p.x) * 0.009;
          p.v += (s.y - p.y) * 0.022 - 0.25;
        }
        p.y += p.v / 120;
        p.x += p.vx / 120;
        if (Math.abs(p.x) > 14) p.vx *= -0.7;
        const n = Math.ceil(old / 5);
        if (n >= 0 && n < 6000 && p.y >= n * 5 && p.v > 0) {
          const r = Journey.support(s, Descent.rowAt(n), s.tick, 0);
          if (Math.abs(r.x - p.x) < r.w * 0.5 && !s.broken.includes(n)) {
            p.y = n * 5 - 0.01;
            p.v *=
              -[0.12, 0.19, 0.38, 0.1, 0.25, 0, 0.08, 0.16, 0.2, 0.35, 0.69][
                p.m
              ] || -0.21;
            p.vx *= p.m === 10 ? 0.94 : 0.6;
            p.bounces++;
            if (p.m === 10) p.vx += Math.sign(p.x - r.x) * 0.4;
            const b = s.flow?.basins[n];
            if (b && p.m === 1) {
              p.y -= 0.35;
              p.v = -1.8;
              b.clog = Math.min(0.88, (b.clog || 0) + 0.045);
            }
            if (p.m === 1 && p.bounces === 3 && n !== s.gate && p.age % 5 === 0)
              Life.spawn(s, r, r.i * 6 + 2, 2, true);
          }
        }
        return p.age < 350 && Math.abs(p.y - s.y) < 24 && p.bounces < 18;
      });
    if (s.strand) {
      const q = s.strand,
        dy = q.y - s.y;
      if (dy > 2.5 || s.v >= 0 || s.tick - q.t > 95) {
        s.vx += Math.max(-4, Math.min(4, (s.x - q.x) * 1.2));
        delete s.strand;
      } else {
        s.v += dy * 0.18;
        s.vx += (q.x - s.x) * 0.06;
      }
    }
  }
  function drag(s, r) {
    const p = profile(r.n);
    if (!p) return;
    const a = s.sites[r.n] || {};
    s.vx *= [
      0.65,
      0.96,
      0.86,
      0.42,
      0.87,
      1,
      0.92,
      a.cold ? 1 : 0.55,
      0.75,
      0.95,
      1.065,
      a.cut ? 1 : 0.58,
      0.94,
      1.07,
    ][p.m];
    if (p.i === 8) s.vx *= 1.08;
  }
  function step(s, r, k, hurt) {
    const a = (s.sites[r.n] ??= {}),
      p = profile(r.n);
    if (!p) return;
    const { m, i } = p,
      t = s.tick;
    a.weight = (a.weight || 0) + 1;
    const open = () => {
      if (!s.broken.includes(r.n)) s.broken.push(r.n);
      s.on = null;
      s.v = 3;
    };
    const launch = (v) => {
      s.on = null;
      s.v = -v;
    };
    const emit = (count) => burst(s, r, m, count);
    const hatch = () => Life.spawn(s, r, r.i * 6 + 2, 2, true);
    if (i === 4 && k.hit) s.vx += 18 * s.face;
    if (i === 5 && t % 240 > 206) hurt(s);
    if (i === 6 && k.hit) {
      s.rage++;
      a.shock = t + 100;
    }
    if (i === 0 && k.flood) Flow.pour(s, r, "blood", 4);
    if (i === 1 && k.jump) s.vx += 8 * Math.cos(t / 115);
    if (i === 2 && k.hit && !a.fed) {
      a.fed = true;
      hatch();
    }
    if (i === 3 && a.weight === 120) s.armor = 2;
    if (i === 7 && k.use) s.x = -s.x;
    if (i === 8 && k.use) a.cold = true;
    switch (m) {
      case 0:
        a.pressure = (a.pressure || 0) + 0.005;
        if (!a.pop && (a.pressure >= 1 || k.hit)) {
          a.pop = t;
          emit(26);
          hatch();
          s.grab = 45;
        }
        break;
      case 1:
        if (k.flood) a.safe = true;
        if (!a.safe) {
          s.armor = 0;
          a.wear = (a.wear || 0) + 0.005;
          if (t % 11 === 0) emit(2);
          if (a.wear > 1) open();
        }
        break;
      case 2:
      case 12:
        a.speed = ((a.speed || 0) + (0.68 - (a.sag || 0)) * 0.027) * 0.91;
        a.sag = (a.sag || 0) + a.speed;
        if (k.jump) launch(16 + 8 * a.sag);
        if (k.hit) {
          emit(14);
          if (m === 12 || ++a.weight > 6) open();
        }
        break;
      case 3:
        if (k.hit && !a.hatched) {
          a.hatched = true;
          emit(15);
          hatch();
          hatch();
        }
        break;
      case 4:
        if (k.jump) s.strand = { x: s.x, y: s.y, t };
        break;
      case 5:
        a.lift = Math.min(2.9, (a.lift || 0) + 0.015);
        if (k.hit) {
          emit(24);
          a.lift = 0;
          launch(25);
          for (const f of s.foes) if (Math.abs(f.n - r.n) < 2) f.health = 0;
        }
        break;
      case 6:
        a.timer ??= t + 440;
        if (k.hit || k.jump) a.fractures = (a.fractures || 0) + 1;
        if (a.fractures >= 3 || t >= a.timer) {
          Flow.pour(s, r, "blood", 6);
          emit(24);
          open();
        }
        break;
      case 7:
        if (k.flood) a.cold = true;
        if (!a.cold) {
          a.load = Math.min(1, (a.load || 0) + 0.009);
          if (t % 10 === 0) emit(1);
          if (a.load === 1) s.grab = 35;
        }
        for (const f of s.foes)
          if (f.n === r.n) {
            f.gold = true;
            f.stun = 80;
          }
        if (!a.sentinel) {
          hatch();
          a.sentinel = true;
        }
        break;
      case 8:
        a.wear = (a.wear || 0) + 0.006;
        if (a.wear > 1) {
          emit(12);
          hatch();
          open();
        }
        break;
      case 9:
        a.ink = (a.ink ?? -7) + (s.x - (a.ink ?? -7)) * 0.018;
        if (t % 10 === 0) burst(s, { y: s.y + 2 }, 9, 2);
        if (Math.abs(a.ink - s.x) < 0.6) hurt(s);
        break;
      case 10:
        if (a.weight === 1 || k.hit) emit(36);
        s.vx += Math.sin(t / 70) * 0.8;
        break;
      case 11:
        if (k.hit) a.cut = true;
        if (!a.cut) {
          s.vx += Math.sin(t / 44);
          if (!k.jump) s.grab = 12;
        }
        break;
      case 13:
        a.crack = Math.max(
          0,
          Math.min(5, (a.crack || 0) + (k.hit ? 2 : -0.013)),
        );
        if (Math.abs(s.vx) < 0.5 && a.weight > 110 && !k.jump && !k.hit)
          s.grab = 18;
        break;
    }
  }
  return { names, tones, profile, active, hint, pose, step, drag, move, burst };
})();
