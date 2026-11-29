# Ember Clash — Two-Player Fighting Game

[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Mastomy2/best-two-player-fighting-game-20261129-1200-entry/rank.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Mastomy2/best-two-player-fighting-game-20261129-1200-entry/reward.svg)](https://make.fun/c/best-two-player-fighting-game-20261129-1200)

An original two-player fighting game for the [make.fun bounty](https://make.fun/c/best-two-player-fighting-game-20261129-1200): **KIRA** (Ember Blade, fast) vs **BRAM** (Tide Hammer, heavy) in a sunset dojo arena. First to 2 rounds wins the match.

## How to play

Open `game/index.html` from any static server (or run `node serve.ts` and open http://localhost:8080). Keyboard and mouse, no network.

| | Player 1 — KIRA | Player 2 — BRAM |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Jab (fast, short) | F | K |
| Kick (mid reach) | G | L |
| Sweep (knockdown) | V | , |
| Ember/Tide Blast (projectile, 50 meter) | H | ; |

Mouse: click **START FIGHT** / **REMATCH**, or the on-screen JAB / KICK / SWEEP / BLAST buttons at the bottom corners. Press **C** on the title screen to let the CPU play Player 2. **P** pauses.

## The fight

- **Health bars, meter and round pips** across the top; a 60-second round timer in the middle.
- **Moves with distinct reach and recovery:** jab is fast and short, kick reaches further and hits harder, sweep knocks down, and the blast is a long-range projectile that costs 50 meter (meter builds by landing hits).
- **Feel:** hitstop freezes the action on every landed blow, heavy hits shake the screen, blocks flash blue sparks, and damage numbers float up.
- **Rounds:** a K.O. or the timer ends the round; the winner takes a pip, and the first to 2 rounds takes the match.

## Layout

- `game/` — the game itself: plain static files, no build step, no network request.
  - `game/src/config.js` — tuning, fighters, moves, palette.
  - `game/src/random.js` — seeded RNG for repeatable fights.
  - `game/src/input.js` — keyboard + mouse input for both players.
  - `game/src/sound.js` — synthesized WebAudio effects, no audio files.
  - `game/src/world.js` — the rules: physics, attacks, blocking, projectiles, rounds.
  - `game/src/render.js` — canvas drawing: stage, fighters, HUD, panels.
  - `game/src/shots.js` — the CPU autopilot and the three screenshot scenes.
  - `game/src/main.js` — boot and the game loop.
- `screenshots/` — three renders of the game's own code: title, mid-fight, K.O.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
