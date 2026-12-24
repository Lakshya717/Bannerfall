# Bannerfall implementation guide

This describes the current build. For controls and weapon defaults see [README](README.md). For a change, use the matching section and its verification case. The last section lists open design decisions.

## Runtime

`build.cjs` injects `style.css` and seven scripts into `screen.html`. The scripts share one strict scope in this order – `world → battle → atlas → view → brush → planning → input`. Keep helpers uniquely named. The offline export captures the initial page before user edits. There is no backend, save format or network dependency.

- **Setup.** `input.js/loadMap` creates a seeded world and starting formations, clears undo and drops cached images. `view.js` holds `map`, `army`, `weapons` and the optional live `game`. A planned unit is `{x, y, side, weapon, hold?, route?}`. Side 0 is Crimson, 1 is Azure. Weapon indices 0–2 mean sword, spear and bow.
- **Start.** Both sides need troops. `battle.js/newBattle` copies each unit, assigns an ID and initializes its movement, cooldown and waypoint state. Paths and weapon settings are shared read-only during play. Keep live mutations out of the plan so reset and replay work.
- **Clock.** `input.js/animate` caps each frame delta at 200 ms, accumulates six ticks per second at 1× and calls `step` for whole ticks. Playback speed changes the accumulator. `view.js/paint` interpolates positions. Hiding the page pauses the battle.
- **Reproduction.** Record the map type and seed, ordered army including orders, weapon settings and separate battle seed. `Replay` reuses the latter, `Run again` replaces it. Changing unit order or consuming extra random draws can change outcomes. Keep cosmetic randomness outside `game.random`.

## Terrain

`world.js/terrain` samples seeded noise into a 300 × 200 grid covering 1,800 × 1,200 world units. `idx(x,y)` finds a clamped cell and `xy(k)` returns its center. `atlas.js` paints cached Terrain, Elevation and Vegetation views from those arrays. Switching views leaves gameplay unchanged.

| Preset | Type / seed | Useful experiment |
| --- | --- | --- |
| Willow Ford | 0 / 4281 | Route around the central fight via one of three bridges |
| Pinewatch | 1 / 1705 | Test congestion at a single crossing and cover in woods |
| High Pass | 2 / 7308 | Compare ridge heights and paths without a river |

Movement cost is `1 + 0.76 × woods + 1.65 × height³` on ordinary land. Roads cost 0.88, bridges 1 and open water infinity. The `water` array encodes land, water and bridge as 0, 1 and 2. Bridges permit travel but exclude deployment.

`field` runs reverse Dijkstra from each flag, using eight neighbors, mean endpoint cost, uphill penalty and diagonal distance. A diagonal requires both adjoining cardinal cells to be passable. `newBattle` caches both fields in `map.paths`. Recompute them if terrain costs or flag positions change. Soldiers can then choose a cheaper neighbor without a separate search per soldier.

## Deployment

`input.js` converts pointer positions with `view.js/world`. Keep this inverse to `point` through zoom, pan and portrait rotation. `brush.js` groups `beginBrush → continueBrush → endBrush` into one undo operation. A pinch cancels the pending stroke.

- **Deploy.** Crimson can place at `x ≤ 750`, Azure at `x ≥ 1050`. The middle stays neutral. The brush checks map edges, water, a 25-unit flag buffer and 7-unit spacing. Large brushes stamp a 9-unit grid. `LIMIT` is 4,000 per side for experiments. Erase filters by side.
- **Route.** Only friendly soldiers under the starting footprint join. The group shares a waypoint array, sampled every 14 units or more. Each soldier advances its own cursor. A replacement route clears Hold. Crossing another formation with the line doesn't recruit it.
- **Hold.** The nearest friendly soldier at first contact decides whether the whole stroke sets or releases Hold. Changed soldiers lose their route. `planning.js/drawHoldMarks` marks each fixed position with a cross so formations keep their shape. These soldiers still fight in range. They never pursue, move with the crowd or hit flags. There is no separate defensive targeting rule.

## Range

`battle.js/attackRadius` is shared by actual combat and `planning.js/updateRange`. With normalized height `h` and woods `v` at the **attacker’s cell**, and signed weapon percentages `E` and `V`,

`reach = base × max(0, 1 + E × h / 100 + V × v / 100)`

Defaults are `E = +22` and `V = −30`. A base of 100 at half height and 20% vegetation gives 105 units (100 + 11 − 6). A zero coefficient removes that effect. A zero final radius disables attacks on soldiers. The model uses circular reach, with no ray tracing, target-height comparison or travel time for arrows.

`openRanges` drafts all weapons. Direct entry takes positive integer ranges with no gameplay ceiling, while `sliderExtent` grows the slider span. Attack delay is 1–9 ticks. Signed terrain inputs can exceed ±100%. **Copy to all weapons** copies just the two percentages. **Defaults** edits the draft. **Apply** commits it for both sides. Cancel discards it.

