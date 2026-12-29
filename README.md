# Aurora Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/ridgax/aurora-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/ridgax/aurora-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

An original top-down curling game for the browser: you are **RED** against
the **GOLD** skip over 4 ends, 6 stones each per end, under an aurora sky.

Entry for the make.fun bounty:
https://make.fun/bounty/best-curling-game-20261228-2125

## How to play

- **Mouse** aims the line; **hold** mouse or **Space** to charge power,
  **release** to throw. The dotted guide shows the curling path, and the
  power meter marks draw weight vs take-out weight.
- **A / D** (or ← / →) choose curl direction; ↑ / ↓ fine-aim.
- While your stone slides, **hold Space or mouse to sweep**: the brush
  trail polishes the ice, so the stone runs farther and holds a straighter
  line — sweeping visibly bends the shot back toward the broom.
- Stones slide, curl late as they slow, and collide: draws, guards and
  take-outs all work. A stone stopping short of the hog line is removed.
- Only the team with the stone closest to the button scores, one point per
  stone nearer than the opponent's best. The **hammer** team throws last;
  winning an end hands the hammer over, a blank end keeps it.
- **R** restart · **M** mute · **H** help. Sound is synthesised WebAudio
  (stone clicks, sliding hush, brush swish) — no audio files.

## Run it

The game is static files with no build step and no network requests:

```sh
python3 -m http.server -d game 8080   # then open http://localhost:8080
```

Screenshot scenes used for the entry cover images are real game states:
`game/index.html?shot=aim`, `?shot=sweep`, `?shot=house`, `?shot=score`.

## Layout

- `game/index.html` — page shell
- `game/src/physics.js` — ice friction, curl, collisions, end scoring
- `game/src/render.js` — sheet, house, stones, brush trail, scoreboard
- `game/src/main.js` — match flow, input, the GOLD skip's shot planning
- `game/src/audio.js` — synthesised WebAudio sounds
- `game/src/shots.js` — posed screenshot scenes (same renderer as play)
- `main.ts` — make.fun entry program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game (first is the cover)

## License

MIT — see [LICENSE](LICENSE).
