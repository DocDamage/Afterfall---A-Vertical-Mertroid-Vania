globalThis.Omens = (() => {
  const rare = [
    "The Watcher",
    "Great Migration",
    "Blood Moon",
    "Skin Shedding",
    "The Passenger",
    "Falling God",
    "Sudden Silence",
    "Mouth in the Sky",
    "The Funeral",
    "Wrong Direction",
    "Rain of keys",
    "Black tide",
    "The mourning bell",
    "Bone comet",
    "The lost choir",
    "Drowned stars",
    "The blind procession",
    "Silver swarm",
    "Furnace wind",
    "The pale guest",
    "Clock of wounds",
    "Broken crown",
    "Red eclipse",
    "The ink spill",
    "Scavenger king",
    "Falling chapel",
    "Vein storm",
    "The last breath",
    "Stolen shadow",
    "Whiteout",
  ];
  const minor = [
    "Shrouded statues|Walking robes|Waiting ghost|Sunken bells|Lingering reflection",
    "Marble hands|Binding silk|Blood roses|Obsessed portraits|Divided dancers",
    "Belching ledge|Parasite tunnel|Bursting sac|Closing throat|Saliva web",
    "Homing coins|Molten idol|Breathing hoard|Polishers|Grasping hand",
    "Duel|Hollow armor|Blood jet|Artillery|Mud scream",
    "Kneeling angels|Wax figures|Escaping glass|Chanting pages|Ash figures",
    "Recoil|Blood roots|Healing wound|Spasms|New eyes",
    "False beacon|Hidden beast|False shadow|Running door|Other self",
    "Frozen breath|Ice drops|Tracking cracks|Approaching figure|White memory",
  ].flatMap((x) => x.split("|"));
  const variants = ["Whisper", "Gathering", "Pursuit", "Afterimage"];
  function puzzle(i, j) {
    return Array.from(
      { length: 4 },
      (_, k) => "XEV"[Math.floor((i * 5 + j + 1) / 3 ** k) % 3],
    ).join("");
  }
  function omen(n, s) {
    const d = Campaign.at(n),
      i = Descent.circle(n);
    return d.rare === undefined
      ? undefined
      : (Math.min(i, 3) + i * 3 + d.rare + ((s.seed || 0) % 30)) % 30;
  }
  function step(s, k, hurt) {
    const n = Math.max(0, Math.min(6000, Math.round(s.y / 5))),
      d = Campaign.at(n),
      book = Campaign.memory(s);
    s.sites ??= {};
    s.foes ??= [];
    Matter.move(s);
    if (s.back || s.crossing) return;
    const ev = omen(n, s);
    if (
      ev !== undefined &&
      !book.events.includes(ev) &&
      (s.previewOmen || (Math.imul(n + 1, 73) + (s.seed || 0)) % 10 < 4)
    ) {
      book.events.push(ev);
      s.omen = { id: ev, t: s.tick, n };
    }
    const e = s.omen;
    if (e) {
      const t = s.tick - e.t;
      if (
        t > 710 &&
        !(e.id === 0 && n - e.n < 55) &&
        !(e.id === 4 && n - e.n < 85)
      )
        delete s.omen;
      if (t === 319 && e.id === 5) {
        const row = Descent.rowAt(e.n + 1);
        if (!row.anchor && !row.feature && !row.pool && row.kind === "shelf")
          s.broken.push(row.n);
      }
      if (e.id === 7 && t < 380 && s.on !== s.gate)
        s.vx += 0.15 * Math.sign(-s.x);
      if (e.id === 8 && k.use && s.on !== null && s.on !== s.gate)
        s.secret = true;
      if (e.id === 6) s.mute = t < 710;
    } else s.mute = false;
    if (s.on === null || s.on === s.gate) return;
    const row = Descent.rowAt(s.on),
      site = Campaign.at(s.on),
      a = (s.sites[s.on] ??= {});
    if (row.vision === 46 && k.far) {
      a.resolved = true;
      a.result = "The stairs align";
      if (!book.solved.includes(46)) book.solved.push(46);
    }
    if (site.puzzles !== undefined && !a.solved) {
      const code = puzzle(row.i, site.puzzles),
        button = k.hit ? "X" : k.use ? "E" : k.flood ? "V" : "";
      if (button) {
        a.sequence = code.startsWith((a.sequence || "") + button)
          ? (a.sequence || "") + button
          : "";
        if (a.sequence === code) {
          a.solved = true;
          s.armor = 3;
          book.deeds["lock" + row.n] = true;
          s.soundEvents.push({ key: "bell", tick: s.tick, gain: 0.5 });
        }
      }
    }
    if (site.rest !== undefined && k.use) {
      s.hits = 0;
      a.rest = true;
      s.stain = null;
    }
    if (site.paths !== undefined && k.far) {
      book.deeds["cross" + row.n] = true;
      s.armor = 1;
    }
    if (site.minor !== undefined && !a.witnessed) {
      a.witnessed = s.tick;
      const id = row.i * 5 + (site.minor % 5);
      if ([11, 12, 20, 21, 27, 36].includes(id))
        Life.spawn(s, row, row.i * 6 + 1, 3, true);
      if ([7, 22, 31].includes(id) && s.flow) Flow.pour(s, row, "blood", 3);
      if ([3, 24, 28].includes(id))
        s.soundEvents.push({
          key: id === 24 ? "scream" : "bell",
          tick: s.tick,
          gain: 0.38,
        });
    }
  }
  function hint(s, r) {
    const d = Campaign.at(r.n),
      a = s.sites?.[r.n] || {};
    if (d.story !== undefined)
      return s.chronicle?.deeds.ending && d.story === 6
        ? s.chronicle.deeds.ending
        : Campaign.relics[d.story][1] +
            "   ·   " +
            (d.story === 5
              ? "X refuse   E accept"
              : s.chronicle?.fragments.includes(d.story)
                ? "Remembered"
                : "E remember");
    if (d.puzzles !== undefined)
      return a.solved
        ? "Seal answered  ·  Armor restored"
        : "Echo the glyphs   " +
            puzzle(r.i, d.puzzles).split("").join("  ") +
            "    " +
            (a.sequence || "");
    if (d.rest !== undefined)
      return a.rest ? "Wounds closed" : "E   Rest in the sanctuary";
    if (d.paths !== undefined) return "F   Follow the hidden crossing";
    if (s.omen?.id === 8) return "E   Follow your coffin";
    return "";
  }
  return { step, hint, rare, minor, variants, puzzle, omen };
})();
