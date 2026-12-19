# Redesign handoff: 3D aviation hangar portfolio

State of the work and every decision made so far, so any new Claude session (or another account) can pick up without the old conversation. Update the "Status" section whenever a step finishes.

Last updated: 2026-12-19.

## How to work with the user

- The user writes Indonesian, casually ("aku/kamu"). Reply in Indonesian, short and honest, with simple tables and as little jargon as possible.
- Work in steps. Report what was done and show images, then wait for approval before starting the next step.
- Commit or push only when the user asks, and never add a Claude co-author line (the user wants no Claude in the branch's commits). Branch: `redesign/hangar-3d`. Steps 1 and 2 were committed and pushed to `origin/redesign/hangar-3d` on 2026-12-18; the HUD, antislop UI, full-bleed, pilot pad and diegetic revisions on 2026-12-19. On 2026-12-19 the branch history was rewritten to drop the Claude co-author lines (old tip kept in the local branch `backup/before-clean`). If a push fails with HTTP 408, retry with `git -c http.version=HTTP/1.1 push`.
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
| 4 | Room atmosphere and web UI animation | Mostly done 2026-12-19 (HUD revision, then the paper-and-stencil UI revision below); **waiting for the user's judgement**. Left: monitor hover, the airfield outside |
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

**HUD revision (2026-12-19).** The user sent five screenshots and asked for a more unified, interactive page. Decisions: the toolbox tags hang **beside** the real tools, and new 3D objects are built **in web code**, not baked in Blender (option A). Done:
- **Panels:** dark frosted glass with amber corner brackets, a call-sign header (`01/11 HANGAR`) and Back/Next links on every stop. The menu is a glass bar with a sliding marker, plus a "360° Free roam" chip. Lines reveal one after another the first time a panel shows. The blur is off in low quality.
- **Orbit:** drag (or swipe sideways on a phone) to swing the camera fully round the aircraft at the Aircraft and Quadplane stops. The camera stays in the room and at least 1.9 m from the aircraft (`orbitPose` and `keepInside` in `layout.js`). It eases back when the visitor scrolls on, and the dock offers Reset view.
- **Aircraft:** turns build up and die away (`turn` in `flight.js`, at most 70°/s), bank into the turn and nose up slightly when climbing. Take it apart now runs part by part, and leaving the Quadplane stop puts it back together the same way, before it may lift again.
- **Toolbox (`Board.jsx`):** 18 acrylic tags with logo and name hang on hooks in the free strips beside the tools. Pointing at one (or tapping it) swings it out and shows where it was used, from `docs/naskah-hanggar.md`. Logos come from Simple Icons, CC0 (`logos.js`); UAV tools and REST API use drawn glyphs.
- **Wall (`Awards.jsx`):** each award is a dark shadow box with a gilt fillet, a 3D emblem (gold medal "2", silver "10", red seal "©", a stack of papers), a brass picture light and its light pool. It leans a little towards the pointer.
- **End of the page:** the takeoff runs over 1.1 screens instead of 2.2. When the scrolling stops partway through, it finishes in the direction it was going. Contact adds Back to the aircraft, Replay the tour (plays every stop by itself, and any input stops it) and Free roam (orbit and zoom over the whole hangar; Esc or "Back to the tour" leaves).
- **Checks:** 36 tests pass, eslint is clean, `next build` passes, 60 FPS for orbit, contact and roam on the desktop GPU, no console errors except the old `/_vercel/insights` 404. Tool: `assets-src/tools/hud.cjs [phone]`. Sheets 6–9 in `assets-src/hangar/preview/web/`.
- **Known:** in free roam the whole hangar is on screen, which costs up to about 210 draw calls; entering free roam after the takeoff puts the aircraft straight back on its cart.

**UI revision with antislop (2026-12-19).** The user found the dark glass HUD, the pill menu with its red glow and the monospace amber "360° Free roam" chip too "AI", and asked for chrome that belongs to the hangar and works on a phone, audited with the antislop plugin (installed as `antislop@anti-slop` 4.1.1, project scope; run in "during" mode for this session). The direction and its reasons are in `DESIGN.md`. Done:
- **Look:** paper `#f3eee6`, ink `#1d1b1a` / `#5c5552`, one accent (hangar red `#8d2a31`). Poppins for all text; Big Shoulders Stencil (`next/font`, variable `--font-stencil`) only for bay numbers. No glass, glow, pills, corner brackets or monospace left; radius 4 px on controls.
- **Menu:** a flat strip with a hairline, name on the left, `01 Aircraft … 05 Contact` with stencil numbers, a 3 px red bar sliding under the current place, and `360° view` as the same kind of item (`aria-pressed`). On a portrait screen it becomes six equal cells of 48 px.
- **Text:** on wide screens no box, just a paper wash from the left (fades out at 53% so the subject stays clear). Each stop starts with its bay number and place ("02 Control desk, left screen"). On a portrait screen it is a bottom sheet that folds down to its heading (`SheetToggle.jsx`, store `sheet`); folded, the camera uses `FRAME_TALL_FOLDED` so the aircraft is not covered.
- **Phone quality:** DPR capped at 1.5 on touch screens, `SpeedWatch` lowers DPR by 0.25 steps before switching to low quality, touch devices with ≤4 GB memory start in low, low quality uses a 256 shadow map.
- **Fix:** jumps by link scroll to the element's real page position (`topOf` in `HangarStage.jsx`); before, a jump right after a scroll could stop short.
- **Checks:** 36 tests, eslint clean for the hangar code (old site files still have 4 old errors), `next build` passes, `assets-src/tools/ui.cjs [phone]` clicks through every control (menu, 360°, Esc, Back/Next, fold, pilot pad, take apart, credits, replay, back to aircraft, free roam, keyboard focus) with all pass, no overflow, no target under 44 px, 60 FPS on desktop in dev and production, no console errors except `/_vercel/insights`. Sheets 10–12 in `assets-src/hangar/preview/web/`.

**Full-bleed revision and pilot pad fix (2026-12-19).** The user rejected the left paper column ("split-screen") because it hid the hangar and the aircraft, and reported that the pilot pad did not fly the aircraft properly and the yaw kept going or got stuck. Done:
- **Layout:** the 3D view fills the screen on every size. On wide screens the text has only a feathered paper patch behind it (`.panel::before`, opacity 0.88, solid under every word). Every stop has "Hide text": the text folds to a one-line label (bay, title, Show text), the camera puts the subject in the middle (`FRAME_WIDE_FOLDED`), and the scroll place is kept (`SheetToggle.jsx`). On phones the open text is a drawer from the foot; folded, the whole hangar can be seen and turned. The contact stop got a wider frame and, on portrait screens, a 64° lens (`tallFov`), so the wings and the runway are not cut.
- **Pilot pad bugs found** (`assets-src/tools/pilot.cjs` reads the flight state through the dev-only `window.__aircraft`): with reduced motion switched on (Windows "Animation effects" off) the aircraft never lifted, so every button did nothing and the pad did not say why; turns swung past the heading and back (45° went to 47.8°, the 360° turn to 409° and back) and took about 4 s to settle; one tap moved only 15 cm.
- **Pilot pad now:** tap = one step (30°, 25 cm, 15 cm up), hold = keeps flying (45°/s, about 0.28 m/s) and on release it coasts a little and stops dead. The heading controller in `turn()` is critically damped (gain 1.6, response 6.4, max 60°/s), so it never swings past; bank and pitch follow as before. Moves are relative to where the nose points now (`craft` in `store.js`, written by `Aircraft.jsx` every frame). The safe box grew to x ±0.65, z ±0.55, and the camera follows 60% of the aircraft's offset so it stays in frame. Turn 360° starts from the current heading; Reset flies home and turns nose to the door the short way; leaving the stop also sends it home, so coming back never resumes an old turn. With reduced motion it waits on its cart until the visitor flies it (store `flying`), without hover drift.
- **Drag hint:** the user found the pale "Drag to look around 360°" box ugly. The dock is now an ink label (`rgb(29 27 26 / 0.84)`, paper text, 9.8:1 or better) with a drawn orbit icon; the hint shows only until the first drag (store `dragged`), and Reset view stays a borderless 44 px button in the same label.
- **Checks:** 37 tests (new: no swing past the heading for 30°, −30° and 360°), eslint clean for the hangar code, `next build` passes; `pilot.cjs` and `pilot.cjs calm` all pass; `ui.cjs` and `ui.cjs phone` all pass on dev and production (no target under 44 px, no overflow, 60 FPS desktop). Sheets 13–15 in `assets-src/hangar/preview/web/`.

**Diegetic revision (2026-12-19).** The user asked to apply one approach to every section: no large white feathered blur, the detail moved into the hangar, and one thin directional scrim with Hide text everywhere; the top strip stays. Tools checked first: antislop and Playwright used; drei `<Html>` and GSAP available but not needed (DOM captions stay sharp, CSS transitions suffice); Context7 needs authorisation and Blender MCP is not in this session, so new objects are built in web code as decided before. Done:
- **Detail in the hangar:** the monitors now show each project's "My part" and stack (`draw.screen` in `signs.js`). New in `Diegetic.jsx`: an identity plate on the cart's front rail ("QUADPLANE TILTROTOR, Bengawan UV team aircraft, ArduPilot · Pixhawk · MAVLink"), a stencilled `01 QUADPLANE BAY` on the floor ahead of the cart, and a split-flap departures board on the front wall beside the door (at x −4.3) listing what I am open to. The logbook, pegboard and award wall already carried theirs. The canvas stencil face is read at run time from the menu's bay number (`stencil()` in `signs.js`), because next/font names the family.
- **Captions:** every stop is bay and place, heading, a `lede` of one or two lines, its main action, Back / Next; the rest is in a `<details>` ("Details", "Read the case", "The list") that scrolls inside the caption when open. The white patch is gone: one ink scrim (`.panel::before`) from the screen's left edge and foot, 0.8 under the words, fading right and up, only as tall as the caption; text is light on it (#f3eee6 / #d9d1c5, accent `#f0a3a8`). The caption sits at the lower left (`.pin` aligns to the end). The phone drawer, the folded label and the tag label are ink too; the top strip stays paper.
- **Framing:** the contact stop aims 0.3 m towards the departures board. The poster for the light version was made again (`poster.cjs` now hides the new chrome).
- **Checks:** 37 tests, eslint clean for the hangar code, `next build` passes; `ui.cjs` and `ui.cjs phone` all pass on dev and production; `pilot.cjs` all pass; opened Details stay under the top strip with no target under 44 px; `hud.cjs`: 60 FPS for orbit, contact and roam, the end snap reaches the page end; light version fine. Sheets 16–18 in `assets-src/hangar/preview/web/`.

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
| `Board.jsx`, `logos.js`, `Awards.jsx`, `EndActions.jsx`, `SheetToggle.jsx`, `Diegetic.jsx` | Toolbox tags; their logo paths; the award wall; the last stop's ways out; the Hide text button; the cart plate, bay floor marking and departures board |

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
