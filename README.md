# Bannerfall

Plan both armies on a bird’s-eye battlefield. Once the battle starts, the soldiers act on their own. The objective is to destroy the opposing flag. Eliminating the opposing army alone doesn't win.

## Play

Open [dist/index.html](dist/index.html) from a local checkout, or serve that file on a static host for desktop and mobile. The game runs entirely in the browser after loading. **How to play → Save offline copy** downloads the game. Deployments and settings last only for this session.

1. Start with **Willow Ford** and 120 soldiers per side. Try **Pinewatch** for a single river crossing or **High Pass** for ridges. The dice generate a fresh map and replace the deployment.
2. Select a shield and a weapon. Tap or paint inside the home zone. Brush size 1 places one soldier. **Erase** affects only the selected army. **Undo** reverses one stroke.
3. Start a **Route** on a group and draw its path. Paint **Hold** over troops to keep them in place. Start another Hold stroke on a cross to release them.
4. Open **Weapon settings**. Drag the test soldier between hills and woods. Compare the dashed base radius with the gold effective radius. **Apply** changes both armies.
5. Choose **Start battle**. Pan by dragging, zoom with the wheel or pinch, and switch layers while watching. In setup, use **Pan** or two fingers to avoid painting. **Replay** repeats the rolls, **Run again** rolls anew, and **Edit armies** restores the plan.

| Weapon | Crimson / Azure dot | Base radius in world units | Ticks per attack |
| --- | --- | ---: | ---: |
| Sword | Red / blue | 11 | 1 |
| Spear | Orange / cyan | 18 | 2 |
| Bow | Pink / violet | 46 | 3 |

Try holding a line of bows near one flag and routing the other army across the northern bridge. A bow can hit a sword carrier outside sword range. A miss costs the bow three ticks, giving the swordsman time to close.

## Develop

Run these commands from the project root with Node.js. No package installation is needed.

```sh
node build.cjs
node test.cjs
node planning-test.cjs
```

The build produces a single portable HTML file. Rebuild after editing source, before testing the interface. The tests cover the engine and simulated input. Check layout and touch behavior on a real device before shipping UI changes.

Start with [AGENTS.md](AGENTS.md) for code ownership and [Implementation-Plan.md](Implementation-Plan.md) for the rules, equations, tradeoffs, tests and future work.
