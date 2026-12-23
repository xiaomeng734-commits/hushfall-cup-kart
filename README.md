# Hushfall Cup

A kart racer about noise. Boosting is loud, and loud noise loads the snow slabs above the road. At 100 dB a slab
comes down: it buries whoever is under it, covers the outside lane, and fills the crevasse on the inside of the
bend, which opens a snow bridge you can use as a shortcut for the rest of the race.

- Three passes (Hushfall Pass, Kettle Glacier, Midnight Moraine), each with four slabs and four bridges
- Eight karts, three laps, single races or a three-pass cup, three rival paces
- Seven items, each marked with how loud it is
- When a slab comes down you choose, with the seconds in front of you: run for it, or brake and take the new shortcut
- On the final lap the valley echoes: every noise counts 1.5 times

## Play

Open `game/index.html` through any static server (`node serve.ts`, then http://localhost:8080).

| Key | Does |
|---|---|
| Arrows or WASD | Steer, drive, brake |
| Space | Hold in a bend to drift, let go to boost |
| E, X or click | Use your item |
| P or Esc | Pause |
| M | Sound on or off |

## Files

`game/src` holds the game, one job to a file. The rules (`race.js`, `slabs.js`, `kart.js`, `items.js`, `rivals.js`,
`track.js`) know nothing about drawing or sound. The painted surfaces and item
pictures are in `game/art`; three.js and the Barlow Condensed font are in `game/vendor`.
`tools/shoot.mjs` takes the screenshots listed in `shots.json` from the running game: each scene plays the real
race from the grid with the autopilot at the wheel.

MIT licensed. three.js is MIT, Barlow Condensed is OFL; their licences are beside them.

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/xiaomeng734-commits/hushfall-cup-kart/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/xiaomeng734-commits/hushfall-cup-kart/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
