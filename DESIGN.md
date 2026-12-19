# Design direction: the hangar page (`/hangar`)

Source: the owner's briefs of 2026-12-19 ("diegetic UI, editorial hangar chrome, flat strip, stencil-inspired, hairline, no red glow, no thick pills, mobile first"; then "full-bleed, no split screen"; then "no large white feathered blur, detail goes into the hangar, one thin directional scrim with Hide text everywhere") and the decisions in `docs/redesign-handoff.md`. antislop runs as the filter on top of this file.

Design Read: a 3D portfolio walk-through for recruiters in backend and UAV work, in the language of hangar signage (painted bay numbers, floor stripes, printed work sheets), dial **ENERGY 2 / RHYTHM 2 / MOTION 2**.

## Identity

- **The hangar carries the detail.** Information that belongs to an object sits on it, drawn on canvases in `signs.js`:
  - Aircraft: the identity plate on the cart's front rail and the stencilled `01 QUADPLANE BAY` on the floor (`Diegetic.jsx`);
  - Control Desk: each monitor shows the project, "My part" and its stack;
  - Logbook: the open logbook on the workbench (experience and education);
  - Toolbox: the tags on the pegboard;
  - Wall: the award shadow boxes and photos;
  - Contact: the departures board beside the door ("open to" rows).
- **The caption only explains and navigates:** bay and place, heading, a line or two, the main action, Back / Next. The rest folds into "Details" (it stays in the page for screen readers, search and the light version).
- **Identity motif:** stencilled bay numbers in Big Shoulders Stencil, the way hangar bays and floor zones are painted. They appear in the menu, above each caption's heading and on the bay floor, and nowhere else.
- **The hangar is the page:** the 3D view always fills the whole screen. No solid column, white wash, boxes, glass, glow or corner brackets.

## Palette (2 cores + 1 accent, each in its light and dark use)

| Role | Value | Where and why |
|---|---|---|
| Paper | `#f3eee6` | The top strip (printed chrome, the colour of the hangar's own walls) and the text on dark |
| Ink | `#1d1b1a`, muted `#5c5552`; as a surface `rgb(18–29 / 0.8–0.94)` | Text on the strip; everything that sits over the scene (caption scrim, phone drawer, folded label, dock, tag label) is ink, so it is calm on the eyes and never glares |
| Text on ink | `#f3eee6`, muted `#d9d1c5` | 9.3:1 and 7.1:1 on the scrim at its weakest (over the brightest wall) |
| Accent: hangar red | `#8d2a31`; on ink `#f0a3a8` | The maroon of the steel frames, floor circle and team cases. Menu marker, bay numbers, the one primary action per stop, "Details". `#f0a3a8` is the same red lightened for dark grounds: 5.4:1 on the scrim |

## Type

- **Poppins** for everything readable: it is the site's existing face, and the CV and the old pages already use it.
- **Big Shoulders Stencil** (700) for bay numbers only: hangar markings are stencilled. Never used for running text.
- No monospace and no wide-tracked uppercase labels in the page. Inside the hangar, printed signage (MY PART, DEPARTURES, the bay floor) is set the way real signage is.

## Shape and depth

- Radius 4 px on controls (stamped metal placards); 12 px only on the top of the phone drawer, which is a physical affordance (a sheet that slides up).
- Shadow only on two things that really lift off the scene: the phone drawer and the tag label.
- Glass: none. Glow: none. Blur: none.

## Layout states

- **Wide (aspect ≥ 1.05):** full-bleed view. The caption keeps to the lower left (`min(26rem, 32vw)`) on one directional scrim: ink from the screen's left edge and foot, 0.8 under every word, fading out right and up over a long ease, only as tall as the caption. The camera frames the subject to the right of it with a margin, and in the middle when the text is folded away. An open "Details" scrolls inside the caption, never under the top strip.
- **Portrait:** full-bleed view with an ink drawer from the foot of the screen, as short as the caption; "Hide text" folds it to a one-line label (bay, title, Show text) so the whole hangar can be seen and turned; the camera reframes when it folds. The menu becomes an equal-width strip of five places plus the 360° view, each at least 48 px tall.
- **Folded (any screen):** the same ink label at the foot; the choice holds from stop to stop.

## Motion (dial 2)

- The camera travels between stops on scroll; the menu marker slides to the current place (shows where you are). Lines of a stop come in once, in reading order, the first time it shows (guides the eye down the text). Nothing loops; everything respects reduced motion.
