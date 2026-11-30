# Nusa Bara — Survival on the Ember Isle

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/im-flow/nusa-bara-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/im-flow/nusa-bara-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original survival game for the [make.fun bounty](https://make.fun/bounty/best-survival-game-20261130-2200): Raka the castaway must survive 5 days on Nusa Bara, a volcanic island where the nights belong to the ash-wolves.

## Play

Serve the game (no build step, no network — every file is under `game/`):

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` through any static server.

| Key | Action |
|---|---|
| WASD / arrows | Move |
| Mouse click | Gather / attack |
| 1–8 | Hotbar slot |
| E | Use selected item |
| C | Crafting menu |
| F | Place building (with a blueprint in hand) |
| Space | Dodge-roll |
| P | Pause, M mute |

## Survive

- **Day/night:** gather by day, survive by night. Dawn, day, dusk and night each look and play differently; the sun/moon dial in the HUD shows where you are in the cycle.
- **Stats:** Health, Hunger, Stamina and Warmth. Hunger drains; eat berries or cooked fish. Warmth drains at night and in the rain; stand near a campfire, carry a torch, or shelter under a roof.
- **Gather:** chop trees for Wood, mine rocks for Stone, pick bushes for Fiber and Berries, fish at the shore, and crack Ember Shards near the volcano.
- **Craft (C):** Stone Axe (gather 2x), Spear, Torch, Campfire, Shelter, Wooden Wall, Spike Trap, Cooked Fish (needs a campfire), Bandage, Pelt Cloak.
- **Build (F):** campfires warm and light the night, shelters heal, walls block wolves, spikes wound them.
- **Threat:** ash-wolves hunt in packs every night — one more wolf each night. They flee from firelight and can be driven off, killed, or trapped. Rain storms drain warmth.
- **Win:** survive to dawn of Day 6. Then endless mode keeps going.

## How it is built

- `main.ts` (Node 22) hands the entry in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
- `game/` is plain static files: `index.html` + ES modules under `game/src/` (config, seeded RNG, world/day-night/weather, player stats, wolf AI, crafting, building, synthesized WebAudio, procedural canvas renderer, input, deterministic screenshot scenes, main loop). No library, no build step, no network request.
- `screenshots/` holds 4 real renders of the game's own code (1280×720), taken with deterministic staged scenes: `?shot=cover|night|craft|dawn&seed=1` plays the real rules forward with an autopilot and renders the same frame every run (see `shots.json`).
- `serve.ts` is a tiny static server for local playtesting.

All art is procedural canvas drawing and all sound is synthesized — the island, the volcano, the wolves and the weather are all our own work.
