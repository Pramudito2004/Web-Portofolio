# Design direction: the hangar page (`/hangar`)

Source: the owner's briefs of 2026-12-19 ("diegetic UI, editorial hangar chrome, flat strip, stencil-inspired, hairline, no red glow, no thick pills, mobile first"; then "full-bleed, no split screen"; then "no large white feathered blur, detail goes into the hangar, one thin directional scrim with Hide text everywhere"; then "no cut edges, fades or dirty shadows in the cards: a clean flat surface") and the decisions in `docs/redesign-handoff.md`. antislop runs as the filter on top of this file.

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
| Ink | `#1d1b1a`, muted `#5c5552`; as a surface `rgb(18–29 / 0.8–0.94)` | Text on the strip; everything that sits over the scene (caption plate, phone drawer, folded label, dock, tag label) is ink, so it is calm on the eyes and never glares |
| Text on ink | `#f3eee6`, muted `#d9d1c5` | 9.5:1 for muted text on the plate at its weakest (0.92 ink over the brightest wall) |
| Accent: hangar red | `#8d2a31`; on ink `#f0a3a8` | The maroon of the steel frames, floor circle and team cases. Menu marker, bay numbers, the one primary action per stop, "Details". `#f0a3a8` is the same red lightened for dark grounds: 7.2:1 on the plate. On wide screens a 3 px red rule tops the caption plate: the menu's "you are here" marker, repeated |

## Night (the hangar after dark)

The "Night" switch in the strip (a crescent; `role="switch"`, remembered in `localStorage` as `hangar-night`, set before the first paint so nothing flashes) turns the whole hangar and its chrome to night together. Night is a real second light bake, not a dark filter: thin cold moonlight through the high windows and the door, warm downward bay lights over the cart, the desk, the bench and the wall, the desk lamp, the monitors throwing their own light. No bloom and no black holes: the darkest tenth of the room keeps detail.

| Role | Day | Night | Why |
|---|---|---|---|
| Strip | paper `#f3eee6`, ink text | ink `rgb(21 23 28 / 0.92)`, text `#ece6dc`, muted `#b4ada4` | A paper strip would glare in a dark room; the same strip in ink keeps its place and its hairline |
| Caption plate, drawer, dock | ink 0.92 | a cooler ink `rgb(17 19 24 / 0.92)` | Matches the moonlit room instead of the warm afternoon |
| Accent | `#8d2a31`, on ink `#f0a3a8` | `#f0a3a8`; the plate's rule `#b8444d` | One red in both; no new colour |

Contrast at night, measured at the weakest point (0.92 ink over the brightest part of the scene): `#ece6dc` 14.4:1 on the strip, muted `#b4ada4` 6.3:1, `#f0a3a8` 7.0:1, `#d9d1c5` 9.9:1. Day stays as before (`#5c5552` 6.3:1, `#8d2a31` 7.3:1 on paper).

## Type

- **Poppins** for everything readable: it is the site's existing face, and the CV and the old pages already use it.
- **Big Shoulders Stencil** (700) for bay numbers only: hangar markings are stencilled. Never used for running text.
- No monospace and no wide-tracked uppercase labels in the page. Inside the hangar, printed signage (MY PART, DEPARTURES, the bay floor) is set the way real signage is.

## Shape and depth

- Radius 4 px on controls (stamped metal placards); 12 px only on the top of the phone drawer, which is a physical affordance (a sheet that slides up).
- No shadow, fade, mask, glow or blur on anything over the scene. Every surface is flat ink with clean edges, so nothing looks cut or smudged while the page scrolls.
- Glass: none. Glow: none. Blur: none.

## Layout states

- **Wide (aspect ≥ 1.05):** full-bleed view. The caption keeps to the lower left on one flat ink plate (`min(28.5rem, 36vw)`, 0.92, square top with the red rule, 4 px at the foot), sized to its words; no fade, so it moves as one clean piece between stops. The camera frames the subject to the right of it with a margin, and in the middle when the text is folded away. An open "Details" scrolls inside the caption, never under the top strip.
- **Portrait (390×844 and up):** the 3D view fills the visible screen (`100dvh`, `viewport-fit=cover`; the strip and the card keep clear of the notch and the home bar with `env(safe-area-inset-*)`). The text is an ink card floating 8 px above the foot, in four views: **peek** (default at every stop, 15–22%: bay and place with Back / Next, the heading, then Controls, Details and Hide text; the Toolbox adds its four group chips, the Contact stop keeps Email me and the CV), **controls** (Quadplane only: the pilot pad in two tabs, Flight and Explode), **details** (the case in tabs, one answer at a time, each tab body at most 20svh and scrolling inside it; 45–54%) and **folded** (a chip, 6%). Moving to another stop always returns to peek, so an opened case never follows the visitor. The camera has a frame for each view; taken apart, the aircraft gets 0.9 m more room; the pegboard is framed whole (all four groups, a 76° lens on portrait). Reset view is a 44 px round-arrow button at the top right once the view has turned. The menu becomes an equal-width strip of five places plus the 360° view, each at least 48 px tall.
- **Cases** (`cases.jsx`, `DetailTabs.jsx`): Problem, My part, How it works or Result, Stack: the questions a reader asks, named for what they hold (no invented "Architecture" where there is none to show). The same tabs on paper at `/details`, each case with "See it in the hangar" back to its own stop (`/hangar#id`).
- **Folded (any screen):** the same ink label at the foot; the choice holds from stop to stop.

## Motion (dial 2)

- Captions do not travel: they stand still over the scene and only the current stop's shows, fading in where the last one fades out (0.3 s), switching past 60% of the way to the next stop and back below 40% so a resting finger cannot flip them. The camera travels between stops on scroll; the menu marker slides to the current place (shows where you are). Lines of a stop come in once, in reading order, the first time it shows (guides the eye down the text). Nothing loops; everything respects reduced motion.
