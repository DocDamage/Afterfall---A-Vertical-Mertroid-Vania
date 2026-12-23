globalThis.Abyss = (() => {
  const tau = Math.PI * 2;
  function phase(s, n, t = s.tick) {
    return (t - (s.sites?.[n]?.arrival ?? 0) + 360) % 360;
  }
  function pose(s, r, t) {
    const a = s.sites?.[r.n] || {},
      p = phase(s, r.n, t),
      v = Math.sin((p * tau) / 360),
      u = p / 360;
    let w = 22,
      x = 0,
      y = r.y;
    switch (r.vision) {
      case 0:
        w = 16 - 10 * v;
        break;
      case 1:
        x = 6 * v;
        w = 12;
        break;
      case 2:
        x = 5 * v;
        y -= v * v;
        w = 9;
        break;
      case 3:
        w = 8 + 5 * (a.pages || 0);
        break;
      case 4:
        y += p < 240 ? 1.7 * Math.sin((p * tau) / 240) : 0;
        break;
      case 5:
        w = 22 - 12 * u;
        break;
      case 6:
        y += Math.sign(v) * v * v;
        break;
      case 7:
        x = 4 * Math.cos(3 * tau * u);
        w = 12;
        break;
      case 8:
        w = 24 - 16 * u;
        break;
      case 9:
        x = 2 * v;
        w = 9 + 6 * (a.roots || 0 > 0 ? 1 : 0);
        break;
      case 10:
        w = 6 + 18 * Math.abs(v);
        break;
      case 11:
        x = 3 * Math.sin(2 * u * tau);
        break;
      case 12:
        w = 25 - 20 * u;
        x = (w - 25) / 2;
        break;
      case 13:
        y += Math.max(0, v);
        break;
      case 14:
        w = 12 + 8 * Math.cos(2 * tau * u);
        break;
      case 15:
        x = -5 * v;
        w = 10;
        break;
      case 16:
        y -= 1.5 * u;
        break;
      case 17:
        x = 6 * v;
        w = 10;
        break;
      case 18:
        y += Math.max(0, -v);
        break;
      case 19:
        w = Math.max(4, 25 - 5 * (a.coins || 0));
        break;
      case 20:
        x = 4 * Math.sin(2 * u * tau);
        break;
      case 21:
        y += 1.6 * v;
        w = 13;
        break;
      case 22:
        w = 20 - 14 * u;
        break;
      case 23:
        y += 0.5 * Math.sin(6 * tau * u);
        break;
      case 24:
        y += u * 1.45;
        break;
      case 25:
        x = -3 * v;
        w = 16;
        break;
      case 26:
        w = 14 + 10 * Math.abs(v);
        break;
      case 27:
        x = 5 * v;
        break;
      case 28:
        x = 6 * v;
        y += 2 * Math.cos(tau * u);
        w = 9;
        break;
      case 29:
        y += Math.min(1, (a.noise || 0) / 80);
        break;
      case 30:
        w = 8 + 17 * u;
        break;
      case 31:
        y -= (a.note || 0) * 0.7;
        break;
      case 32:
        y += v * 1.35;
        break;
      case 33:
        w = 22 - 10 * u;
        break;
      case 34:
        y += 1.6 * Math.cos(3 * u * tau);
        break;
      case 35:
        w = 9 + Math.min(14, s.chronicle?.fragments.length || 0);
        break;
      case 36:
        y += Math.sin(p * 0.16) * Math.min(0.9, (s.rage || 0) * 0.1);
        break;
      case 37:
        y -= Math.min(3, (a.pull || 0) * 0.04);
        x = 2 * v;
        break;
      case 38:
        y -= v * 1.8;
        w = 14;
        break;
      case 39:
        w = 25 - 16 * u;
        x = (25 - w) / 2;
        break;
      case 40:
        x = 3 * Math.cos(u * tau);
        break;
      case 41:
        w = 8 + 15 * u;
        break;
      case 42:
        w = 24 - 16 * u;
        break;
      case 43:
        x = 2 * Math.sin(3 * u * tau);
        break;
      case 44:
        x = 0;
        w = 26;
        break;
      case 45:
        y += 0.4 * Math.sin(4 * u * tau);
        break;
      case 46:
        y += 1.5 * v;
        x = -4 * v;
        break;
      case 47:
        w = 9 + 4 * (a.strings || 0);
        break;
      case 48:
        x = -4 * v;
        break;
      case 49:
        y += u;
        break;
      case 50:
        x = 4 * v;
        w = 12;
        break;
      case 51:
        y -= 2.6 * Math.max(v, 0);
        break;
      case 52:
        w = 23 - 16 * u;
        break;
      case 53:
        y -= 1.8 * u;
        break;
    }
    if (a.resolved) {
      w = 26;
      x = 0;
      y = r.y;
    }
    return { ...r, x, y, w, kind: a.resolved ? "bridge" : "shelf" };
  }
  function step(s, r, k, hurt) {
    const a = (s.sites[r.n] ??= {}),
      id = r.vision,
      book = Campaign.memory(s);
    if (a.resolved || book.solved.includes(id)) {
      a.resolved = true;
      if (id === 52 && a.warm && s.tick - a.when > 230) {
        s.grab = 20;
        if ((s.tick - a.when) % 180 === 0) hurt(s);
      }
      return;
    }
    a.arrival ??= s.tick;
    const p = phase(s, r.n),
      age = s.tick - a.arrival,
      { hit: X, use: E, flood: V, jump: J } = k,
      x = s.x;
    const spawn = (offset = 4) =>
      Life.spawn(s, r, 6 * r.i + (id % 6), offset, true);
    const flood = (kind, q) => Flow.pour(s, r, kind, q);
    const leap = (v = -19) => {
      s.v = v;
      s.on = null;
    };
    const win = (msg) => {
      a.resolved = true;
      a.result = msg;
      a.when = s.tick;
      book.solved.push(id);
      s.soundEvents.push({ key: "bell", gain: 0.23, tick: s.tick });
      s.flash = 42;
    };
    const breakFloor = () => {
      if (!s.broken.includes(r.n)) s.broken.push(r.n);
      s.on = null;
      s.v = 6;
    };
    const danger = (time) => {
      if (p === time && !a.resolved) hurt(s);
    };
    switch (id) {
      case 0:
        if (E && p >= 180) {
          win("Through the open mouth");
          s.chute = Math.min(r.n + 4, s.gate);
          s.on = null;
        } else danger(90);
        break;
      case 1:
        if (x > 7) win("The procession admits you");
        else if (s.vx < -5) s.vx *= 0.35;
        break;
      case 2:
        a.still = Math.abs(s.vx) < 0.3 ? (a.still || 0) + 1 : 0;
        if (a.still >= 150) win("The sleepers turn over");
        else if (X) spawn();
        break;
      case 3:
        if (E) {
          a.pages = (a.pages || 0) + 1;
          if (a.pages >= 3) win("Three lives form a bridge");
        }
        break;
      case 4:
        if (J && p >= 240) {
          win("The church exhales");
          leap(-24);
        } else danger(330);
        break;
      case 5:
        if (X && p >= 260) win("The sun goes blind");
        else danger(320);
        break;
      case 6:
        if (X && ((p < 180 && x < 0) || (p >= 180 && x > 0)))
          a.pulses = (a.pulses || 0) | (x < 0 ? 1 : 2);
        if (a.pulses === 3) win("Both hearts skip a beat");
        break;
      case 7:
        if (J && p % 120 >= 78) {
          win("The dancers bow");
          leap();
        } else if (p % 120 === 115) hurt(s);
        break;
      case 8:
        if (X && p > 120) win("The veil falls");
        else if (p > 230) s.grab = 24;
        danger(320);
        break;
      case 9:
        if (X) a.roots = (a.roots || 0) | (x < 0 ? 1 : 2);
        if (a.roots === 3) win("The roses release you");
        else s.vx -= Math.sign(x) * 0.65;
        break;
      case 10:
        if (E && Math.abs(Math.sin((tau * p) / 360)) > 0.75)
          win("Their arms meet");
        else danger(180);
        break;
      case 11:
        if (V) {
          win("The perfume clears");
          s.stain = null;
        } else {
          s.vx += Math.sin(age * 0.03);
          danger(280);
        }
        break;
      case 12:
        if (x < -8) win("You leave the table hungry");
        else if (age === 330) breakFloor();
        break;
      case 13:
        if (p < 160 && p % 8 === 0) {
          flood("slime", 0.6);
          Matter.burst(s, r, 1, 4);
        }
        if (V && p >= 160) {
          win("The drain spits out a key");
          s.armor = 2;
        } else if (p === 140) spawn();
        break;
      case 14:
        if (X) a.teeth = (a.teeth || 0) + 1;
        if (a.teeth >= 2) win("A rotten tooth gives way");
        else danger(90);
        break;
      case 15:
        if (J && p > 90 && p < 240) win("The swarm eats the floor behind you");
        else if (p % 90 === 89) spawn(-4);
        break;
      case 16:
        if (E) a.valve = true;
        if (V && a.valve) {
          win("Bile drains into the gut");
          Matter.burst(s, r, 1, 24);
        } else if (p === 300) {
          s.armor = 0;
          hurt(s);
        }
        break;
      case 17:
        s.vx += 1.3;
        if (E) {
          win("The belt reverses");
          s.vx = -22;
        }
        danger(208);
        break;
      case 18:
        if (X && p > 180) win("The press jams");
        else danger(176);
        break;
      case 19:
        if (E) {
          a.coins = (a.coins || 0) + 1;
          s.armor = a.coins;
          if (a.coins >= 4) hurt(s);
        }
        if (X && a.coins) {
          win("The vault unlocks");
          s.armor = 0;
        }
        break;
      case 20:
        if (E) {
          a.coins = (a.coins || 0) + 1;
          if (a.coins === 3) {
            s.armor = 3;
            win("Three coins buy safe passage");
          }
        }
        break;
      case 21:
        if (X) {
          win("The counterweight drops");
          Matter.burst(s, r, 7, 35);
          leap(-22);
        }
        break;
      case 22:
        if (!age) {
          spawn(2);
          s.foes.at(-1).gold = true;
          s.foes.at(-1).stun = 600;
        }
        if (X) {
          for (const f of s.foes) if (f.n === r.n) f.health = 0;
          win("Gold becomes a stepping stone");
        }
        break;
      case 23:
        if (E) {
          s.armor = 3;
          book.deeds.debt = true;
          win("The debt will follow you");
        } else if (X) {
          spawn();
          win("The captive is free");
        }
        break;
      case 24:
        if (V && age < 280) {
          win("Pressure relieved");
          flood("blood", 4);
        } else if (age === 280) {
          flood("blood", 42);
          hurt(s);
        }
        break;
      case 25:
        if (J && p > 125 && p < 245) win("The shell opens a breach");
        else if (p === 245) breakFloor();
        break;
      case 26:
        if (X && Math.abs(p - 180) < 50) win("The blades lock");
        else danger(212);
        break;
      case 27:
        if (E) {
          win("The current turns");
          s.vx = -18;
          flood("blood", 6);
        } else if (p === 150) {
          s.vx = 24;
          hurt(s);
        }
        break;
      case 28:
        if (E && p % 90 < 36) {
          win("The wheel carries you");
          leap();
        }
        break;
      case 29:
        if (Math.abs(s.vx) > 4) a.noise = (a.noise || 0) + 1;
        if (a.noise % 32 === 1 && s.tick % 2) spawn();
        if (age > 130 && !a.noise) win("The buried remain asleep");
        break;
      case 30:
        if (X && p < 120) win("The ashes scatter");
        else if (p === 245) spawn();
        break;
      case 31:
        if (X || E) {
          a.note =
            (a.note || 0) % 3 === 1 ? (E ? 2 : 1) : X ? (a.note || 0) + 1 : 0;
          s.soundEvents.push({ key: "bell", tick: s.tick, gain: 0.45 });
          if (a.note === 3) win("The organ opens a register");
        }
        break;
      case 32:
        if (J && p < 130) win("You pass through the note");
        else danger(136);
        break;
      case 33:
        if (V) {
          s.stain = null;
          win("The ink runs clear");
        } else if (X) {
          spawn();
          spawn(-4);
          win("Two stories escape the fire");
        }
        break;
      case 34:
        if (E && p % 120 < 40) win("The furnace cools");
        else if (p % 120 === 60) leap(-15);
        break;
      case 35:
        if (E || X) {
          if (X || book.deeds.debt) spawn(-3);
          else s.armor = 2;
          win(
            (X ? "Denied " : "Confessed ") +
              book.kills +
              " deaths and " +
              book.fragments.length +
              " relics",
          );
        }
        break;
      case 36:
        if (X) {
          s.rage++;
          a.pain = s.tick;
          for (let j = 0; j < 7; j++)
            (s.sites[r.n + j] ??= {}).shock = s.tick + 80;
        }
        if (Math.abs(s.vx) > 0.5) a.pain = s.tick;
        if (s.tick - (a.pain ?? a.arrival) > 125) {
          s.rage = 0;
          win("The forest sleeps");
        }
        break;
      case 37:
        if (k.hold) a.pull = (a.pull || 0) + 1;
        if (a.pull >= 70) {
          win("The tendon recoils");
          leap(-22);
        }
        break;
      case 38:
        if (p % 48 === 0) flood("blood", 0.8);
        if (J && p < 100) {
          win("The raft launches");
          leap();
        } else danger(240);
        break;
      case 39:
        if (x > 8) win("The limb falls behind you");
        else if (age === 260) breakFloor();
        break;
      case 40:
        if (X) {
          spawn();
          spawn(-3);
          s.rage++;
          win("Carrion birds descend");
        } else if (E) {
          s.rage = Math.max(0, s.rage - 2);
          win("The orchard goes quiet");
        }
        break;
      case 41:
        if (E && p > 180) {
          win("A blade lifts you");
          leap(-21);
        } else danger(165);
        break;
      case 42:
        if (X) {
          win("Daylight tears open");
          book.deeds.truth = true;
        } else if (p === 290) spawn(-3);
        break;
      case 43:
        if (E || X) {
          book.deeds.mask = E;
          if (E) s.armor = 3;
          else spawn();
          win(E ? "The mask fits too well" : "A familiar voice is released");
        }
        break;
      case 44:
        a.facing ??= s.face;
        if (s.face !== a.facing) a.turn = true;
        if (X && a.turn) win("The other you stays behind");
        else danger(265);
        break;
      case 45:
        if (E) {
          s.hits = Math.max(0, s.hits - 3);
          spawn(-3);
          win("Your replacement wakes");
        } else if (V) {
          win("The machine dies");
          s.armor = 1;
        }
        break;
      case 46:
        break; // F is handled before the plane transition
      case 47:
        if (X) a.strings = (a.strings || 0) + 1;
        if (a.strings >= 3) win("The puppets are free");
        else s.vx += 1.4 * Math.sin(age * 0.04);
        break;
      case 48:
        if (x < -4 && p < 180) win("The sentries look away");
        else danger(295);
        break;
      case 49:
        if (s.face < 0 && p > 180) win("The eyes watch your pursuer");
        else danger(310);
        break;
      case 50:
        if (E) {
          win("The shadow escapes");
          spawn(-4);
        }
        break;
      case 51:
        if (J && p < 115) {
          win("The leviathan breaches");
          leap(-25);
        } else danger(230);
        break;
      case 52:
        if (E && age < 230) {
          s.hits = 0;
          a.warm = true;
          win("Warmth restored. Leave now.");
        } else if (age > 230) {
          s.grab = 22;
          danger(320);
        }
        break;
      case 53:
        if (X) {
          win(
            book.fragments.length === 7
              ? "The angel calls from below"
              : "The spires unfold",
          );
          leap(-18);
          book.deeds.awake = true;
        }
        break;
    }
  }
  function hint(s, r) {
    const a = s.sites?.[r.n] || {},
      p = phase(s, r.n);
    return (
      a.result ||
      Campaign.scenes[r.vision].hint +
        "  ·  " +
        (Math.floor(p / 36) + 1) +
        "/10"
    );
  }
  return { step, pose, phase, hint };
})();
