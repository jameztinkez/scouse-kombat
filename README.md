# Scouse Kombat

A 3D browser game set in the real Liverpool city centre. Run it, climb it, swing off it, dive into its bins, and sort out fourteen people who think they're hard. Then go up the Liver Building and claim the glory.

**Play it:** https://jameztinkez.github.io/scouse-kombat/

## Controls

| Getting about | | Scrapping | |
|---|---|---|---|
| W A S D | Move | J or left mouse | Punch, keep going for a combo |
| Mouse or arrow keys | Look around | K | Boot |
| Shift | Run, vault and climb: press for on, press again for off | L or right mouse | Counter, when you see the red mark |
| Space | Jump, grab ledges, lamps and wires | O | Special, when the bar's full |
| F or right mouse | Hold to swing, let go to fly | E | Take somebody down from behind, or have them off from a roof |
| Q | Hook up to the marked ledge or lamp | C | Sneak on or off, or let go |

On a phone or tablet, thumb controls appear by themselves: turn it sideways.

E also starts jobs, takes in a view and uses roof hatches. M is the map, N is sound, H is help, Esc is pause. Gamepads work too. Progress is saved in your browser.

## Run it locally

```
npm install
npm run dev
npm test
```

## Add somebody to scrap with

Add an entry to [`src/roster.js`](src/roster.js) (name, look, stats, place, patter) and a job for them in [`src/missions.js`](src/missions.js), which is a plain list of steps.

## How it's put together

The rules have no graphics in them, so the tests can play the game: every job, wire, leap, staircase and window is checked against the real map.

- `tools/build-map.mjs` turns an OpenStreetMap extract and Environment Agency laser heights into `public/city.json` and `public/land.bin` (`tools/fetch-lidar.sh`, then `npm run map`)
- `src/space.js`: what's solid, and how high it is
- `src/runner.js`: running, climbing, swinging, wires, lamps and leaps
- `src/rooms.js`, `src/interiors.js`: the buildings you can go in, as rules and as pictures
- `src/toys.js`: works out where wires, viewpoints and safe landings can go
- `src/scrap.js`: street fights and being spotted
- `src/missions.js`: the jobs
- `src/world.js`, `src/facade.js`, `src/landmarks.js`, `src/kit.js`: the city you see
- `src/sculpt.js`, `src/skin.js`, `src/fighter.js`, `src/moves.js`: the people, their clothes and how they move
- `src/main.js`: input, camera, menus

Every push to `main` is tested, built and published to GitHub Pages.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database Licence. Building and ground heights © Environment Agency copyright and/or database right, from the National LIDAR Programme, under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Built with [three.js](https://threejs.org). Fonts: Anton and Barlow Condensed (SIL Open Font Licence).

This is an affectionate cartoon parody. It is not endorsed by, or connected to, any of the people it pokes fun at. It is not affiliated with Mortal Kombat, Assassin's Creed or their owners.
