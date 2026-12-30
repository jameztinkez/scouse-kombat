# Scouse Kombat

A 3D browser fighting game set in Liverpool city centre. Wander the real streets from the Echo Arena, past the Royal Albert Dock and Pier Head, up to the Town Hall and Dale Street and across to Liverpool ONE. At every landmark somebody thinks they're hard. Pick Joe, Mic, James, Jay, Ann or Brian, batter all of them, then face Bella the Liver Bird and claim the glory.

**Play it:** https://jameztinkez.github.io/scouse-kombat/

## Controls

| Out and about | | In a scrap | |
|---|---|---|---|
| W A S D | Walk | A / D | Forward and back |
| Shift | Scooter | W / S | Jump / crouch |
| Drag, or left / right arrows | Look around | Q / E | Sidestep, hold to circle |
| E | Start a fight | J, K, U | Punch, kick, uppercut |
| M | Map, and get the bus | I | Headbutt, can't be blocked |
| H | Moves list | L | Block |
| N | Sound on / off | O | Special, needs half a meter |

Needs a keyboard or a gamepad. Progress is saved in your browser.

## Run it locally

```
npm install
npm run dev
npm test
```

## Add a fighter

Add one entry to [`src/roster.js`](src/roster.js): name, look, stats, venue, special move and patter. They then appear on the map, in the ladder and in the fights.

## How it's put together

- `tools/build-map.mjs` turns an OpenStreetMap extract into `public/city.json` (`npm run map`)
- `src/world.js`, `src/facade.js`, `src/landmarks.js`: the city, its building fronts and its landmarks
- `src/sculpt.js`, `src/skin.js`: sculpt each fighter from their `look` in the roster, and paint their skin and clothes
- `src/fighter.js`: skeletons and animation
- `src/combat.js`: fight rules and opponent AI, no graphics, covered by tests
- `src/main.js`: roaming, fights, menus and cameras

Every push to `main` is tested, built and published to GitHub Pages.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence. Built with [three.js](https://threejs.org). Fonts: Anton and Barlow Condensed (SIL Open Font Licence).

This is an affectionate cartoon parody. It is not endorsed by, or connected to, any of the people it pokes fun at. It is not affiliated with Mortal Kombat or its owners.
