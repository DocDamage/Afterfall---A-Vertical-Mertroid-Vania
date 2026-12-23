// Route metadata is derived from absolute depth so stream boundaries never reset encounters.
if (typeof module !== "undefined" && module.exports) {
  require("./campaign.js");
  require("./abyss.js");
  require("./matter.js");
  require("./omens.js");
}
globalThis.Journey = (() => {
  const materials = [
    "Cartilage",
    "Nerves",
    "Teeth",
    "Tendons",
    "Boils",
    "Marrow",
    "Eyelid",
    "Wax",
    "Tar",
    "Clotted blood",
  ];
  const planes = [
    "Foundry rail",
    "Shaft",
    "Lantern villages",
    "Sunken temples",
  ];
  const links = ["Bridge", "Chain", "Lift", "Mirror", "Leviathan"];
  const titles = [
    "Bells under the tide",
    "Waltz of the hurricane",
    "The city in the gut",
    "The aureate avalanche",
    "Broadside on the Styx",
    "The falling cathedral",
    "The forest remembers",
    "A perfect homecoming",
    "Footsteps on glass",
  ];
  const instructions = [
    "X  Ring the drowned bells to lower the tide",
    "E  Turn the dancers into a silk bridge",
    "X  Cut the acid duct above the houses",
    "E  Lock the sluice before gold covers the floor",
    "X  Fire a broadside before the prow hits",
    "X  Break the waking idol before the roof falls",
    "X  Cut the roots before they strike",
    "E  Greet the villagers and expose their masks",
    "Walk softly or jump when the ice cracks",
  ];
  const actions = [
    "Space  Launch from the cartilage",
    "X  Send a shock along the nerves",
    "Jump clear as the teeth close",
    "Hold E to climb  ·  X cuts the braid",
    "X  Burst the boil, then leave the cloud",
    "X  Open the marrow sac",
    "E  Enter the passage when the eye opens",
    "X  Light the wick to reveal the body",
    "X  Ignite the tar  ·  Space to escape",
    "X  Break the clot into flowing blood",
  ];
  const scales = [1.14, 1, 0.77, 0.57];
  function epic(n) {
    return Campaign.at(n).scene;
  }
  function decorate(n, slot) {
    const k = [0, 4, 11, 21, 25, 31, 39, 46].indexOf(slot);
    const matter =
      k < 0 || n === 6000 ? null : (Math.floor(n / 50) * 8 + k) % 10;
    const scene = epic(n),
      anchor = scene.offset === 0;
    return {
      matter,
      anchor,
      vision: anchor ? scene.id : -1,
      landmark: n > 0 && n % 200 === 0,
      biome: Math.floor(n / 60),
      event: n % 30 === 8,
    };
  }
  function lane(s) {
    return s.plane ?? (s.back ? 1 : 0);
  }
  function scale(s) {
    if (!s.crossing) return scales[lane(s) + 1];
    const { from, to, age } = s.crossing;
    return (
      scales[from + 1] +
      ((scales[to + 1] - scales[from + 1]) *
        (1 - Math.cos((age * Math.PI) / 84))) /
        2
    );
  }
  function support(s, r, t, plane = lane(s)) {
    if (r.kind === "trial" || r.kind === "nadir") return r;
    if (!plane) {
      const base = Descent.pose(r, t);
      if (r.vision >= 0) return Abyss.pose(s, r, t);
      if (
        Campaign.at(r.n).media !== undefined ||
        Campaign.at(r.n).terrain !== undefined
      )
        return Matter.pose(s, r, t);
      if (
        Campaign.at(r.n).story !== undefined ||
        Campaign.at(r.n).puzzles !== undefined
      )
        return { ...r, w: 24, x: 0, kind: "shelf" };
      const a = s.sites?.[r.n];
      if (a?.powered)
        return { ...base, y: r.y + 1.5 * Math.sin(t / 90), kind: "lift" };
      if (a?.stoneUntil > t)
        return { ...base, w: Math.max(base.w, 18), kind: "shelf" };
      if (r.anchor && r.i === 1)
        return {
          ...base,
          w: a?.silk ? 28 : 11,
          kind: a?.silk ? "bridge" : "relic",
        };
      if (r.anchor && r.i === 8) return { ...base, w: 26, x: 0 };
      if (r.anchor && r.i === 3 && a?.gold > 0.7)
        return { ...base, w: Math.max(8, r.w - 10 * a.gold) };
      if (r.anchor && r.i === 0)
        return { ...base, y: r.y + 0.9 * Math.sin(t / 120) };
      if (r.matter === 3) return { ...base, x: r.x + 1.8 * Math.sin(t / 115) };
      if (r.matter === 0 && a?.squash > t)
        return {
          ...base,
          y: r.y + 0.45 * Math.sin(((a.squash - t) * Math.PI) / 40),
        };
      if ((r.n - Descent.starts[r.i]) % 50 === 23)
        return { ...base, x: Math.sin(t / 120) * 4, w: 9, kind: "shuttle" };
      if (r.n % 60 === 41 && !r.pool && !r.feature && r.n !== s.gate)
        return {
          ...base,
          x: 4 * Math.sin(t / 100),
          w: 9 + 5 * Math.sin(t / 100),
          y: r.y + 0.6 * Math.cos(t / 100),
        };
      return base;
    }
    const x =
      plane === -1
        ? Math.sin(t / 100 + r.n) * 4
        : plane === 1
          ? Math.sin(r.n * 0.6) * 6
          : Math.cos(r.n) * 4;
    return {
      ...r,
      kind: plane === -1 ? "lift" : plane === 1 ? "bridge" : "relic",
      x,
      w: r.n % 4 === 0 ? 21 : 10,
      y: r.y + (plane === -1 ? 0.6 * Math.sin(t / 100) : 0),
      pool: null,
      feature: null,
      matter: null,
    };
  }
  function cross(s, input) {
    if (
      !s.crossing &&
      s.on !== null &&
      s.on !== s.gate &&
      (input.near || input.far)
    ) {
      const from = lane(s),
        to = Math.max(-1, Math.min(2, from + (input.far ? 1 : -1)));
      if (from !== to && !(to === 0 && s.broken.includes(s.on)))
        s.crossing = {
          from,
          to,
          n: s.on,
          x: s.x,
          y: s.y,
          age: 0,
          link:
            Campaign.at(s.on).paths === undefined
              ? s.on % 5
              : (Campaign.at(s.on).paths + Descent.circle(s.on)) % 5,
        };
    }
    const a = s.crossing;
    if (!a) return false;
    a.age++;
    const dest = support(s, Descent.rowAt(a.n), s.tick, a.to);
    const u = (1 - Math.cos((a.age * Math.PI) / 84)) / 2;
    s.x = a.x + (dest.x - a.x) * u;
    s.y =
      a.y +
      (dest.y - a.y) * u -
      [0.6, 2, 1.2, 0, 1.7][a.link] * Math.sin(Math.PI * u);
    s.v = 0;
    s.vx = 0;
    if (a.age === 84) {
      s.plane = a.to || null;
      s.back = !!a.to;
      s.crossing = null;
    }
    return true;
  }
  function passage(s, r, input, hurt) {
    const l = lane(s),
      id = l + "/" + r.n;
    const a = (s.routes[id] ??= { hp: l === 2 ? 5 : 2 });
    if (l === -1) {
      if (input.hit && Math.abs(s.x - r.x) < 3) a.broken = true;
      if (!a.broken && s.tick % 180 > 143 && Math.abs(s.x - r.x) < 1.7) hurt(s);
      if (input.use) a.cage = !a.cage;
      if (a.cage && input.jump) {
        s.vx = 20 * s.face;
        s.v = -20;
        s.on = null;
      }
    } else if (l === 1 && r.n % 3 === 0) {
      if (input.use) a.hosted = true;
      if (a.hosted) {
        s.stain = null;
        s.grab = 0;
      }
    } else if (l === 2 && r.n % 3 === 0) {
      if (input.use) {
        a.temple = true;
        s.stain = null;
        s.armor = 3;
      }
    } else if (a.hp > 0) {
      a.x ??= r.x + 2;
      a.x += Math.sign(s.x - a.x) * 0.023;
      if (input.hit && Math.abs(a.x - s.x) < 2.6) a.hp--;
      if (a.hp && Math.abs(a.x - s.x) < 1.3 && s.tick % 135 === 110) hurt(s);
    }
  }
  function newState(s) {
    s.routes ??= {};
    s.rage ??= 0;
    s.reflections ??= [];
    s.corpses ??= [];
    s.tracks ??= [];
    s.soundEvents ??= [];
  }
  function cue(s, key, gain = 1) {
    s.soundEvents.push({ tick: s.tick, key, gain });
    if (s.soundEvents.length > 10) s.soundEvents.shift();
  }
  function harm(s, hurt) {
    if (s.flash) return;
    if (s.armor > 0) {
      s.armor--;
      s.flash = 65;
      return;
    }
    hurt(s);
  }
  function substance(s, r, a, k, hurt) {
    const t = s.tick;
    switch (r.matter) {
      case 0:
        if (!a.squash) a.squash = t + 40;
        if (k.jump || (t === a.squash && r.n > 0)) {
          s.v = -22;
          s.on = null;
          a.squash = 0;
        }
        break;
      case 1:
        if (k.hit) {
          for (let j = r.n; j <= Math.min(r.n + 5, 5999); j++)
            (s.sites[j] ??= {}).shock = t + 90 - (j - r.n) * 9;
          for (const f of s.foes)
            if (f.n >= r.n && f.n <= r.n + 5) {
              f.stun = 100;
              f.health -= 2;
            }
        }
        break;
      case 2:
        if (t % 225 > 184 && !k.jump) harm(s, hurt);
        break;
      case 3:
        if (k.hit) {
          a.cut = true;
          s.broken.push(r.n);
          s.on = null;
          s.v = 3;
        } else if (k.hold && !a.cut) {
          s.climb = r.n;
          s.on = null;
          s.v = -10;
        }
        break;
      case 4:
        if (k.hit && !a.burst) a.burst = t;
        if (a.burst && t - a.burst > 38 && t - a.burst < 235) harm(s, hurt);
        break;
      case 5:
        if (k.hit && !a.open) {
          a.open = true;
          for (const x of [-2, 2]) Life.spawn(s, r, r.i * 6 + 2, x, true);
        }
        break;
      case 6:
        if (k.use && Math.sin(t / 65) > 0.1) {
          a.open = true;
          s.chute = Math.min(s.gate, r.n + 4);
          s.on = null;
          s.v = 19;
        }
        break;
      case 7:
        if (k.hit) a.wick ??= t;
        if (t - a.wick > 145 && !a.open) {
          a.open = true;
          s.armor = 2;
        }
        break;
      case 8:
        if (k.hit) a.burn ??= t;
        if (!k.jump) s.grab = 28;
        if (t - a.burn > 35 && t - a.burn < 550) harm(s, hurt);
        break;
      case 9:
        if (k.hit && !a.clot) {
          a.clot = true;
          Flow.pour(s, r, "blood", r.w * 0.48);
        }
        break;
    }
  }
  function cinematic(s, r, a, k, hurt) {
    const t = s.tick;
    a.start ??= t;
    const elapsed = t - a.start;
    const phase = elapsed % 360;
    if (r.i === 0) {
      if (elapsed % 260 === 0) cue(s, "bell", 0.45);
      if (k.hit) {
        a.bells = (a.bells || 0) + 1;
        cue(s, "bell");
        a.drain = t + 230;
      }
      a.tide = Math.max(
        0,
        Math.min(1, (a.tide || 0) + (a.drain > t ? -0.02 : 0.004)),
      );
      if (a.tide > 0.86) harm(s, hurt);
    } else if (r.i === 1) {
      if (k.use) a.silk = true;
      if (!a.silk) s.vx += 1.55 * Math.sin(t / 23);
    } else if (r.i === 2) {
      if (k.hit) a.cut = true;
      if (!a.cut && phase % 96 === 80) {
        s.armor = 0;
        s.stain = "slime";
        harm(s, hurt);
      }
    } else if (r.i === 3) {
      if (k.use) a.lock = t + 250;
      a.gold = Math.max(
        0,
        Math.min(1, (a.gold || 0) + (a.lock > t ? -0.015 : 0.006)),
      );
      if (a.gold > 0.65) {
        s.grab = 24;
        for (const f of s.foes)
          if (f.n === r.n) {
            f.gold = true;
            f.stun = 120;
          }
      }
      if (a.gold > 0.92) harm(s, hurt);
    } else if (r.i === 4) {
      if (k.hit && phase < 268) a.volley = t;
      if (phase === 270) {
        if (t - a.volley <= 270) {
          a.wreck = t;
          for (const f of s.foes) if (f.n === r.n) f.health = 0;
        } else {
          harm(s, hurt);
          s.vx = 22;
          a.crash = t;
          s.broken.push(r.n);
          s.on = null;
        }
      }
    } else if (r.i === 5) {
      if (k.hit) a.rubble = (a.rubble || 0) + 1;
      if (phase === 165 && !(a.rubble >= 3)) Life.spawn(s, r, 34, 4);
      if (phase === 248 && !(a.rubble >= 3)) {
        harm(s, hurt);
        s.broken.push(r.n);
        s.on = null;
      }
    } else if (r.i === 6) {
      if (k.hit) a.pruned = t + 95;
      if (!(a.pruned > t) && elapsed % Math.max(42, 165 - s.rage * 12) === 35) {
        cue(s, "scream", 0.38);
        harm(s, hurt);
      }
    } else if (r.i === 7) {
      if (k.use || elapsed > 240) a.reveal ??= t;
      if (t - a.reveal >= 85 && !a.unmasked) {
        a.unmasked = true;
        Life.spawn(s, r, 46, -3);
        Life.spawn(s, r, 47, 3);
      }
    } else {
      a.follower ??= s.x - 6;
      a.follower += (s.x - a.follower) * 0.023;
      if (Math.abs(s.vx) > 3) a.fracture = (a.fracture || 0) + 1;
      if (a.fracture > 68) {
        harm(s, hurt);
        a.fracture = 0;
        s.on = null;
        s.broken.push(r.n);
      }
    }
  }
  function ecology(s, floor, k, hurt) {
    const t = s.tick;
    if (floor?.pool === "mud" && Math.abs(s.vx) > 0.4 && t % 12 === 0)
      s.tracks.push({ n: floor.n, x: s.x, t });
    s.tracks = s.tracks.filter(
      (p) => t - p.t < 1100 && Math.abs(p.n * 5 - s.y) < 22,
    );
    s.corpses = s.corpses.filter((body) => Math.abs(body.n * 5 - s.y) < 45);
    for (const body of s.corpses) {
      if (Math.abs(body.n * 5 - s.y) > 16 || body.meat <= 0) continue;
      const flee =
        Math.abs(s.x - body.scout) < 2.2 && Math.abs(s.y - body.n * 5) < 2;
      body.scout += flee
        ? (Math.sign(body.scout - s.x) || 1) * 0.055
        : Math.sign(body.x - body.scout) * 0.025;
      body.scout = Math.max(-12, Math.min(12, body.scout));
      if (!flee && Math.abs(body.x - body.scout) < 0.3) body.meat--;
    }
    if (!floor || floor.kind === "trial" || s.back) return;
    const b = s.flow.basins[floor.n];
    const a = (s.sites[floor.n] ??= {});
    if (b?.blood > 0.6 && !a.scent && !b.ice) {
      a.scent = true;
      Life.spawn(s, floor, floor.i * 6 + 1, 4);
      s.foes.at(-1).hunter = true;
    }
    if (s.tracks.some((p) => p.n === floor.n) && !a.tracking) {
      a.tracking = true;
      Life.spawn(s, floor, floor.i * 6 + 3, -4);
      s.foes.at(-1).tracker = true;
    }
    const slot = (floor.n - Descent.starts[floor.i]) % 50;
    if (slot === 2 && k.flood) {
      a.divert = !a.divert;
    }
    if (slot === 9 || slot === 16 || slot === 3) {
      if (k.flood) {
        a.flood = !a.flood;
        if (a.flood) {
          for (let i = 0; i < 2; i++)
            if (
              !s.foes.some((f) => f.n === floor.n && f.id === floor.i * 6 + i)
            )
              Life.spawn(s, floor, floor.i * 6 + i, i ? 3 : -3);
        }
      }
      if (a.flood && b) {
        Flow.pour(s, floor, floor.pool, 0.43);
        if (Flow.total(b) / floor.w > 1.42) {
          a.breach = t;
          a.flood = false;
          a.openRoute = true;
        }
      }
      if (a.openRoute && k.use) {
        s.chute = floor.n + 3;
        s.on = null;
        s.v = 15;
      }
    }
    if (slot === 13) {
      if (k.use && !a.acid) {
        a.acid = true;
        Life.spawn(s, floor, floor.i * 6 + 3, 2);
        s.foes.at(-1).armor = 2;
      }
      if (a.acid) {
        a.corrosion = (a.corrosion || 0) + 1;
        s.armor = 0;
        for (const f of s.foes) if (f.n === floor.n) f.armor = 0;
        if (a.corrosion === 120) {
          a.hidden = true;
          s.broken.push(floor.n);
          s.on = null;
          s.v = 4;
          s.chute = floor.n + 3;
          s.found.push(floor.n);
        }
      }
    }
    if (slot === 37 && b && k.use) {
      const volume = Math.min(1.8, Flow.total(b));
      const fraction = volume / Flow.total(b);
      if (volume > 0) {
        for (const kind of ["mud", "blood", "slime"]) b[kind] *= 1 - fraction;
        s.flow.drained += volume;
        a.stoneUntil = t + 420;
        a.steam = t + 175;
      }
    }
    if (slot === 23) {
      if (k.hit) a.cut = true;
      if (!a.cut && Math.abs(s.x - floor.x) < 1) {
        s.vx *= 0.4;
        s.stain = "slime";
      }
    }
    if (floor.matter === 8 && a.burn && t - a.burn > 55) {
      (s.sites[floor.n + 1] ??= {}).burn ??= t;
    }
    if (a.burn && floor.matter !== 8 && t - a.burn < 350) harm(s, hurt);
  }
  function tick(s, r, k, hurt) {
    newState(s);
    const n = Math.max(0, Math.min(6000, Math.floor(s.y / 5)));
    const t = s.tick;
    s.reflections.push({ x: s.x, y: s.y, face: s.face, v: s.vx });
    if (s.reflections.length > 95) s.reflections.shift();
    if (s.back) {
      if (r && s.plane) passage(s, r, k, hurt);
      return;
    }
    const end = Descent.starts[Descent.circle(n) + 1];
    if (t >= (s.beatAt || 0)) {
      s.lastBeat = t;
      s.beatAt =
        t +
        Math.max(36, 102 - Math.floor(66 * Math.max(0, 1 - (end - n) / 100)));
      cue(s, "heartbeat", 0.2);
    }
    if (
      n % 100 < 80 &&
      (s.lastCry === undefined ||
        Math.abs(n - s.lastCry) >= 18 ||
        t - s.cryAt >= 660)
    ) {
      s.lastCry = n;
      s.cryAt = t;
      cue(s, "scream", 0.06 + (0.65 * (n % 100)) / 80);
    }
    if (s.climb !== undefined) {
      if (k.hold && s.y > s.climb * 5 - 5.2) s.v = -10;
      else {
        s.v = 0;
        delete s.climb;
      }
    }
    ecology(s, r, k, hurt);
    if (!r || r.kind === "trial" || r.kind === "nadir") return;
    const a = (s.sites[r.n] ??= {});
    if (r.matter !== null && !Matter.active(r.n)) substance(s, r, a, k, hurt);
    if (r.anchor && r.vision < 0) cinematic(s, r, a, k, hurt);
    if (r.feature === "wall" && (!a.knock || t - a.knock >= 240)) {
      a.knock = t;
      cue(s, "knock");
    }
    if (r.feature === "idol" && s.face !== (a.facing ?? s.face))
      a.shift = s.face * -1.5;
    if (r.feature === "idol") a.facing = s.face;
    if (r.event) {
      if (k.hit) a.repulse = t + 190;
      if (!(a.repulse > t) && t % 240 === 184) harm(s, hurt);
    }
  }
  return {
    materials,
    actions,
    planes,
    titles,
    instructions,
    links,
    epic,
    decorate,
    lane,
    scale,
    support,
    cross,
    tick,
  };
})();
