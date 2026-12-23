// Stable authored anchors. Rows use five metres, positive down.
globalThis.Campaign = (() => {
  const scenes = `Cathedral of Forgotten Faces|E when the mouth opens|jaw
Procession Without End|Walk right with the mourners|march
Nursery of Empty Cradles|Stay still through the swing|swing
Library of Unlived Lives|E to bind three drifting pages|pages
Giant Beneath the Church|Jump as its breath stops|breath
The Last Sunrise|X when the sun blinks|iris
Cathedral of Entangled Hearts|Strike each side on its pulse|pulse
Ballroom of Broken Necks|Jump on the dancers’ downbeat|dance
The Bridal Maw|X to cut the descending veil|veil
Garden of Possessive Flowers|Cut the roots on both sides|roots
The Lovers’ Pendulum|E as the lovers part|pair
Palace of Perfume|V to vent the pink mist|mist
Banquet That Never Ends|Run left before the table disappears|eat
The Vomiting Colossus|V to clear the drain between torrents|rain
Cathedral of Teeth|X twice to break a rotten tooth|grind
The Maggot Nursery|Jump across the wave of larvae|swarm
Gallbladder Reservoir|E then V to drain the sac|sac
The Butcher’s Conveyor|E to reverse the hook belt|hooks
Mint of Human Currency|X to jam the rising stamp|press
Vault That Eats Thieves|E takes a coin • X returns the hoard|vault
The Miser’s Open Chest|Catch three leaking coins with E|leak
The Hanging Treasury|X to cut the counterweight|bags
The Golden Plague|Shatter the gilded sentinel with X|crystal
The Debt Collector’s Auction|E bids for armor • X releases a captive|auction
Dam of Screaming Heads|V before the dam gives way|dam
Siege of the Dead Fortress|Jump over the incoming shell|shell
Arena of Endless Resurrection|X when the two blades cross|duel
River That Fights Back|E to turn the fist against the wall|fist
The Execution Wheel|E to catch a passing spoke|wheel
Battlefield Beneath the Mud|Move slowly or wake the buried|buried
Saint That Refuses to Die|Strike the saint in the ash phase|ash
Organ of Living Pipes|Play X E X in order|pipes
Choir of Sewn Mouths|Jump through the rising note|ring
Library of Burning Scripture|V douses the books • X feeds the fire|books
Furnace of False Suns|E to cage a sun as it sinks|suns
The Confessional Abyss|E confess • X deny your history|confess
Forest of Exposed Nerves|Stay still to quiet the nerve net|net
The Flayed Mountain|Hold E to climb the flexing tendon|muscle
River of Boiling Blood|Jump from a rising bone raft|boil
The Giant’s Amputation|Run right before the limb falls|limb
Orchard of Hanging Hearts|X draws scavengers • E spares the fruit|fruit
Rain of Broken Weapons|E to grasp an embedded blade|blades
The False Ending|Strike the seam in the sky|peel
Market of Stolen Faces|E buys the face • X breaks its mask|masks
The Perfect Replica|Reverse direction then strike your copy|twin
Hospital of Mercy|E accept treatment • V disable the machine|hospital
The Impossible Staircase|F follow the stair without a shadow|stairs
The Puppet King’s Theatre|Cut three strings with X|strings
The Frozen Army|Walk left while the army looks right|army
Lake of Open Eyes|Turn your back when the eyes align|gaze
Palace of Broken Promises|E to release the betrayed shadow|shadow
Leviathan Beneath Everything|Jump as the whale lifts the ice|whale
The Last Warm Room|E warm your hands • leave before frost|fire
The Inverted Heaven|X to wake the hanging towers|heaven`
    .split("\n")
    .map((v, id) => {
      const [title, hint, motion] = v.split("|");
      return { id, title, hint, motion };
    });
  const relics = [
    [
      800,
      "The Watchful Angel",
      "An angel with a split halo inclines her head. Three notes repeat.",
    ],
    [
      4200,
      "The Sheared Wings",
      "Gold feathers hum the same three notes. The cuts are fresh.",
    ],
    [
      8600,
      "The Empty Armor",
      "Her breastplate turns in a stomach. Something inside scratches back.",
    ],
    [
      13000,
      "The Embedded Sword",
      "The choir’s blade points down. Three familiar notes ring in the hilt.",
    ],
    [
      18500,
      "The Severed Icon",
      "Worshippers have carved her face around a hollow skull.",
    ],
    [
      23800,
      "The Borrower",
      "Her face offers you a hand. Its reflection has no wings.",
    ],
    [
      29700,
      "The Living Prisoner",
      "Under the ice the split halo turns. She opens her eyes.",
    ],
  ];
  const byRow = [],
    anchors = [],
    story = {},
    table = [];
  function plan(starts) {
    if (anchors.length) return;
    for (const [j, [depth]] of relics.entries()) story[depth / 5] = j;
    for (let i = 0; i < 9; i++) {
      const b = starts[i],
        len = starts[i + 1] - b;
      const entries = [];
      for (let j = 0; j < 7; j++) {
        const target = b + ((j + 0.5) * len) / 7;
        const choices = [];
        for (let n = b + 15; n < b + len - 14; n++) {
          const k = (n - b) % 50;
          if (
            (j === 0
              ? k === 19
              : [40, 49].includes(k) || (i === 4 && j === 1 && k === 10)) &&
            n % 30 !== 8 &&
            Object.keys(story).every((v) => Math.abs(v - n) > 10)
          )
            choices.push(n);
        }
        choices.sort((a, b) => Math.abs(a - target) - Math.abs(b - target));
        const start = choices[0],
          id = j ? i * 6 + j - 1 : -1;
        const e = {
          start,
          index: anchors.length,
          i,
          j,
          id,
          title: j ? scenes[id].title : Journey.titles[i],
        };
        anchors.push(e);
        entries.push(e);
      }
      const taken = new Set();
      const pick = (target, ok) => {
        for (let d = 0; d < len; d++)
          for (const u of [target + d, target - d]) {
            const n = b + u;
            if (
              u > 12 &&
              u < len - 3 &&
              !taken.has(n) &&
              !(n in story) &&
              !entries.some((e) => Math.abs(e.start - n) < 4) &&
              ok(u, n)
            ) {
              taken.add(n);
              return n;
            }
          }
        throw Error("No row for " + target);
      };
      const sites = (count, ok) =>
        Array.from({ length: count }, (_, j) =>
          pick(Math.floor(((j + 0.5) * len) / count), ok),
        );
      const quiet = (u, n) =>
        [0, 4, 11, 21, 25, 31, 39, 46].includes(u % 50) &&
        u >= 65 &&
        n % 30 !== 8;
      const rooms = sites(10, (u) => u % 50 === 12);
      const puzzles = sites(5, quiet),
        rest = sites(2, (u) => u % 50 === 14),
        paths = sites(4, (u) => u % 50 === 20);
      const statues = sites(9, (u) => [2, 22, 38].includes(u % 50));
      const minor = sites(20, (u, n) => n % 30 !== 8 && u % 100 !== 55);
      const giants = [entries[1], entries[3], entries[5]].map((e) =>
        pick(e.start - b - 29, () => true),
      );
      const rare = sites(
        i < 3 ? 4 : 3,
        (u, n) => n % 30 !== 8 && u % 100 !== 55,
      );
      const terrain = sites(10, quiet);
      const media = sites(14, quiet);
      const row = {
        rooms,
        puzzles,
        rest,
        paths,
        statues,
        minor,
        giants,
        rare,
        terrain,
        media,
      };
      table.push(row);
      for (const [key, ns] of Object.entries(row))
        ns.forEach((n, k) => {
          (byRow[n] ??= {})[key] = k;
        });
    }
    for (let n = 0; n <= 6000; n++) {
      const e = anchors.reduce((a, b) =>
        Math.abs(n - a.start) <= Math.abs(n - b.start) ? a : b,
      );
      const r = (byRow[n] ??= {});
      r.scene = { ...e, offset: n - e.start };
      if (n in story) r.story = story[n];
    }
  }
  function at(n) {
    if (!anchors.length) plan(Descent.starts);
    return byRow[Math.max(0, Math.min(6000, n))];
  }
  function memory(s) {
    return (s.chronicle ??= {
      seen: [],
      fragments: [],
      solved: [],
      events: [],
      deeds: {},
      kills: 0,
    });
  }
  function mark(s, r, k) {
    const book = memory(s),
      j = at(r.n).story;
    if (j === undefined) return;
    if (!book.seen.includes(j)) book.seen.push(j);
    if (k.use && !book.fragments.includes(j)) {
      book.fragments.push(j);
      if (j === 5) book.deeds.borrowed = true;
      if (j === 6) {
        book.deeds.ending =
          book.fragments.length === 7
            ? book.deeds.borrowed
              ? "She knows your name. The mask answers first."
              : "The angel rises."
            : "She mouths the names of the missing pieces.";
        s.armor = book.fragments.length;
      }
      s.soundEvents.push({ key: "bell", tick: s.tick, gain: 0.6 });
    }
    if (k.hit && j === 5) {
      book.deeds.borrowed = false;
      if (!book.fragments.includes(j)) book.fragments.push(j);
    }
  }
  return { at, table, anchors, scenes, relics, memory, mark };
})();