The probe can snap to a dot on tap. Dragging samples the exact location at a fixed zoom without moving troops. Open water retains the last land sample. `drawRange` shows base and effective rings. **Focus** reframes the probe and the overview fits the map. Whole-map reach starts when the farthest corner is inside the effective circle.

## Combat

`battle.js/step` processes each tick in the following order.

1. Snapshot positions, compute reach and rebuild 84-unit spatial bins. Short radii use adjacent bins. Longer radii query the bounding bins on demand and test exact squared distance, including the boundary. This avoids storing a full enemy list per long-range shooter. Dense, map-wide combat can still be expensive.
2. Shuffle ready attackers with the seeded generator. Each surviving unused attacker picks a random living, unused opponent in range. Spending a participant marks it used this tick and sets `ready = tick + delay`. A bow firing on tick 7 can fire again on tick 10.
3. **Unanswered attack.** If the target is cooling down or cannot reach back, the attacker gets a 50% kill chance. A miss spends only the attacker. A distant swordsman can continue advancing. A survivor can face another unanswered attack that tick.
4. **Mutual exchange.** For each focal opponent, count living, ready, unused enemies who can both reach and be reached by that opponent. Include the original pair. All participants spend their cooldown. Let A and B be the resulting side counts. `winChance(A,B) = 1 / (1 + rules.advantage^(B−A))`. With advantage 4, A wins 50% at 1v1, 80% at 2v1 and 94.12% at 3v1. Exactly one soldier dies, the losing focal unit. A nearby bow outside reciprocal range cannot inflate the support count.
5. **Flags and movement.** After exchanges, surviving mobile soldiers within `max(15, reach)` of the enemy flag stop. Each ready, unused one delivers one guaranteed hit and spends its cooldown. Others follow the movement rules below. Remove dead units and apply both sides’ flag damage together.

Each flag starts with `max(1, ceil(own starting soldiers × rules.flagFraction))` hits. At 0.20, 120 defenders give 24 hits. Casualties do not shrink that capacity. Both flags down, no survivors or reaching tick 3,600 produce a draw before a single-flag victory is checked. All survivors holding with no enemy in anyone’s reach also draw. `winner` is null while running, 0 or 1 for a win and 2 for a draw.

## Movement

In `step`, an engaged participant with a surviving enemy in reach stops for that tick. Otherwise the default heading follows the flag field. Pursuit and route choices steer movement independently of combat target selection.

- **Pursuit.** Consider the nearest enemy within `rules.notice` (80). Reconsider every five ticks or when a target dies or leaves range. For enemy and flag distances `d` and `f`, `enemyChance = 1 / (1 + (d / max(1, 0.08 × f))^1.65)`. At `f = 500` and `d = 40` the chance is 50%. Tune `attraction` and `falloff` in `rules`. Increasing notice beyond 84 requires widening the local bin scan.
- **Route.** `routeWeight = 0.92` gives the waypoint 92% of heading and reduces pursuit probability to 8% of normal (4% in that example). A chosen pursuit uses 96% enemy heading. Skip points within 26 units or after age exceeds 165. For opposite banks, aim via the bridge closest to the target’s vertical coordinate. This heuristic can detour or miss a waypoint.
- **Crowd.** Allies within 22 units contribute previous velocity and density weighted by `1 − distance² / 484`. Density saturates at 9. A dense group steers a soldier up to 85% toward its flow and reduces speed by up to 68% for crossing or opposing it. A stationary crowd slows movement by up to 62%. Separation inside 10 units is soft, so overlaps can occur.
- **Ground.** Base speed is at most `7.4 / cell cost` before steering. Uphill steps slow further. Midpoint and endpoint checks reject water. A periodic step toward cheaper terrain helps free unguided units from jams.

## Verification

Run the [build and tests](README.md#develop) from a clean checkout. For parallel changes, split work by [file ownership](AGENTS.md). Coordinate edits to `battle.js` and have one integrator rebuild the HTML after merging.

| Area | Check |
| --- | --- |
| Engine | `test.cjs` runs preset battles, seeded replays, extra maps, statistical odds, one-way attacks, route crossings, Hold, range boundaries and flag hits. |
| UI | `planning-test.cjs` runs the built page against simulated DOM and canvas objects. Check actual rendering separately. |
| Touch | Paint a stroke, add a second finger, pinch and release. Confirm no stray dots. Rotate and tap an existing dot to verify the transform. |
| Range | Set base 800, zero both effects, then reintroduce elevation alone. Drag uphill and check the gold ring grows. Cancel and reopen to verify rollback. |
| Battle | Hold both sides out of range for a draw. Release one side, replay a completed fight and compare tick, survivors and flag hits. |

### Open decisions

- Benchmark increasing troop counts on real phones and desktops. Compare default and map-wide ranges on the same seed. Record device, FPS and tick time. The 2,000-unit, 80-tick test measures simulation time only.
- To tune short battles, compare flag fractions on matched formations and seeds. Record first contact, time to flag loss and draw rate. Vary pursuit and crowd settings separately to isolate their effects.
- Multiplayer and player-authored terrain remain future work. The current game has one local planner and generated maps only.
