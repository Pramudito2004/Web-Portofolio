# Redesign handoff: 3D aviation hangar portfolio

State of the work and every decision made so far, so any new Claude session (or another account) can pick up without the old conversation. Update the "Status" section whenever a step finishes.

Last updated: 2026-12-18.

## How to work with the user

- The user writes Indonesian, casually ("aku/kamu"). Reply in Indonesian, short and honest, with simple tables and as little jargon as possible.
- Work in steps. Report what was done and show images, then wait for approval before starting the next step.
- Commit or push only when the user asks. Branch: `redesign/hangar-3d`. Steps 1 and 2 were committed and pushed to `origin/redesign/hangar-3d` on 2026-12-18. If a push fails with HTTP 408, retry with `git -c http.version=HTTP/1.1 push`.
- The user usually runs `npm run dev` on port 3000 themselves. Use it; do not kill it. For production tests use `npx next build` then `npx next start -p 3101`, and stop that server afterwards.
- Keep the user's email and personal data out of any request to outside services.

## Goal

Total redesign of the portfolio (Next.js) into a modern, interactive, light 3D aviation hangar. Target 60 FPS on desktop and phone.

- Audience: recruiters and hiring managers in software/backend and robotics/UAV, plus clients and engineers.
- Identity: "Backend Developer & UAV Engineer". Visitors should grasp that, open the flagship projects, check the technical proof, and get in touch.
- The team quadplane runs **ArduPilot** (QLOITER/QHOVER/QLAND modes), not PX4. Keep every claim checkable: credit MAVProxy as the base of the AI GCS, and say "copyright", not "patent", for HAKI.
- The old space-theme concept docs in the parent folder (`MASTER_PROJECT_CONTEXT.md`, `CAMERA_PATH_BLUEPRINT.md`, `CANONICAL_TIMELINE.md`, `ASET_STRATEGY.md`, `IMPLEMENTATION_PRINCIPLES.md`, `Storyboard v1.md`) are **obsolete**. Do not follow them.
- Page copy lives in `docs/naskah-hanggar.md`. The `[CEK 1–7]` marks are facts the user still has to confirm.

## Plan and status

Realism and animation overhaul, approved by the user ("setuju semua"), done in this order:

| Step | What | Status |
|---|---|---|
| 1 | Rebuild the aircraft in Blender | Done; the user said "cocok" |
| 2 | Hangar props and re-baked light | Done 2026-12-18, including 2b (scanned props) and 2c (golden hour), now on the web |
| 3 | Flight motion | Done 2026-12-18; **waiting for the user's judgement** (sheets in `assets-src/hangar/preview/web/`) |
| 4 | Room atmosphere and web UI animation | Partly done: fan, dust in the sun shafts, loading screen. Left: UI text reveal, menu marker, monitor hover, the airfield outside |
| 5 | Speed test | Later |

**Step 2b, photoscanned props (Blender trial only, 2026-12-18):** the user asked to replace the stiff props with real-made assets and push PBR realism, and to judge Blender previews before anything touches the website. 21 CC0 Poly Haven props and 4 surface scans were tried. The user approved this direction ("lanjut pakai aset ini") and asked to fix the old props and the wood; round 2 swapped the wood to oak veneer, gave old and team props procedural wear (Cycles AO, bevel edges, smudge mask, dust near the floor; this must be baked into textures for the web), and replaced the green-lid box by the door and the bench carton with red crates and ammo cans. Round 3 added Poly Haven arm lamp, tool cart and wiring pieces, plus five Sketchfab CC-BY models the user downloaded into the git-ignored `assets-src/downloads/` (Dell monitor fitted to the `Screen_*` anchors, mechanical keyboards, PC tower, LiPo and LiPo bag); the site must credit their authors (see the README). Comparison sheets and the license table are in `assets-src/hangar/preview/assets-compare/`. **Waiting for the user's judgement.** The trial scripts are in `assets-src/hangar/props-trial/` (`dl.sh` and `tex.sh` fetch the Poly Haven files, `preview.py` renders before/after from the baked `hangar.blend`, `compose.cjs` builds the sheets); the downloaded assets themselves are not in the repo. CGTrader could not be checked (bot protection and login), and Sketchfab needs the user's own login.

