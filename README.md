# Turbo Tides Kart Club

[![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)
[![Rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/123adong/kart-racer-20261223/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard)
[![Reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/123adong/kart-racer-20261223/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A complete, original top-down kart racer: eight drivers, three laps around
the Coral Cove Circuit, drifting for boost, item boxes, boost pads, coins
and a podium finish. Pure HTML/canvas/JavaScript — no libraries, no image
or audio files, no network requests. Open it offline in a desktop browser
and race with keyboard or mouse.

## The race

You start fifth on the grid at a sunny island circuit — red-and-white
kerbs, palm trees, a lagoon with a lighthouse, a grandstand full of
bouncing fans and a checkered start gantry. Seven rivals (Mara, Juniper,
Bruno, Sable, Poppy, Felix and Nova) race the same spline with their own
racing lines, corner braking, drift boosts, peel-dodging and item brains.
First across the line after lap three takes the Coral Cup; the results
screen shows the podium, the full order with times, and your lap splits.

## How to play

- **Drive**: `↑`/`W` accelerate, `↓`/`S` brake/reverse, `←` `→`/`A` `D`
  steer — or hold the mouse button and lean it left or right.
- **Launch boost**: hold accelerate as the lights go green.
- **Drift**: hold `SHIFT` while steering through a corner; the drift bar
  charges blue, then orange — release for a boost.
- **Items**: drive through a golden `?` box, then `SPACE`/`E` (or click
  the item slot) to use it:
  - **Turbo Tonic** — a fizzy surge of speed;
  - **Bubble Shield** — pops instead of you;
  - **Slip Peel** — drop it behind you and watch rivals spin;
  - **Comet Star** — briefly unstoppable, and rivals bounce off.
  Trailing racers draw stronger items, leaders draw defensive ones.
- **Boost pads**: blue chevrons on the tarmac fling you forward. Grass is
  slow, and a big WRONG WAY warning appears if you turn around.
- **HUD**: position, lap counter and race clock, live race order, a
  minimap with every kart, item slot, coin count, speedometer and drift
  charge bar.
- **Difficulty**: Cruise / Club / Turbo on the title screen (`1`/`2`/`3`).
- **Pause/help/mute/restart**: `P`/`Esc`, `H`, `M`, `R` — or the on-screen
  buttons. Best lap and best finish are remembered between visits.

## What's inside

- A closed Catmull-Rom circuit painted entirely in canvas vectors: sea,
  sand, mown grass, lagoon, sailboats, lighthouse, grandstand, pit tents,
  tire stacks, cones, bunting and a start gantry.
- Eight individually painted karts with steering front wheels, driver
  helmets, number roundels, exhaust flames, drift smoke and sparks, skid
  marks, bubble shields and star auras.
- Arcade physics with grip, sliding drifts, off-track slowdown, kart-to-
  kart bumps and spin-outs; AI with curvature-aware braking, gentle
  rubber-banding and item tactics.
- Synthesized WebAudio: engine hum that follows your speed, countdown
  lights, pickups, boosts, slips and a finish fanfare. No audio files.
- Title screen with a live demo race behind it, countdown grid start,
  final-lap banner, confetti podium and full results.

## Run it

Static files only — open `game/index.html` in a desktop browser, or serve
the folder:

```sh
node serve.ts          # then open the printed address
node main.ts           # hand in: copies game/ + screenshots/ to /output
                       # (or $MAKEFUN_OUTPUT_DIR) and writes dossier.json
```

MIT licensed. An original work: characters, items, art, code and sound
made for this bounty.
