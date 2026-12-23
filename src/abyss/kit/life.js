globalThis.Life = (() => {
  const features = {
    1: "wall",
    2: "idol",
    6: "hive",
    7: "bones",
    8: "vein",
    10: "hunt",
    13: "gut",
    14: "garden",
    15: "gas",
    16: "hand",
    17: "gas",
    18: "hand",
    19: "hunt",
    22: "idol",
    24: "bones",
    27: "wall",
    28: "vein",
    30: "hand",
    33: "gut",
    34: "hive",
    35: "garden",
    36: "gas",
    38: "idol",
    40: "hunt",
    41: "bones",
    42: "vein",
    43: "wall",
    45: "hand",
    47: "garden",
  };
  const stops = {
    1: "Breathing wall",
    2: "Blood fountain",
    6: "Parasite hive",
    7: "Bone pile",
    8: "Heart vein",
    13: "Digestive tunnel",
    14: "Lily spring",
    15: "Gas lantern",
    16: "Grasping hand",
    19: "Hunt",
    40: "Arena",
  };
  const hints = {
    idol: "E  Toggle the fountain   ·   X  Crack the statue to widen its jets",
    wall: "Strike the eye to force the wall back",
    hive: "Strike the eggs or step close to hatch the parasites",
    bones: "Step on the bones or shatter them with X",
    vein: "Strike the heart to release a torrent",
    gut: "Jump past the acid or strike during a contraction",
    garden: "E  ·  Wash at the lily and call the moths",
    gas: "X  ·  Spark the gas, then jump clear",
    hand: "Jump clear of the fingers or cut them with X",
    hunt: "X  ·  Strike during the windup",
  };
  function hint(s) {
    if (s.on === null || s.secret || s.back) return "";
    const r = Descent.rowAt(s.on);
    const b = s.flow?.basins[s.on];
    if (r.feature === "iceHand")
      return "E  Toggle valve   ·   X  Freeze blood and trap the hand";
    if (r.pool) {
      const info =
        r.pool === "blood"
          ? "X  Freeze blood"
          : r.pool === "slime"
            ? "X  Charge slime"
            : r.feature === "hand"
              ? "X  Sever grasping hands"
              : "X  Splash mud";
      return "E  " + (b?.open ? "Close" : "Open") + " valve   ·   " + info;
    }
    if (r.feature === "garden" && s.sites?.[r.n]?.wash > s.tick)
      return "The spring washed you clean";
    if (s.sites?.[r.n]?.spent) return "";
    return hints[r.feature] || "";
  }
  function site(s, r) {
    return (s.sites[r.n] ??= {});
  }
  function spawn(s, r, id, offset = 3, small = false) {
    const e = Cast[id];
    s.foes.push({
      id,
      n: r.n,
      x: r.x + offset,
      y: r.y,
      health: small ? 1 : Math.ceil(e.hp / 24),
      armor: e.ai === "guard" ? 1 : 0,
      small,
      age: 0,
      stun: 0,
      frame: 0,
      dir: -1,
    });
  }
  function burst(s, r, kind, count) {
    for (let j = 0; j < count; j++) {
      s.fragments.push({
        x: r.x,
        y: r.y - 0.45,
        kind,
        vx: Math.sin(j * 19.22) * 7,
        vy: -3 - (j % 8),
        age: 0,
      });
    }
  }
  function attack(s, f, e) {
    if (["shoot", "throw", "web", "summon", "trap", "charm"].includes(e.ai)) {
      s.fragments.push({
        x: f.x,
        y: f.y - 1,
        kind: "bolt",
        vx: f.dir * 8,
        vy: 0,
        age: 0,
      });
    } else if (["blink", "burrow"].includes(e.ai)) f.x = s.x - f.dir * 1.25;
    else if (e.ai === "pull") s.vx = 20 * Math.sign(f.x - s.x);
    else if (e.ai === "slam") burst(s, { x: f.x, y: f.y }, "bone", 7);
  }
  function fight(s, hit, hurt) {
    for (const f of s.foes) {
      const e = Cast[f.id];
      const r = Descent.rowAt(f.n);
      const b = s.flow.basins[f.n];
      const level = b ? Flow.total(b) / r.w : 0;
      f.surfing = level > 0.26 && f.id % 3 === 0;
      f.trapped = level > 0.28 && b.mud > 0 && !f.surfing;
      f.y = r.y - (f.surfing ? Math.min(1.15, level) : 0);
      if (f.surfing)
        f.x += Math.cos(s.tick / 42) * 0.027 - Math.sign(r.x) * level * 0.02;
      if (f.trapped) f.stun = 4;
      if (level > 0.85 && !f.surfing) {
        f.breath = (f.breath ?? 0) + 1;
        if (f.breath > 42) f.health = 0;
      }
      if (f.tracker) {
        const trail = s.tracks.find(
          (p) => p.n === f.n && p.t > (f.lastTrack || 0),
        );
        if (trail) {
          f.x += Math.sign(trail.x - f.x) * 0.06;
          if (Math.abs(f.x - trail.x) < 0.18) f.lastTrack = trail.t;
        }
      }
      if (f.hunter) {
        const prey = s.foes.find(
          (q) => q !== f && q.n === f.n && q.health > 0 && !q.hunter,
        );
        if (prey) {
          f.x += Math.sign(prey.x - f.x) * 0.075;
          if (Math.abs(prey.x - f.x) < 1 && s.tick % 50 === 0) prey.health--;
        }
      }
      if (f.trapped) f.y += 0.35;
      if (f.gold) f.stun = 10;
      const dx = s.x - f.x;
      const inReach = !s.back && Math.abs(f.y - s.y) < 1.8;
      if (b?.charge > s.tick && b.slime > 0) {
        f.stun = 45;
        if (s.tick % 30 === 0) f.health--;
      }
      if (hit && inReach && Math.abs(dx) < 2.4 && (!f.small || f.age > 0)) {
        if (f.armor) f.armor--;
        else f.health--;
        f.stun = 28;
        f.x -= Math.sign(dx) * 0.5;
      }
      if (f.health <= 0) {
        s.corpses.push({
          n: f.n,
          x: f.x,
          meat: 500,
          scout: f.x > 0 ? -10 : 10,
        });
        Campaign.memory(s).kills++;
        if (r.i === 6) s.rage++;
        burst(s, f, "blood", 9);
        continue;
      }
      if (f.stun > 0) {
        f.stun--;
        f.frame = 2;
        continue;
      }
      if (!inReach) {
        f.frame = 0;
        continue;
      }
      f.age++;
      const cycle = f.age % (e.period + e.tell + 30);
      const windup = cycle >= e.period && cycle < e.period + e.tell;
      const attacking = cycle >= e.period + e.tell;
      if (!attacking) f.dir = dx < 0 ? -1 : 1;
      f.frame = attacking ? 3 : windup ? 2 : Math.abs(dx) > 1 ? 1 : 0;
      if (cycle === e.period + e.tell) attack(s, f, e);
      const rush = ["dash", "dive", "hunt", "sting", "swarm"].includes(e.ai);
      if (f.frame === 1) f.x += (f.dir * e.speed) / 120;
      if (attacking && rush) f.x += f.dir * 0.09;
      f.x = Math.min(r.x + r.w / 2, Math.max(r.x - r.w / 2, f.x));
      if (attacking && Math.abs(f.x - s.x) < (e.ai === "slam" ? 3 : 1.55))
        hurt(s);
    }
    s.foes = s.foes.filter((f) => f.health > 0 && Math.abs(s.y - f.y) < 18);
  }
  function step(s, floor, { hit, use, jump, drop }, hurt) {
    s.sites ??= {};
    s.fragments ??= [];
    s.foes ??= [];
    if (s.grab > 0) s.grab--;
    if (jump || drop || hit) s.grab = 0;
    if (s.grab) s.vx *= 0.45;
    const tick = s.tick;
    const center = Math.max(0, Math.floor(s.y / 5));
    for (
      let n = Math.max(0, center - 3);
      n <= Math.min(5999, center + 3);
      n++
    ) {
      const r = Descent.rowAt(n);
      if (!r.feature && !r.pool) continue;
      const a = site(s, r);
      const standing = floor?.n === n && !s.back;
      const near =
        !s.back && Math.abs(s.y - r.y) < 1.65 && Math.abs(s.x - r.x) < 2.3;
      const strike = hit && near;
      const group = Math.floor((n - Descent.starts[r.i]) / 50);
      const enemy = r.i * 6 + (group % 6);
      const b = s.flow.basins[n];
      if (standing && r.pool && hit) {
        if (r.pool === "blood") b.ice = tick + 360;
        if (r.pool === "slime") b.charge = tick + 300;
      }
      if (standing && b?.charge > tick && tick % 90 === 0 && !jump) hurt(s);
      if (r.feature === "hunt" && !a.spawned) {
        a.spawned = true;
        spawn(s, r, enemy);
        if (r.kind === "arena") spawn(s, r, r.i * 6 + ((group + 1) % 6), -5);
      }
      if (a.spent) continue;
      switch (r.feature) {
        case "idol":
          if (strike && a.cracks !== 3) {
            a.cracks = (a.cracks || 0) + 1;
            a.shake = tick + 24;
            burst(s, r, "stone", 12);
          }
          break;
        case "wall":
          if (strike) a.recoil = tick + 180;
          if (near && !(a.recoil > tick) && Math.sin(tick / 34) > 0.65)
            s.vx += 1.4;
          break;
        case "hive":
          if (near) a.disturbed = (a.disturbed || 0) + 1;
          if (strike || a.disturbed > 120) {
            a.spent = true;
            burst(s, r, "slime", 12);
            for (const offset of [-2, 0, 2])
              spawn(s, r, r.i * 6 + ((group + 2) % 6), offset, true);
          }
          break;
        case "bones":
          if (near && standing) a.load = (a.load || 0) + 1;
          if (strike || a.load > 55) {
            a.spent = true;
            burst(s, r, "bone", 18);
            s.broken.push(n);
            if (standing) {
              s.on = null;
              s.v = 5;
            }
          }
          break;
        case "vein":
          if (strike) {
            a.spent = true;
            burst(s, r, "blood", 24);
            Flow.pour(s, r, "blood", r.w * 0.56);
          }
          break;
        case "iceHand":
          if (!b || b.ice > tick) break;
        case "hand":
          if (strike) {
            a.spent = true;
            s.grab = 0;
            burst(s, r, "mud", 12);
          } else if (near && standing && !jump && !drop && tick % 240 === 145) {
            s.grab = 95;
            hurt(s);
          }
          break;
        case "gut":
          if (strike) a.recoil = tick + 150;
          if (a.recoil > tick) break;
          if (tick % 85 === 0) {
            s.fragments.push({
              kind: "acid",
              x: r.x + Math.sin(tick) * 1.6,
              y: r.y - 3.4,
              vx: 0,
              vy: 0,
              age: 0,
              limit: r.y,
            });
          }
          if (standing && Math.abs(s.x - r.x) < 2 && tick % 240 > 196) hurt(s);
          break;
        case "gas":
          if (strike && !a.ignition) a.ignition = tick + 68;
          if (a.ignition <= tick) {
            a.spent = true;
            burst(s, r, "fire", 32);
            for (const next of [n - 2, n + 2]) {
              if (next < 0 || next >= 6000) continue;
              const neighbor = Descent.rowAt(next);
              if (neighbor.feature === "gas")
                site(s, neighbor).ignition ??= tick + 45;
            }
            if (!s.back && Math.hypot(s.x - r.x, s.y - r.y) < 2.45) hurt(s);
            for (const f of s.foes)
              if (Math.hypot(f.x - r.x, f.y - r.y) < 6) f.health = 0;
            for (const basin of Object.values(s.flow.basins))
              if (Math.abs(n - basin.n) <= 1) basin.ice = 0;
          }
          break;
        case "garden":
          if (use && standing) {
            s.stain = null;
            a.wash = tick + 300;
            s.grab = 0;
          }
          break;
      }
    }
    const wet = s.back ? floor : Flow.wet(s, floor);
    if (wet?.pool) s.stain = wet.pool;
    fight(s, hit, hurt);
    for (const p of s.fragments) {
      p.age++;
      if (p.kind !== "bolt") p.vy += 34 / 120;
      p.y += p.vy / 120;
      p.x += p.vx / 120;
      if (p.kind === "acid" && p.y >= p.limit) {
        p.age = 200;
        continue;
      }
      if (
        ["acid", "bolt"].includes(p.kind) &&
        !s.back &&
        Math.abs(p.x - s.x) < 0.48 &&
        Math.abs(p.y - s.y + 1) < 0.92
      ) {
        hurt(s);
        p.age = 200;
        if (p.kind === "acid") s.stain = "slime";
      }
    }
    s.fragments = s.fragments.filter((p) => p.age < 110);
  }
  return { features, stops, step, hint, spawn };
})();
