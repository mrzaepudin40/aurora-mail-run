# ✉ AURORA MAIL RUN

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/mrzaepudin40/aurora-mail-run/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/mrzaepudin40/aurora-mail-run/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

**Fly the lighthouse mail through dawn, storm and aurora.**

You are the mail pilot for a chain of lighthouse towns that no road reaches.
Thread glowing gates over fjords, slot canyons, coral atolls and polar
nights, drop rescue supplies into target rings, ride golden thermals, dodge
balloons and bird flocks — then grease the landing on the lighthouse water
strip while eight rival pilots chase your regatta score.

![Aurora Mail Run cover](screenshots/1-cover-fjord-chase.jpg)

## What's inside

- **16 seaplanes** — Tern, Kestrel, Albatross, Puffin, Osprey, Skua, Heron,
  the champion Gannet, Merlin, Condor, Firefly, Orca,
  Phoenix, Aurora Queen, Treasure and Comet, each with its own speed, agility, cargo and paint
- **22 routes, 1,316 gates** — Dawn Fjord Post, Aurora Letter Line, Ember
  Canyon Courier, Coral Atoll Express, Ashfall Medicine Run, the Long White
  Night and more, across 8 biomes (fjord, aurora, canyon, tropic, volcano,
  autumn, arctic, lagoon)
- **10 modes** — Mail Run, Ring Trial (60 gates), Rescue Drop, Storm Courier,
  Landing Challenge, Free Flight, Airshow, Night Post,
  Formation Display and Treasure Hunt
- **48 liveries**, 16 named rival pilots — three of them flying
  beside you with smoke trails and name plates with a regatta board, star ratings
  and persistent best scores
- **Three cameras** — chase, a fully lit cockpit with six working gauges and
  an artificial horizon, and a wing view
- **A living world** — projected heightfield terrain with coasts and island
  chains, lighthouse towns with lit windows, rotating lighthouse beams,
  sailboats, hot-air balloons, windmills, buoys, pine forests, bird flocks,
  thermals, rain squalls, gusts, aurora ribbons, rainbow arches,
  floating lanterns, fireworks, wingtip contrails, a formation
  display team, breaching whales, castle towers, searchlights and shooting stars
- **Flight model** — throttle/energy trade-offs, banking turns, stalls,
  g-force, fuel, hull damage, centre-gate combo multiplier up to ×8,
  scored water landings (Silk to Boat ride)
- **Synthesised sound** — engine, wind, gate chimes, drop whistle, splash
  and a harbour-bell fanfare, all WebAudio, no audio files
- **HUD** — compass tape, airspeed and altitude tapes, vertical speed,
  throttle, route map with gate progress, next-gate marker with distance,
  stall and terrain warnings

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # then open http://localhost:8080
```

| Control | Action |
|---|---|
| `W`/`S` or `↑`/`↓` | Pitch (mouse move also steers) |
| `A`/`D` or `←`/`→` | Bank — banking turns the plane |
| `Shift` / `Ctrl` | Throttle up / down (or mouse wheel) |
| `Space` | Drop a mail crate |
| `C` | Camera: chase → cockpit → wing |
| `B` | Water brake while floating |
| `M` | Mute |
| `P` / `Esc` | Pause |
| `R` | Restart route |
| `Enter` | Take off |

No network, no build step, no dependencies: plain static files under
`game/`, playable offline from any static server.

## Screenshots

| Aurora cockpit | Canyon wing view | Tropical final approach |
|---|---|---|
| ![Aurora cockpit](screenshots/2-aurora-cockpit.jpg) | ![Canyon wing](screenshots/3-canyon-wing.jpg) | ![Tropical landing](screenshots/4-tropic-landing.jpg) |

## Develop

```sh
node --test tests/game.test.mjs                          # 12 tests: catalogue, world, physics, scoring
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: game + screenshots + dossier.json
```

Source layout — one clear job per file:

- `game/src/data.js` — aircraft, liveries, routes, modes, rivals, biomes
- `game/src/world.js` — seeded terrain heightfield, courses, scenery
- `game/src/physics.js` — flight model, gate/drop/landing scoring
- `game/src/render.js` — pseudo-3D chase/cockpit/wing renderer and HUD
- `game/src/menus.js` — title, hangar, route board, modes, help, results
- `game/src/audio.js` — synthesised WebAudio sound deck
- `game/src/main.js` — game loop, input, missions, screenshot poses
- `main.ts` — hand-in program writing the dossier via `vendor/makefun-game.ts`

Entered in the [make.fun flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).
Original idea, art, names and sounds. MIT licensed.
