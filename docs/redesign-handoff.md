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
| 2 | Hangar props and re-baked light | Done 2026-12-18; images shown; **waiting for the user's judgement** |
| 3 | Flight motion | Next |
| 4 | Room atmosphere and web UI animation | Later |
| 5 | Speed test | Later |

After step 5: final page design, `/projects` page, a no-3D fallback, removal of the old site, and cleanup of unused images and packages.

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
| `Scene.jsx`, `HangarStage.jsx`, `store.js`, `PlanGate.jsx`, `AircraftControls.jsx` | Scene setup, page sections, state, floor-plan view, hover/cruise slider |

- Coordinates (metres, three.js):
  - Nose points +Z, the door is at z = 7, up is Y, the left wing is +X.
  - Room: x ±6, z −6.5..7, eave 3.8, ridge 5.4. Door 7 × 3.4.
  - Cart top 0.45, aircraft at y 0.70.
- Lighting: flat vertex colours times a baked light map (door shut and open, mixed by `door`); the aircraft is lit by a PMREM of the room plus one directional VSM light; NeutralToneMapping; `frameloop="demand"`; quality high/low.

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
