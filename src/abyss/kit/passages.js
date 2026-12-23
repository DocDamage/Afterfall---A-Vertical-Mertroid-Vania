globalThis.Passages = (() => {
  const names = [
    "Orchard of bells|Flooded cloister|The long funeral|Reservoir of names|Rain in the nave|The city under glass",
    "Rose balcony|The unravelling|House of perfumes|Veil of thorns|Eye of the storm|The last embrace",
    "Ivory kitchens|The salivary falls|Tables of plenty|Cathedral of ribs|The second stomach|The empty plate",
    "Assay hall|River of coin|The collectors|Debtors’ chains|Mint of the sun|The empty vault",
    "Red harbour|The iron squall|Graveyard of keels|The drowned fleet|The boiling Styx|Last crossing",
    "The scriptorium|Choir of ash|The forbidden stacks|Court of witnesses|Library on fire|The unbound gospel",
    "Garden of wounds|The first hunt|Forest of spears|The beating wood|River of blades|The red clearing",
    "Hall of greetings|The borrowed sky|Two-faced market|The false ascent|Opera of masks|The honest shadow",
    "The pale shore|Orchard of icicles|The frozen court|The white fracture|Hands under the ice|The last silence",
  ].map((s) => s.split("|"));
  const rhythms = [
    ["shelf", "relic", "bridge", "shelf", "lift", "ruin"],
    ["wind", "pendulum", "bridge", "shuttle", "wind", "relic"],
    ["relic", "lift", "nest", "shuttle", "ruin", "nest"],
    ["fang", "bridge", "nest", "pendulum", "fang", "relic"],
    ["shuttle", "wind", "fang", "lift", "nest", "pendulum"],
    ["ruin", "relic", "bridge", "shelf", "relic", "shelf"],
  ];
  function region(i, local, length) {
    const zone = Math.min(5, Math.floor((local * 6) / length));
    return { name: names[i][zone], zone, pattern: rhythms[zone] };
  }
  return { region };
})();