**Step 2c, golden hour (Blender trial only, 2026-12-18):** the user found the hangar too bright and asked for a warm late-afternoon look. In `preview.py` this is `LIGHTING=golden`. The main changes:
- The clerestory panes became glass, and the outer wall behind them was cut away, so the sun gets in. Before this, the panes were opaque `Glow` panels.
- Sun at elevation 22°, azimuth 28° (from +x towards the door). Energy 4.2, colour (1, 0.56, 0.28).
- Nishita sky at strength 0.06.
- Cool fill: Fill 5 (0.76, 0.83, 1), Window 22 (0.66, 0.72, 1). Lamps dimmed to 20 and warmed.
- AgX with exposure +0.2.
- The arm desk lamp is switched on, at the user's request: a SPOT of 100 W, colour (1, 0.78, 0.52), aimed along the shade and down, and the bulb emits.

Results:
- Mean brightness of the whole hangar went from 174 to 105.
- Clipping went from about 2–3% to 0%.
- Sheets are in `assets-compare/golden/` (`compose-golden.cjs`).

For the web:
- Switch `Scene.jsx` from NeutralToneMapping to AgXToneMapping (three 0.187 has it). Done.
- Re-bake the light maps with the golden rig in `build_hangar.py`.
- The flat ground outside the door must come from `Outside.jsx`.

**Step 2 and 3 on the web (2026-12-18).** The user asked to finish through the animation stage without stopping, choosing the safest option where risky. Done:
- **Build:** `build.sh <work> 1200 2048` (about 8 minutes) now also places the scanned props (`props.py`), decimates them to 50.6k triangles, packs their colours into one 2048 atlas (`props-color.avif`) and bakes the hangar light into their vertices: COLOR_0 for the door shut and `_OPEN` for it open, stored as sqrt(light / 2.5) in 8 bits. The props come as `public/models/props.glb` and load after the hangar (`Props.jsx`).
- **Sizes:** the files total 2.06 MB, or about 1.57 MB as the server sends them compressed (props.glb 797 KB, or 571 KB compressed). The user chose this budget (option A, about 2 MB).
- **Golden hour on the web:** the bake uses the golden rig. The scene uses AgX with exposure 0.6, and `grade()` in `light.js` adds a little contrast and warmth, because three.js has no AgX "Medium High Contrast". The web is still a little brighter than the Blender render on purpose, so the text reads. The window panes show a dusk gradient.
- **Flight (`flight.js`, tested in `flight.test.js`; `Aircraft.jsx`):**
  - It stands on its cart at the opening, lifts 35 cm while the visitor arrives at Quadplane, and lands on the way out. The rotors spin up first, and it lands before they stop.
  - It drifts slightly in hover (sums of sines).
  - Takeoff E1–E5 runs on scroll in Contact and reverses on scroll back. With reduced motion it stays parked.
  - The rotors show blades plus a blur disc that grows with RPM, and the rear pair stops in cruise.
  - Nav lights: red on the left (+X), green on the right, and a white double-flash strobe.
  - The ailerons and ruddervators run a pre-flight check once on each arrival, then follow bank and pitch.
  - "Take it apart" waits until it has landed, and fades the baked shade of the covers.
- **Pilot pad (`AircraftControls.jsx`):** forward, back, left and right relative to the nose; up and down; turn ±45°; a slow 360° turn; Reset. Requests are clamped to `SAFE` and the pad says when the edge is hit. It leans before it moves (`steer`), with indoor limits on pitch and roll.
- **Camera (`layout.js`):** sine easing. A move that passes nearer than 1.9 m to the aircraft bows round it, so Quadplane → Desk now goes round in front of the nose. Tests are in `layout.test.js`.
- **Room (`Ambient.jsx`):** the wall fan turns; dust glows only where the sun from the high windows reaches it (high quality only). Both run at ≤30 FPS (`pace.js`) and only in the zones that see them. The PC LED was skipped: the new PC model does not sit at `Led_pc`.
- **Loading and fallback (`HangarStage.jsx`, `support.js`):**
  - A loading screen with progress waits for the hangar and the aircraft. After 20 s it offers the light version.
  - An error boundary switches to the light version if the 3D fails.
  - `?lite`, no WebGL, or no AVIF also give the light version: the page over `public/images/hangar-poster.jpg` (made by `assets-src/tools/poster.cjs`).
  - A device reporting ≤ 2 GB of memory starts in low quality.
