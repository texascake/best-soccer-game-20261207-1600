# Monsoon Derby — 7v7 Tropical Storm Soccer

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/texascake/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/texascake/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

A night match under floodlights in heavy tropical rain. **KILAT FC** (yellow/black) vs
**BADAI UNITED** (teal/white), 7v7, two 2-minute halves, on a wet pitch where puddles slow
the ball and slide tackles spray water.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

- **WASD / arrows** — move (auto-switches to the player nearest the ball)
- **SPACE / Z** — hold to charge a shot, release to fire (power meter, xG per shot)
- **X / C** — pass (through balls when the run is on; mind the offside line)
- **SHIFT** — sprint (drains stamina, recovers when you jog)
- **S** — slide tackle (clean wins start counter attacks; late ones are fouls)
- **Click** — pass or shoot toward the pointer
- **M** — mute

## Depth

- Formations **2-3-1 / 3-2-1 / 1-3-2**, pickable pre-match and at half-time
- Pressing (low / balanced / high) and tempo (patient / balanced / direct) tactics
- Stamina per player, shown live in the tactics panel
- Diving keepers, xG on every shot, offside and fouls with big on-screen calls
- A crowd that erupts on goals, commentary ticker, and a full-time breakdown
  (shots, xG, passes, tackles, fouls, saves, possession) with a Man of the Match

Vanilla JS + Canvas 2D only — no engine, no library, no network, no audio files
(all sound is synthesized with WebAudio). MIT licensed.
