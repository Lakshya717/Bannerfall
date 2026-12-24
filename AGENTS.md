# Working on Bannerfall

One person plans both armies. The simulation owns every decision after Start. Keep the game self-contained and usable with touch or mouse.

Read the relevant section of [the implementation guide](Implementation-Plan.md), then open the files in that row.

| Change | Start here | Guide |
| --- | --- | --- |
| Maps, paths, layers | `world.js`, `atlas.js` | [Terrain](Implementation-Plan.md#terrain) |
| Gestures, orders, undo | `brush.js`, `input.js` | [Deployment](Implementation-Plan.md#deployment) |
| Weapon controls and preview | `planning.js`, `battle.js` | [Range](Implementation-Plan.md#range) |
| Odds, cooldowns, flags | `battle.js` | [Combat](Implementation-Plan.md#combat) |
| Targeting, traffic, routing | `battle.js` | [Movement](Implementation-Plan.md#movement) |
| Camera, UI, replay | `view.js`, `input.js`, `screen.html`, `style.css` | [Runtime](Implementation-Plan.md#runtime) |

Preserve seeded replay, shared `attackRadius` and world coordinates. Keep the setup army separate from live units. The build joins scripts into one scope, so check for name collisions.

Run `node build.cjs`, `node test.cjs` and `node planning-test.cjs` in order. Commit the rebuilt `dist/index.html` with source changes. Skip this generated copy when reading or editing code. See [verification](Implementation-Plan.md#verification) for manual checks.