- **Credits:** the Contact section has a "3D credits" fold for the five CC BY models, plus the list in `docs/asset-credits.md`.
- **Checks:**
  - 29 tests pass and eslint is clean.
  - `next build` passes.
  - Dev and production show no console errors, except `/_vercel/insights`, which returns 404 off Vercel.
  - 60 FPS in hover and takeoff on the desktop GPU.
  - Tools: `assets-src/tools/fly.cjs` (flight), `modes.cjs` (loading, lite, phone), `see.cjs`.
- **Not done yet:**
  - FPS measured on a real phone.
  - The control-surface directions have not been checked by eye up close.

After step 5: final page design, `/projects` page, removal of the old site, and cleanup of unused images and packages.

Questions still open with the user:
- Are the six landing legs and the servo positions right? (aileron servo under the wing, ruddervator servo on the inner face)
- Still needed from the user: FPS measured on a real phone, screenshots of AI GCS, Akasha and HRIS (dummy data, company permission) for the three monitors, and answers to `[CEK]` in `docs/naskah-hanggar.md`.

## Decisions already made

### Flight

- **A:** gentle hover about 35 cm above the cart in the Aircraft/Quadplane panel.
- **B:** a slow 360° turn, started by a button.
- At the opening the aircraft is still on its cart.
- **E2 finale:** a staged takeoff out of the door, then a bank to the right (−X on screen, away from the text).
- Accepted assumptions: the front rotors tilt gradually with speed, the rear rotors stop in cruise, and small nav lights and a strobe are fitted.

### Hangar look

- Polished concrete floor and light wear.
- Lamps must **not** flicker.
- Real team props: a red-and-white flight case with a yellow FRAGILE sticker, HELICAL and CLOVER boxes, and a black toolbox with a yellow latch.

### Step 3 plan: flight motion

- **Rotors:** propellers show their blades at low RPM and a blur disc at high RPM. RPM is highest in hover and lower in cruise.
- **Hover:** drift of about 2 cm / 1°, from non-repeating noise.
- **Control surfaces:** checked before flight, and they move when the aircraft banks.
- **Body:** tilts first, then moves.
- **Lights:** nav lights red on the left, green on the right, and a white double-flash strobe. The model has empties `Light_L`, `Light_R` and `Strobe`.
- **Takeoff fix:** today the rotors go fully forward with no speed and the aircraft parks in the sky.
- **E sequence:**
  1. The door opens and the rotors spin up.
  2. The aircraft rises vertically to 1.5 m and pauses.
  3. It moves slowly forward along the taxi line with a slight tilt.
  4. Past the door it tilts fully and accelerates.
  5. It climbs (about 6° nose up), banks right (about 20°) and vanishes in the haze.
  - If scrolling stops, it keeps hovering. The sequence reverses when scrolling back.
  - With reduced motion it stays on the cart.
- **Also fix:** in "Take it apart", the baked shadow marks of the covers stay visible on the wing and body.
- **Camera:** gentler easing, and go **around the nose** instead of over it. It currently passes over the nose at (−0.18, 1.72, 0.64) between Quadplane and Desk.

### Measurements for motion

- Aircraft bounds: x ±1.18, y −0.25..+0.34, z −1.34..+0.73. Turning radius 1.38.
- Indoors: max y 2.6, pitch ≤5°, roll ≤3°. The underside of the truss is at y 3.63.
- The aircraft is 100% visible at Aircraft/Quadplane/Contact and 0% at Desk/Logbook/Wall.

### Step 4 plan: atmosphere and UI

- Thin dust in the door light, a slowly turning wall fan (mesh `Fan`, pivot (−2.95, 2.25, −6.415)), and a small PC LED (empty `Led_pc`).
- UI: staggered text reveal, a sliding menu marker, and monitors that brighten on hover.
- The airfield outside the door (flat trees, bare apron, in `Outside.jsx`) looks cheap; improve it here.

### Performance budget told to the user

