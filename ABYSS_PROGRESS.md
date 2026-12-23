# Abyss integration: working notes

Source: `../Abyss` (the kit) and `../ABYSS INTEGRATION STATEMENT.md`. Branch `unbound`, base 42d5e88.

## Decisions

- Fourth layer on top of Unbound: `src/abyss` (rules), kit vendored byte for byte in `src/abyss/kit`, live state `R.af.ab`,
  durable state `G.af.ab`, own content revision, save format 6 only when a save holds `ab`.
- Only a new plain campaign uses the shaft. Challenge modes, Quantum and every stored descent keep their rules.
- Existing rooms keep their ordinals 0 to 46. Shaft stretches use their own ordinals. The bridge stands above zero.
- Final seal of a circle -> guardian room -> Sanctuary -> next circle. Lesson, trial and vault open from chapel sockets.
- The kit simulates the world only. The host moves the courier, resolves blows, wounds and enemies.
- Rendering: kit painters run on a drawing context that writes quads into the Three.js batch.

## Layout of a shaft run

- `R.route` gets a 48th entry `shaft`. That marker switches `ref` for this layer.
- Ord 0 `bridge` (top 50.5), ords `SHAFT + k` (100000 + k) hold rows 10k to 10k+9, k = 0..600. Stretch top is 2.5 m above its first row.
- Row `end-2` is the last seal of a circle, row `end-1` is the threshold ledge that opens the guardian room (ord 4+5c), then the
  Sanctuary (5+5c). `descend` enters 6+5c, which `entered` redirects to the first stretch of the next circle.
- Chapel at local row 12: old lesson, trial and vault (ords 1..3 + 5c, placed at y 20000 + 200c), then back to the ledge.
- Other chapels: side rooms `ab.chapel.<c>`. Row 6000: `nadir.boss` with its floor at -30000.
- Kit state is `R.af.ab.s`. It is mirrored from the courier before a tick and read back after it. Kit y = -feet.

## Baseline before any change

typecheck, lint, test, replay, after:witness and living-witness --check all passed.
