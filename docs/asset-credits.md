# 3D asset credits

The hangar, the quadplane and the team props (flight case, HELICAL and CLOVER boxes, black toolbox) are our own models, made in Blender by `assets-src/`.

The scanned props are baked into `public/models/props.glb` and `props-color.avif` by `assets-src/hangar/props.py`. That step lowers their triangle count, packs their colours into one atlas and bakes the hangar's light into them. The raw downloads stay in the git-ignored `assets-src/downloads/`.

## Sketchfab, CC BY 4.0: must be credited on the site

The site credits these in the Contact section of `src/app/hangar/page.js`, with title, author, link, license, and a note that they were changed.

| Model | Author | Link |
|---|---|---|
| Dell P2314H 23" LED Monitor | dub | https://sketchfab.com/3d-models/dell-p2314h-23-led-monitor-bb9d6552c2604ef19fa3d879ca6642e7 |
| Mechanical keyboard | FelikinRuslan | https://sketchfab.com/3d-models/mechanical-keyboard-1ba4055c33674567b51b783701ed05ce |
| Office PC | fluffyw0lf | https://sketchfab.com/3d-models/office-pc-69188a48a0b04b18aa015719b0551eaa |
| Drone_Lipo_battery_4s | 3dArenaRaj | https://sketchfab.com/3d-models/drone-lipo-battery-4s-2279697ec4b44d75813fd365d96a4e07 |
| Lipo Battery Safe Bag | kimgd247 | https://sketchfab.com/3d-models/lipo-battery-safe-bag-f5356b9d5d2c4b318b403065b5f1e1cc |
| Pelican Case Game Ready | polbrainstorm | https://sketchfab.com/3d-models/pelican-case-game-ready-39d2111d3ef040cb918d31023ad14bab |
| Euro stacking container 600 x 400 x 230 mm | danielrosehill | https://sketchfab.com/3d-models/euro-stacking-container-600-x-400-x-230-mm-55b7019a626041e58a7c4128b589004e |
| Organizer | Tomations | https://sketchfab.com/3d-models/organizer-4f52ebe6c8cf432986e47d8de83386ce |
| Wall Light | jeffbas | https://sketchfab.com/3d-models/wall-light-d8f0b74a6a8d4f4a9c02f33a212216b3 |

Added 2026-12-19: the Pelican-style case and the Euro tote stand under the logbook, the organizer under the pegboard (all in `props.glb`); the Wall Light is the award wall's picture light (`public/models/picture-light.glb`, made by `assets-src/hangar/picture_light.mjs`). Licences checked on each model's page through the Sketchfab API: "CC Attribution", downloadable.

## Poly Haven, CC0: no credit required

The site still credits Poly Haven as a courtesy. The full list of models, authors and uses is in `assets-src/hangar/preview/assets-compare/README.md`:
- 25 props, among them the storage rack, boxes, crates, tool chest, vice, hand tools, stool, arm lamp, tool cart and wiring pieces.
- Added 2026-12-19: Metal Toolbox (https://polyhaven.com/a/metal_toolbox), open on the bench's lower shelf; the Ammo Box there now keeps more of its shape.
- The surface scans used in the bake: concrete, oak veneer, plywood and plaster.
- Added 2026-12-19, the airfield outside the door (`Outside.jsx`, cut by `assets-src/outside/prepare.mjs` into `public/models/sky-*.avif` and `ground-*.avif`): the skies Bloem Field Sunrise (Jenelle van Heerden, Greg Zaal; https://polyhaven.com/a/bloem_field_sunrise) by day and Kloppenheim 02 (Greg Zaal; https://polyhaven.com/a/kloppenheim_02) at night, and the ground scans Aerial Asphalt 01, Concrete Floor 02 and Aerial Grass Rock (Rob Tuytel). The runway and taxiway markings are drawn in the shader.

## Logos on the toolbox tags

Technology logos come from [Simple Icons](https://simpleicons.org) 16.41 (CC0 1.0), copied as SVG paths into `src/components/hangar/logos.js`. The marks themselves belong to their owners; the page says so in its "3D credits" fold. ArduPilot, MAVLink, MAVProxy, Mission Planner and REST API have no Simple Icons logo and use simple glyphs drawn in `signs.js` instead.