- 3D download ≤ 800 KB. Now about 1.09 MB raw, or about 790 KB if the server compresses. Check real server compression in step 5.
- Aircraft ≤ 15k triangles (now 24k; kept because speed was fine, and the user was told).
- Hangar ≤ 22k triangles. Now about 29k plus 2.5k bolts and keys; the user was told.
- Ambient animation only in visible zones, ≤30 FPS when not scrolling, stopped when the tab is hidden. Dust and reflection are off in low quality.

## Technical map

- Stack: Next.js 16 App Router with the React Compiler, React 19, Tailwind 4, three 0.187, @react-three/fiber 9, drei 10, lenis, zustand, gsap, maath, vitest, Playwright, gltf-transform, sharp. Read `AGENTS.md`: this Next.js version differs from training data.
- Temporary route: `/hangar` (`src/app/hangar/page.js`). The code is in `src/components/hangar/`:

| File | What it does |
|---|---|
| `layout.js` | Tour stops (`STOPS`) and camera path; tests in `layout.test.js` |
| `Hangar.jsx` | Building, light maps (`light-shut.avif`, `light-open.avif`), signs |
| `Aircraft.jsx` | Quadplane and its animation |
| `light.js` | Baked-light shaders: `LIGHT_RANGE` 2.5 must equal `RANGE` in `encode_light.py`; surface patterns by vertex alpha = LOOK/16 |
| `grain.js` | Procedural 256² texture for wood, clouds and specks |
| `room.js` | Floor (reflector) and wall materials |
| `signs.js` | Everything readable, drawn on canvases |
| `Outside.jsx` | Airfield outside the door |
| `Scene.jsx`, `HangarStage.jsx`, `store.js`, `PlanGate.jsx`, `AircraftControls.jsx` | Scene setup; page sections with the loading screen, error boundary and light version; state; floor-plan view; pilot pad and hover/cruise slider |
| `flight.js` | Hover, drift, takeoff keyframes, safe box and `steer`; tests in `flight.test.js` |
| `Props.jsx`, `Ambient.jsx`, `pace.js`, `support.js` | Scanned props; fan and dust; ≤30 FPS ambient frames; browser checks for the light version |

- Coordinates (metres, three.js):
  - Nose points +Z, the door is at z = 7, up is Y, the left wing is +X.
  - Room: x ±6, z −6.5..7, eave 3.8, ridge 5.4. Door 7 × 3.4.
  - Cart top 0.45, aircraft at y 0.70.
- Lighting: flat vertex colours times a baked light map (door shut and open, mixed by `door`); the props carry the same light in their vertices; the aircraft is lit by a PMREM of the room, a directional VSM light and a warm rim light; AgX with exposure 0.6 plus `grade()`; `frameloop="demand"`; quality high/low.

### Asset pipeline (Blender 4.0 at `C:\Program Files\Blender Foundation\Blender 4.0\blender.exe`, Git Bash)

- Aircraft: `sh assets-src/quadplane/build.sh <workdir> [bake size]` builds the model, bakes the paint and writes `public/models/quadplane.glb`. Previews are in `assets-src/quadplane/preview/`.
- Hangar: `sh assets-src/hangar/build.sh <workdir> [samples] [size]`. The final bake used 1200 samples at 2048 and took about 9 minutes on OptiX. It builds the room, drops faces no camera sees, packs the light map, bakes both lights and writes `public/models/hangar.glb` and the AVIF light maps. Previews are in `assets-src/hangar/preview/`.
- `assets-src/optimize.mjs` compresses both glb files. Moving parts keep a pivot node with the mesh in a child `<name>_mesh`.
- Screenshot and FPS helpers are in `assets-src/tools/` (each file says how to run it; output goes to `.shots/`).

### Gotchas learned

- Many files under `src/components/hangar/` had CRLF line endings, so a text replace silently missed. Normalise before scripted edits.
- Very long shell commands are rejected on Windows. Write big files with the file tool.
- Blender's "separate selected" also takes faces whose corners are all selected. `build_hangar.py` therefore splits hidden faces by hand.
- WebP light maps showed pink and green blocks on the walls, which is why the light maps are AVIF 4:4:4. Browsers without AVIF (Safari before 16.4) need the no-3D fallback.
