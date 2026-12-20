# Redesign handoff: 3D aviation hangar portfolio

State of the work and every decision made so far, so any new Claude session (or another account) can pick up without the old conversation. Update the "Status" section whenever a step finishes.

Last updated: 2026-12-20.

## How to work with the user

- The user writes Indonesian, casually ("aku/kamu"). Reply in Indonesian, short and honest, with simple tables and as little jargon as possible.
- Work in steps. Report what was done and show images, then wait for approval before starting the next step.
- Commit or push only when the user asks, and never add a Claude co-author line (the user wants no Claude in the branch's commits). Branch: `redesign/hangar-3d`. Steps 1 and 2 were committed and pushed to `origin/redesign/hangar-3d` on 2026-12-18; the HUD, antislop UI, full-bleed, pilot pad and diegetic revisions on 2026-12-19. The flat plate, desk stands, phone sheet, case tabs and scroll fix, and the real shelf props and picture lights were pushed on 2026-12-19 as `52dea21`, and night mode, the monitor hover and the airfield in the next commit the same day. The speed test, the stutter fixes and `helm.js` were pushed on 2026-12-20. On 2026-12-19 the branch history was rewritten to drop the Claude co-author lines (old tip kept in the local branch `backup/before-clean`). If a push fails with HTTP 408, retry with `git -c http.version=HTTP/1.1 push`.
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
| 4 | Room atmosphere and web UI animation | Done 2026-12-19 (HUD revision, the paper-and-stencil UI revision, the diegetic and flat-plate revisions, real shelf props and picture lights, then night mode, monitor hover and the new airfield below); **waiting for the user's judgement** |
| 5 | Speed test | Started 2026-12-19: the phone speed test `/hangar?fps` is ready (`SpeedTest.jsx`, check tool `.shots/speedtest.cjs [phone]`); iPhone (speed test 6, 2026-12-20): 60 FPS by day, at night and on all 24 controls, no freezes. Left: a weaker Android phone and the real download size on Vercel |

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

**Flat caption plate (2026-12-19).** The user found cut edges and dirty fades in the captions (the scrim's hard foot showed while scrolling between stops) and asked for a clean flat surface, audited again with antislop. Done:
- **Wide screens:** the faded scrim (`.panel::before` with gradient and mask) is gone. Each caption is one flat ink plate (`rgb(24 22 21 / 0.92)`, width `min(28.5rem, 36vw)`), a 3 px red rule on top (the menu marker repeated), radius 4 px at the foot, no shadow, mask or blur. Hide text sits inside the plate.
- **Everywhere:** no shadow left on anything over the scene (the phone drawer and the tag label lost theirs).
- **Phone:** the pilot pad puts the slider and Take it apart in one row, so the Quadplane drawer is about 65% of the screen and fits whole; `.pin` lets a taller drawer grow upward instead of cutting its foot.
- **Checks:** see the Status note of this revision in the final report; sheets 19 and 20 in `assets-src/hangar/preview/web/`. Tools: `.shots/plate.cjs [phone]`, `.shots/drawer.cjs`.

**Monitor stands (2026-12-19).** The user found the three Dell stands on the control desk faulty up close: white specks on the base, a broken silver bevel, feet that made it float, and a black lead flattened into a kinked ribbon (all from decimating the Sketchfab model). Done:
- `assets-src/hangar/strip_stands.mjs` removes, from `props.glb`, the pieces that start on the desk top under each screen (base plate, its four feet, the loose bits that made the specks, the lead) and the column with its cap and hinge arms, which the decimation had left as one thin sheet so the screen seemed to float: 16 pieces and 305 triangles per monitor (915 in all). Only the monitor stays. `build.sh` runs it after `optimize.mjs`, so a rebuild gives the same result.
- `DeskStands.jsx` draws a clean stand: a base (rounded plate 0.288 × 0.368 m, 2 cm thick, flat on the desk top at y 0.758, on the old footprint so the baked shade still fits), a column (7 × 2.6 cm, rounded) rising from the back of the base to y 1.39, and a hinge block into the screen's back; and a round lead (tube r 3.6 mm through a smooth curve: out of the screen's back, down beside the column, behind the base, over the desk's back edge). Two meshes, two draw calls; colours follow `light.power`.
- Dev-only `window.__hangarClose = { pos, at, fov }` in `Scene.jsx` points the camera at one spot for checks (`.shots/desk.cjs`).
- **Checks:** 37 tests, eslint clean for the hangar code, `next build` passes; no console errors on dev or production (only the old `/_vercel/insights` 404); 135–165 FPS (orbit, contact, roam, moving at the desk) on the desktop GPU. Sheets 21 (before and after) and 22 (desk stop, desktop and 390×844) in `assets-src/hangar/preview/web/`.

**Phone layout: peek, open, chip (2026-12-19).** The user asked for a roomier phone view (390×844, 100dvh) without cutting the hangar or the quadplane: no "Drag to look around" pill, a short peek bar that opens in full or folds to a chip, the "N" off the sheet, Next not crowded, safe areas right. Done:
- **Packages checked, none installed:** Vaul (`/emilkowalski/vaul`, Radix Dialog drawer, snap points, `modal={false}`) and react-modal-sheet (`/temzasse/react-modal-sheet`, needs `motion`) were read through Context7. Both are one portaled drawer moved by dragging; here every stop's text sits in the scroll that drives the camera, so a drag sheet would fight that scroll (and react-modal-sheet would add `motion`). The three sizes are plain CSS plus two buttons.
- **The "N":** it is the Next.js dev tools badge, shown only by `npm run dev`. `devIndicators: false` in `next.config.mjs` hides it while idle; errors still show (docs: `next-config-js/devIndicators.md`).
- **Viewport:** `export const viewport = { viewportFit: "cover", themeColor: "#f3eee6" }` in `src/app/hangar/page.js` (before, `env(safe-area-inset-*)` was always 0 on iPhones); `.stage` is `100dvh`, `.pin` `100dvh`; the strip, the card and the dock pad by the safe areas.
- **Sheet:** store `peek` (default true). `SheetToggle.jsx` now renders More / Less (portrait only, `.grow`) and Hide text / Show text (`.fold`) in `.toggles`; `PlanGate.jsx` sets `data-peek`. Peek shows `.place` with `.step` (Back / Next) on its first row, the heading, `.role`, the `.lede` clamped to two lines and the toggles; open shows everything; More / Less applies to every stop until changed.
- **Camera:** `stopPose`/`walkPose` take a sheet mode (`"open"`, `"peek"`, `"fold"`; true/false still mean fold/open) and `FRAMES` holds one frame per mode and screen shape; `Scene.jsx` eases a weight per mode. Portrait frames keep 8% clear each side (`w` 0.84). Aircraft and quadplane stops: `tallFov` 56, `max` 5.8 / 6.3, quadplane `tall` width 2.6, so wings and tail stay in while it hovers.
- **Dock:** on portrait the drag hint is hidden (`.hint360`), the dock sits at the top right and only shows with a button (Reset view, Back to the tour, Stop).
- **Checks:** 37 tests, eslint clean for the hangar code, `next build` passes; `ui.cjs phone` (now also: starts on peek, More opens, Less returns) and `ui.cjs` all pass, `pilot.cjs` all pass; every phone stop measured in all three sizes (`.shots/sheet.cjs`): no overflow, not under the strip, foot on screen, no target under 44 px; production console only the old `/_vercel/insights` 404. Sheets 23 to 26 in `assets-src/hangar/preview/web/`.

**Phone sheet: peek, controls, details (2026-12-19).** The user found the quadplane drawer crowded (every pilot control at once, a thick Reset view box over the exploded aircraft) and asked for a thin default sheet, the controls split into tabs, and framing that keeps the exploded parts in. Done:
- **Views** (store `view`: `peek`, `controls`, `details`; `PlanGate` sets `data-view`): peek is the bay row with Back / Next, the heading and the toggles Controls (Quadplane only), Details and Hide text, 15–17% of a 390×844 screen. Controls shows the pilot pad only; Details shows the words and opens `details[data-more]` in place, without the controls. Leaving the Quadplane stop turns Controls back into peek (`HangarStage.jsx`).
- **Tabs** (`AircraftControls.jsx`, desktop too): Flight (pad, Up / Down, Turn 360°, Reset, hint) and Explode (Hover / Cruise slider, Take it apart / Put it back); `role="tablist"`, arrow keys switch, accent underline on a hairline.
- **Reset view** on portrait: a 44 px round-arrow icon button (`.reset`, name kept as hidden text) at the top right.
- **Camera:** a `controls` frame per screen shape; taken apart (`craft.apart`) the frame grows (`APART_GROW` w 0.45, h 0.62, up 0.28) and the camera may stand 0.9 m beyond `stop.max`.
- **Checks:** 37 tests, eslint clean for the hangar code, `next build` passes; `ui.cjs` (desktop) and `ui.cjs phone` all pass (peek, Details, Controls, Flight / Explode tabs, arrow keys, take apart and put back, leaving the stop returns to peek, credits in Details), `pilot.cjs` all pass, `swipe.cjs` shows Reset view 44 px at the top right only after a drag; `.shots/sheet.cjs` on dev and production: no overflow, nothing under the strip or off screen, no target under 44 px; production console only the old `/_vercel/insights` 404. Sheets 27 to 29 in `assets-src/hangar/preview/web/`.

**Case tabs, pegboard chips and the scroll glitch (2026-12-19).** The user asked for the Details walls of text to become tabs (with an optional `/details` route), the Toolbox stack not to be cut on phones (with category chips), and the glitch while scrolling up and down fixed. Done:
- **Scroll glitch, causes found** (recorded frame by frame with `.shots/scrollgl.cjs`): (1) every caption was `position: sticky` inside its section, so on the way to the next stop it scrolled up across the whole view (top 712 → −36 on 390×844) and the next one only arrived at the end; (2) the stop switched at exactly half way (`Math.round`), so a finger resting there flipped the caption, the menu and the aircraft's put-back; (3) the walk was measured with `window.innerHeight` and the pins were `100dvh`, which change when a phone's address bar slides; (4) `SheetToggle` re-scrolled the page instantly under Lenis's smooth scroll on every sheet change; (5) stopping the tour replay, or scrolling by keyboard, left Lenis's `scrollTo` animation running against the visitor. GSAP/ScrollTrigger and drei `<Html>` overlays were not involved (GSAP is not used on this page; the only `<Html>` is the toolbox tag label).
- **Fixes:** captions are `position: fixed` and only the current stop's shows (`[data-on]`, set in `HangarStage.jsx`; 0.3 s crossfade, the staggered line reveal now plays on each arrival); sections keep their scroll length with a `100svh` spacer (`.stop::before`) plus the 60svh wait; the walk is measured with a `100svh` probe; the stop changes past 60% and back below 40%; `resize()` no longer scrolls; `stopTour()` and scroll keys call `lenis.reset()`. Every stop change returns the sheet to peek, clears the board focus and closes opened notes.
- **Cases in tabs:** `cases.jsx` holds the quadplane and the three systems (Problem, My part, How it works / Result, Stack; quadplane: How it flies, Stack), rendered by `DetailTabs.jsx` (tablist, arrows, Home, End) in the captions and on the new `/details` page (paper, stencil bays, "See it in the hangar" to `/hangar#id`; the hangar now goes to a stop named in the address on load). Each case in the hangar links "Open as a page"; the desk's list adds "All three on one page".
- **Pegboard:** the toolbox stop frames the whole board (tags reach x 0.08–2.55, y 0.95–2.4): `at [1.31, 1.66]`, `size [2.75, 1.6]`, `tall [2.75, 1.55]`, `tallFov 76`, `max 4.6`. `StackChips.jsx` (store `focus`) shows Backend, UAV, Frontend (& mobile, hidden on phones but kept in the name) and Tools; a tap glides the camera to that quarter (`parts` in the stop, `walk.jump` with no lift), the same chip again or leaving the stop shows the whole board.
- **Checks:** 37 tests, eslint clean for the hangar code, `next build` passes (`/details` static); `ui.cjs` and `ui.cjs phone` all pass on dev and production (new: tabs show one answer, the case links to its page, chips focus and release, a new stop opens on peek, Email me stays on the Contact peek); `pilot.cjs` all pass; `hud.cjs` 145 / 165 / 149 FPS (orbit, contact, roam; it now opens the Explode tab first); `.shots/sheet.cjs` and `.shots/details.cjs`: no overflow, no target under 44 px, the four board corners inside the view and above the card in peek and Details, Details cards 45–54%, `/details` → hangar lands on the right stop; production console only the old `/_vercel/insights` 404. Sheets 30 to 33 in `assets-src/hangar/preview/web/`.
- **Left:** the desk overview on a phone still crops the outer two monitors (the camera cannot back further without entering the aircraft's wings).

**Real shelf props and picture lights (2026-12-19).** The user found the boxes under the logbook, the boxes and black blocks under the toolbox, and the two picture lights on The Wall too primitive, and asked for varied real models (CC0 / CC BY, game-ready), grounded, PBR, 60 FPS, with sources reported. The user downloaded the four Sketchfab picks into their Downloads folder; they are copied into the git-ignored `assets-src/downloads/`. Done:
- **Under the logbook:** a Pelican-style hard case (Sketchfab "Pelican Case Game Ready", polbrainstorm, CC BY 4.0) and a blue Euro stacking tote 600 x 400 x 230 mm (danielrosehill, CC BY 4.0). The four home-made parts boxes on the bench's lower shelf are gone (`build_hangar.py`; `crate()` stays for the rack and the door).
- **Under the pegboard:** Poly Haven Metal Toolbox (CC0, open), the same Euro tote at the 400 x 300 size, one ammo can at the front edge turned so its handle and latch show, the 4S LiPo lying before it, and a three-drawer Organizer (Tomations, CC BY 4.0). A row of ammo cans still read as black blocks in the shelf's shade, and Poly Haven's red crate breaks into slivers when thinned, so neither was kept.
- **The Wall:** the drawn brass arm and bar are replaced by Sketchfab "Wall Light" (jeffbas, CC BY 4.0): wall plate, swan-neck arm and hood. `assets-src/hangar/picture_light.mjs` turns the download into `public/models/picture-light.glb` (two parts, `Lamp` 1,434 and `Bulb` 8 triangles, meshopt, 15 KB). `Awards.jsx` hangs one over each frame of the top row only (the rows are 8 cm apart, so a lamp on the bottom row would sit on the top row's frame); the bulb and its light pool follow `light.power` (the site has no day/night mode).
- **Bug fixed in `props.py`:** a material with a plain colour had all its faces on one point of its atlas tile, so they covered no pixel and the bake filled the tile from its neighbour; the tote came out black, and black albedo also made its baked light 0. Those tiles are now 8 px and painted by hand with the material's colour (`_specks`). Other plain parts (mostly at the desk) now show their real colour too: the desk area's mean albedo went from 67 to 74.
- **Sizes:** props.glb 789 KB to 930 KB (566 KB to 672 KB as served compressed), plus picture-light.glb 15 KB (9 KB). Props 50.6k to about 65.5k triangles. This is above the 2 MB budget's earlier total by about 115 KB compressed.
- **Checks:** 37 tests, eslint clean for the hangar code, `next build` passes; `hud.cjs` 60 FPS for orbit, contact and roam; `ui.cjs` and `ui.cjs phone` all pass on dev, `ui.cjs` all pass on production, whose console has only the old `/_vercel/insights` 404. Tools: `.shots/close.cjs <wall|logbook|bench> [tag] [phone]` (close-ups through `__hangarClose`), `.shots/stops.cjs` (stops as a visitor sees them, `STOPS=` to pick), `.shots/probe_props.mjs` (baked light and atlas colour per area). Sheets 34 to 37 in `assets-src/hangar/preview/web/`.

**Night mode, monitor hover and the airfield (2026-12-19).** The user asked for a "Hangar Malam" switch that changes the 3D scene and the UI together, plus the two items left in step 4, choosing the best options without stopping. Done:
- **Night light is a second bake**, not a filter (`night_rig()` in `build_hangar.py`):
  - moon as the sun: energy 0.3, (0.60, 0.70, 1.0), elevation 30°, azimuth 118°;
  - window light 2.0 and cold; ceiling lamps off, fill 0.1;
  - warm downward "Bay" spots (80 W, 72°) under each pendant, plus spots over the cart, the desk and the back wall;
  - desk lamp 120 W; each monitor an area light;
  - sky (0.010, 0.016, 0.036).
- **Night maps and files:**
  - It writes `light-night.avif` (2048) and `light-night-open.avif` (1024).
  - The props get a "Night" vertex colour. `optimize.mjs` splits it into a lamp share and a moon share, and `night_split.mjs` moves both into `public/models/props-night.bin` (2 bytes per vertex, 146 KB, 77 KB gzipped). This keeps props.glb at its old size.
  - Night median light 0.17 against 0.45 by day.
  - All night files load only the first time Night is turned on (`Hangar.jsx`, `Props.jsx`); the loading screen waits for them when the visitor arrives at night.
- **Night in the shaders (`light.js`):**
  - `light.night` eases 0 to 1 over 1.2 s (one step with reduced motion);
  - night light × `NIGHT_GAIN` 0.64 plus a small cold `NIGHT_LIFT`, so no shade goes dead black;
  - printed things (pages, labels, stickers, tags, the monitor stands) dim by `shade()`, so the logbook's grey lines stay readable on the darker paper;
  - the room's PMREM is photographed again once the change settles;
  - aircraft key and rim lights turn cool; dust is off at night; the picture lights and their pools are a little stronger;
  - background, fog and exposure (0.66) follow in `Scene.jsx` (`NightAir`).
- **Switch:**
  - "Night" (a crescent) after 360° view in the strip, `role="switch"`, so the menu marker stays on the current place; on a phone it is the seventh cell.
  - Saved as `hangar-night` in localStorage. `NIGHT_SCRIPT` (`night.js`, inline in `page.js`) sets `html[data-night]` and the theme-color before the first paint, so there is no flash.
  - The light version shows `public/images/hangar-poster-night.jpg` (`poster.cjs night`).
- **UI at night (`hangar.module.css`, `DESIGN.md`):**
  - strip `rgb(21 23 28 / 0.92)` with text `#ece6dc` and muted `#b4ada4`;
  - plates, drawer and dock in a cooler ink `rgb(17 19 24 / 0.92)`;
  - the same accent `#f0a3a8`.
  - Contrast at the weakest point: 14.4, 6.3, 7.0 and 9.9:1.
- **Monitor hover (`Hangar.jsx`, `ScreenLinks.jsx`):**
  - Pointing at a desk screen, or at its name in the desk's Details (also by keyboard focus), sets store `screen`.
  - The screen eases from 1.2 to 1.85 and a red rule shows on its top edge: the menu's "you are here" mark.
  - Its light falls on the desk as an additive pool and edges the monitor, more at night.
  - A screen pointed at in the hangar marks its name in the caption (`data-hot`).
  - Dev-only `window.__hangarScreen(id)` for checks.
- **Airfield (`Outside.jsx`, rewritten; `assets-src/outside/prepare.mjs`):**
  - **Sky:** a 200° × 40° band cut from Poly Haven panoramas (Bloem Field Sunrise by day, Kloppenheim 02 at night, CC0), with the sun or moon glow placed away from the door axis, over a plain dome in the band's own colours.
  - **Ground:** one shader over a 140 m disc, built from three CC0 scans at 512 px:
    - a pale grey concrete apron with 5 m joints (the stained scan is kept for grain only);
    - an asphalt taxiway and runway with drawn markings: lead line, edge lines, holding position, stand bar, runway sides, centre dashes, piano keys;
    - grass with worn shoulders;
    - fog to the horizon haze.
  - **At night:** moonlight, two apron floods on the hangar front and the door's spill; white runway and blue taxiway edge lights as points.
  - **Size:** about 400 KB, loaded only near the end of the tour or in free roam. Credits are on the site and in `docs/asset-credits.md`.
- **Checks:**
  - 37 tests pass, eslint is clean for the hangar code and `next build` passes.
  - `ui.cjs` and `ui.cjs phone` all pass on dev and production.
  - New `.shots/nightui.cjs [phone]` all pass: the switch is 44 px or more, saved, no flash after a reload, Space toggles it, the scene reaches night and day, the desk links mark and clear, focus works, the night poster shows in the light version.
  - `pilot.cjs` all pass.
  - `hud.cjs` and `NIGHT=1 hud.cjs`: 60 FPS for orbit, contact and roam.
  - Production console: only the old `/_vercel/insights` 404.
  - Sheets 38 to 42 in `assets-src/hangar/preview/web/` (day vs night on desktop and phone, monitor hover, the door, the posters). Tools: `.shots/night.cjs`, `hover.cjs`, `door.cjs`.
- **Not done:** FPS at night on a real phone is not measured. The departures board keeps its own light at night, being a lit sign.

**Step 5, phone speed test (2026-12-19).** `/hangar?fps` shows a panel (`SpeedTest.jsx`, store `probe`): Mulai tes measures the screen's refresh rate, then plays the tour by day and again at night (it waits for the night light to load and settle), while `FrameLog` in the canvas notes every frame really drawn (gaps over 250 ms are pauses of the sleeping canvas and are left out). The report lists, per stop and in total: average FPS, the 5% low, the worst frame and frames over 34 ms, plus device, GPU, screen, memory, reduced motion, start and end quality and DPR, and every change SpeedWatch made. Salin hasil copies it (falls back to select and copy on plain http). Touching the screen stops the tour and the test says so; the visitor's Night choice is put back afterwards. Headless check on the PC (dev, Intel Iris Xe, 390x844): about 42 FPS day and 44 at night, no errors. Ways to open it on the phone: the Vercel preview of the pushed branch (needs a Vercel login, since the previews are protected), or `npx next start -p 3101 -H 0.0.0.0` and `http://<PC IP>:3101/hangar?fps` on the same Wi-Fi (plain http: the browser does not report memory there, so a small phone may start in high instead of low quality).

**First phone result and what it showed (2026-12-20).** The user ran the test on an iPhone (iOS 17.4, 393x659, 60 Hz, over Wi-Fi): 41 FPS by day, 43 at night, no quality drop. Those totals are **not** the phone's speed: the test mixed moving frames with the ambient ones that `pace.js` holds back on purpose, and the PC gave the same numbers. Found and fixed:
- **Ambient frames ran at 20 FPS, not 30,** on a 60 Hz screen (15 in power saving): the 33 ms timer always ended just after the refresh it aimed at. `pace.js` now ends 12 ms early: 30 at 60 Hz, about 40 on faster screens (`pace.test.js`).
- **A freeze of about 0.5 s on a first visit** when the door opened, and 0.15 s on the way to The Wall: shaders were compiled in the frame that first showed them. `warm.js` (`useWarm`, `upload`) prepares them earlier, including the ones for the floor's reflection, and sends the airfield's textures one per frame; they are now loaded as bitmaps. After: no gap over 60 ms. Check: `COLD=1 PORT=3101 node .shots/stalls.cjs phone` (COLD makes the driver compile everything anew).
- **Speed test 2** (`speed.js`, `speed.test.js`; the report starts with `HANGAR SPEED TEST 2`): FPS per stop counts only frames while the camera moves; ambient frames and page freezes over 100 ms have their own lines, and the canvas's sleep is left out.
- **Checks:** 42 tests, eslint clean, `next build` passes, `ui.cjs` and `ui.cjs phone` all pass on production; on the PC (Iris Xe, 165 Hz, phone size) 146 FPS by day, 139 at night, no freezes.
- **Second iPhone run (2026-12-20, same phone, refresh ~59 Hz): target met.** Camera moving: 57 FPS by day (5% low 48, worst frame 83 ms at the toolbox, 38 of 938 frames over 25 ms), 58 at night (5% low 56, worst 50 ms, 27 of 1021). Ambient 30 FPS, no freeze over 100 ms, quality stayed high at DPR 1.5. The phone had opened the page before, so its shaders may have been cached.
- **Left in step 5:** a mid-range or older Android (the weaker case), and the real download size from Vercel (does it compress the .glb and .bin files?), which needs a push.

**Stutter at 01 Aircraft (2026-12-20).** The user still felt stutter on the phone and the laptop while the corner showed 161 fps. That number was stale: it only updated while the camera moved. Measured moment by moment with `.shots/moments.cjs [phone] [tag]` (`RATE=1|4` slows the processor at phone size, `COLD=1` defeats the driver's shader cache, `PORT`), `.shots/cost.cjs`, `.shots/trace.cjs` and `.shots/swipecheck.cjs`. Causes and fixes:
- **Hover and flying were held at 30 FPS** (the old "ambient" rule) beside a scroll at 60 to 165. The aircraft now asks for full rate; only the fan and dust stay at 30. This replaces the "at most 30 FPS when not scrolling" budget for the aircraft.
- **Uneven frames on fast screens** (6, 12, 18, 24 ms by turns at 165 Hz). `pace.js` (`pacer`, installed by `Pace` in `Scene.jsx` over the canvas's `invalidate`) draws every nth refresh: 60 at 60 and 120 Hz, 72 at 144, 82 at 165. The refresh is read several times, the quickest reading counts.
- **Laptop short of pixels:** `Pace` watches late frames, hover included (over 15% late in two windows of 60, from 4 s after loading), and `giveUp()` in `pace.js` picks what goes: first the rate, evenly (82 to 55 at 165 Hz, 72 to 48 at 144; never at 60, 90 or 120 Hz), then the pixel ratio but not below 1.5, and only under 40 FPS the reflection and then the rest. **Corrected the same day:** the first version capped the start at 2 million pixels and gave up sharpness first; the user noticed the picture was less HD, and it had indeed sunk from 1.59 to 1.0 with the reflection off within 24 s. Check: `.shots/sharp.cjs [tag] [phone]`.
- **Every Night switch froze the page (about 0.86 s with a cold shader cache):** a new PMREMGenerator compiled its shaders each time. It is kept now (`room.js`). The night maps and the props' atlas come as bitmaps, uploaded one per frame, and the props show only once prepared (`warm.js`: `picture`, `upload`, `prepare`).
- **The reflection drew the whole hangar twice in every frame:** now every second frame while the camera moves, about ten times a second while it rests. Draw calls per hover frame: 117 to 75.
- **Finger scrolling:** scroll positions arrive every 20 to 30 ms, unevenly; the camera now glides after them (`GLIDE` in `HangarStage.jsx`). Lenis already did this for the wheel.
- **Looked at and cleared:** React renders (0 while hovering, scrolling and over the monitors), raycasting, shadow map, GSAP and postprocessing (not used), leaks (textures, buffers, programs and script memory the same after 1, 2 and 3 round trips with Night).
- **After the sharpness correction** (production, processor held at 24% by Windows): pixel ratio stays 1.75 on the laptop and 1.5 at phone size, hover 49 and 52 FPS, the other moments 45 to 77, worst frame 67 and 85 ms, first Night 55 and 66 ms.
- **Old (last push) against the first version (its laptop figures were helped by the lower sharpness), same PC, back to back:** laptop 1273x620 at 2x: hover 25 to 73 FPS, take it apart 25 to 67, scroll to Quadplane 47 to 64, first Night worst frame 382 to 43 ms; with the processor at normal speed every moment held 82 with 12 to 13 ms frames. Phone size, not slowed: hover 24 to 77, scroll to Quadplane 34 to 68 (worst 394 to 36 ms), first Night worst 170 to 18 ms. Runs slowed 4x swing too much with the PC's own processor speed (Windows drops it to about 20% when hot) to be quoted.
- **Checks:** 54 tests, eslint clean for the hangar code, `next build` passes, `ui.cjs` and `ui.cjs phone` on production, `pilot.cjs` and `nightui.cjs` on dev all pass. The phone test now starts its report with `HANGAR SPEED TEST 3` and counts hover as motion. **Waiting for the user's feel on the iPhone and the laptop.**

**Speed test 4: every control (2026-12-20).** The user asked for the phone test to cover the controls too. `/hangar?fps` now plays the tour by day, works 20 controls (`drive.js`: scroll, menu jumps, the pilot pad, 360, Reset, rotor tilt, take apart and put back, drag and Reset view, text panel, Night on and off, screens, case tabs, tool groups and tags, takeoff and back, free roam), then plays the tour at night: about 3 minutes. It presses the page's own buttons, reports FPS per control and names any control that did not do its work. A touch, or the phone locking, stops it with the reason. The finger scroll is only imitated. On the PC at phone size (production): no control failed, no freeze over 100 ms, 81 FPS by day, 53 for the controls and at night (the rate had relaxed to 55 by then), worst 82 ms in free roam. Checks: `.shots/speedtest.cjs phone`, `.shots/touchguard.cjs`. **Waiting for the iPhone run.**

**iPhone run of speed test 4, and three faults it exposed (2026-12-20).** 52 FPS by day, 57 for the controls, 54 at night, no freezes, but six controls did not respond and some places read 29 to 30 FPS. Reproduced on the PC with an imitated iPhone (`.shots/iphone-shim.js`: whole-pixel scrolling, 55 Hz, a clock that stands still between frames; `.shots/speedtest.cjs iphone`). Fixed, each with a test that failed first:
- **The aircraft ignored the pad and the drag after a jump to its stop** (menu, Next): Safari's scroll position ended up to a pixel short, so the walk stood at 99.9% of the way. `locate()` now counts the last 2 px as arrived (`NEAR`).
- **The fan's and dust's frames counted as late movement on a 60 Hz phone:** the low readings at the logbook and toolbox, and worse, `Pace` took the reflection and sharpness away from a visitor who was only reading. `pace.js` marks those frames (`ambient`).
- **Finger scrolling was drawn at half rate wherever the aircraft was not flying** (30 FPS at 60 Hz, 55 instead of 82 at 165 Hz): the glide's ask came just ahead of the drawing that used it up. `pacer.drew` now plans the next frame. Check: `.shots/scrolltrace.cjs` (29 skipped frames before, 3 after).
- The "screens" step failed only on the iPhone and passes there since these fixes; its exact cause was not found. (An empty offsetX in Safari was suspected and ruled out: the report shows it filled in.)
- The report now starts with `HANGAR SPEED TEST 5`. Imitated iPhone: every control responds, 54 to 55 FPS throughout (its ceiling is 55), no quality drop. 58 tests.
- **iPhone run of speed test 5 (2026-12-20, iOS 17.4, ~59 Hz): target met.** 60 FPS by day, for the controls and at night (5% low 59), all 20 controls respond, no freeze over 100 ms, quality high at DPR 1.5 from start to end. Worst frame 64 ms, at the first Night; 11 of 7486 frames over 25 ms.

**Who has the helm: scroll or finger (2026-12-20).** The user asked that the quadplane and the view answer wherever the scroll stopped (half a scroll, or Next on the iPhone), with no camera running about. Real touches (`.shots/helm.cjs [iphone|phone|laptop]`) failed 11 checks before. Causes: the Quadplane caption and its pad show from 60% of the way in to 60% of the way out, but the aircraft and the orbit answered only when the page rested exactly in the stop; and a finger put down during a Next hop left the page 9 px short, so the 2 px tolerance (`NEAR`) could not be the answer. Now:
- **Active stop:** the latched stop (store `stop`, `latch()` in `layout.js`: 60% on, 40% back) decides what may be controlled, not the pixel.
- **`helm.js`:** a press on the pad or a drag on the scene calls `take()`. It stops Lenis, the hop, the glide, the takeoff's snap and the replayed tour, puts a page left partway to rest inside that stop (`resting()`, 4 px in from the edges, so it is never back on the way to a neighbour) and lets the camera glide there once (0.9 s). Until `letGo()` the scroll moves nothing (`walk.held`); a page carried off by momentum is put back. A drag during a Next hop rests at the stop it was going to.
- **Nothing overrides a held button:** stop changes, home flights and landings wait. A hold ends by itself on blur, lost capture, and Take it apart (before, it would have flown on after Put it back). The aircraft obeys from half its lift instead of 95%.
- **Touch:** pad `touch-action: none`, scene `pan-y` (free roam `none`), other controls `manipulation`, slider `pan-y`; no selection, callout or grey flash on the scene; once a drag turns the view its `touchmove` is cancelled so Safari cannot start scrolling; the wheel is stopped while something is held.
- **Phone test:** now `HANGAR SPEED TEST 6`, with four more controls: half in, half out, half view, and Next then fly.
- **Checks:** 60 tests, eslint, `next build`; `helm.cjs` all pass for the three sizes; `.shots/helmcam.cjs` (one straight glide, largest step 14 px a frame; page thrown away, app left, taken apart while holding); `.shots/helmkeys.cjs` (Enter on the pad); `ui.cjs` and `ui.cjs phone` on production, `pilot.cjs`, `pilot.cjs calm`, `nightui.cjs` all pass; imitated iPhone: 24 of 24 controls respond at 55 FPS, its ceiling. Sheet 43.
- **iPhone run of speed test 6 (2026-12-20, iOS 17.4, ~59 Hz):** all 24 controls respond, the four half-scroll and Next ones included; 60 FPS by day, for the controls and at night; 14 of 8890 frames over 25 ms, worst 68 ms at the first Night; no freeze over 100 ms; quality high at DPR 1.5 throughout. The user's own feel with a finger is still to come.

After step 5: final page design, `/projects` page, removal of the old site, and cleanup of unused images and packages.

Questions still open with the user:
- Are the six landing legs and the servo positions right? (aileron servo under the wing, ruddervator servo on the inner face)
- Still needed from the user: FPS on a weaker Android phone (iPhone done), screenshots of AI GCS, Akasha and HRIS (dummy data, company permission) for the three monitors, and answers to `[CEK]` in `docs/naskah-hanggar.md`.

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
- Ambient animation only in visible zones, stopped when the tab is hidden. The fan and dust run at about 30 FPS; a flying aircraft runs at the full paced rate (48 to 82, `pace.js`) since 2026-12-20. Dust and reflection are off in low quality.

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
| `Props.jsx`, `Ambient.jsx`, `pace.js`, `support.js` | Scanned props; fan and dust; even frame pacing and the 30 FPS ambient timer; browser checks for the light version |
| `warm.js`, `calm.js`, `SpeedTest.jsx`, `drive.js`, `speed.js` | Shaders and textures prepared before they show; the shared reduced-motion check; the phone speed test (`/hangar?fps`), its controls part and its sums |
| `helm.js` | Who steers: the page's scroll, or a finger on the pad or the scene |
| `night.js`, `ScreenLinks.jsx` | Night switch storage and the no-flash script; the desk's links synced with the screens |
| `Board.jsx`, `logos.js`, `Awards.jsx`, `EndActions.jsx`, `SheetToggle.jsx`, `Diegetic.jsx`, `cases.jsx`, `DetailTabs.jsx`, `StackChips.jsx` | Toolbox tags; the case texts and their tabs (also on `/details`); the pegboard group chips; their logo paths; the award wall; the last stop's ways out; the Hide text button; the cart plate, bay floor marking and departures board; `DeskStands.jsx`: the monitor bases and leads |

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
