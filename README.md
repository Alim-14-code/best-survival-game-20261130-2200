# ASHENVALE — Survive the Long Night

[![make.fun competition](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Alim-14-code/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Alim-14-code/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200)

A stranded forager wakes in a pine vale with nothing but the clothes on their back.
Gather wood and stone by day, build a campfire and a shelter, eat what the vale
offers — and when the sun goes down, the wolves come out. Survive **five nights**,
or light the great **signal fire** on the ridge and be rescued.

A complete, original 2D top-down survival game in plain JavaScript (ES modules,
no libraries, no build step, no network requests). It runs entirely offline in a
desktop browser.

## How to play

- **Gather by day.** Chop pines for wood, crack boulders for stone, pick berries
  and mushrooms, cut fibre grass. Hold **E** (or hold the mouse button) next to
  a resource until it yields.
- **Craft and build.** Press **C** for the crafting menu: torch, spear, campfire,
  shelter, cooked meals, and the signal fire. Campfires give light, warmth and
  slow healing; shelters let you sleep through the night.
- **Eat.** Select berries, mushrooms or wolf meat in the inventory bar and press
  **Q**. Hunger drains faster at night; at zero hunger your health drains.
- **Fight.** Wolves stalk at night and bite. Click or press **Space** to swing —
  a spear hits harder and reaches further. A slain wolf drops meat. Wolves will
  not enter campfire light.
- **Win or die.** Survive 5 nights, or build and light the signal fire
  (20 wood + 10 stone + 1 torch). If your health reaches zero, the vale keeps
  your bones — press **R** to try again.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move |
| Shift | Sprint (drains stamina) |
| E or hold mouse | Gather / chop / mine near a resource |
| Click | Attack toward the click (or gather if a resource is near) |
| Space | Attack in the facing direction |
| C | Crafting menu (click a recipe or press its number) |
| F | Sleep in a nearby shelter (night only, skips to dawn) |
| Q | Eat the selected food (berries / mushroom / meat) |
| 1–8 | Select an inventory slot |
| M | Mute / unmute |
| Enter | Start |
| R | Restart after game over / rescue |

## The day/night cycle

One full day lasts 150 seconds. Daylight fades through dusk into a genuinely
dark night — the sun and moon cross the sky, campfires and torches carve pools
of warm light out of the dark, and wolves spawn only after dark. Sleeping in a
shelter skips the night and heals you.

## Run it

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

or open `game/index.html` directly from any static server. The entry program is
`main.ts` (Node 22, standard library only): it copies `game/` and `screenshots/`
to `/output` and writes `/output/dossier.json`.

## Structure

- `game/index.html` — the page and canvas
- `game/src/main.js` — game state, loop, and wiring
- `game/src/config.js` — tuning numbers and item definitions
- `game/src/world.js` — seeded world generation (pines, boulders, bushes…)
- `game/src/player.js` — movement, stamina, hunger, health
- `game/src/gather.js` — chopping, mining, picking
- `game/src/craft.js` — recipes, structures, cooking, sleeping
- `game/src/threats.js` — wolf AI and combat
- `game/src/render.js` — canvas drawing and the night-lighting pass
- `game/src/input.js` — keyboard + mouse
- `game/src/hud.js` — vitals, inventory bar, crafting menu, screens
- `game/src/audio.js` — WebAudio oscillator blips (no audio files)
- `game/src/shots.js` — deterministic staged scenes for the screenshots
- `game/src/random.js` — seeded RNG

## License

MIT — see [LICENSE](LICENSE).
