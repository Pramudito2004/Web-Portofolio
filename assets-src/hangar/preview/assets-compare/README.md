# Prop asset trial: sources and licenses

Blender previews comparing the current hangar props ("SEBELUM", before) with photoscanned props ("SESUDAH", after). Nothing here is on the website yet. Rendered in Cycles (192 samples, interior lamps only, door shut).

- `banding-<camera>.jpg`: before and after, side by side, for each camera.
- `closeup-pbr.jpg`: material close-ups.
- `contact-shadow.jpg`: props resting on surfaces.

The raw Sketchfab files are in `assets-src/downloads/` (git-ignored, about 230 MB, mostly the monitor's textures).

## Assets used in the "after" renders

All are from [Poly Haven](https://polyhaven.com) under **CC0** (public domain). No attribution is required; the authors are listed as a courtesy.

| Asset (Poly Haven id) | Authors | Triangles (source) | Use |
|---|---|---|---|
| worn_metal_rack | Luca B | 6,372 | Storage rack |
| cardboard_box_01 | Rahul Chaudhary | 16,952 | Boxes on the rack |
| plastic_crate_02 | Fabi_G | 5,840 | Orange crate |
| industrial_pastic_container | Galo Benivegna | 7,118 | Blue tote |
| plastic_container | PierreB3D | 4,070 | Black and red storage boxes |
| plastic_jerrycan | Ulan Cabanilla | 7,348 | Jerrycan by the rack |
| power_box_01 | Rico Cilliers, Yann Kervran | 21,272 | Wall breaker box |
| fire_alarm | Slinc | 2,705 | Wall alarm by the door |
| bench_vice_01 | Yann Kervran, Antanas Kep | 2,864 | Workbench vice |
| combination_wrench | BKS | 1,986 | Bench tool |
| pliers | PierreB3D | 4,540 | Bench tool |
| screwdriver | PierreB3D | 3,412 | Bench tool |
| measuring_tape_01 | Kuutti Siitonen | 2,868 | Bench tool |
| lubricant_spray | James Ray Cock | 5,476 | Spray can on the bench |
| metal_stool_02 | Ulan Cabanilla | 6,532 | Control desk stool |
| clipboard | ProgrammerOnCoffee | 6,176 | Control desk |
| office_notepads | Ulan Cabanilla | 666 | Control desk |
| metal_tool_chest | Yann Kervran, John Hutcheson | 14,576 | Tool chest by the door |
| hand_truck | Mutanzom3D | 13,220 | By the door |
| plastic_crate_03 | Pacific Penguin | 21,740 | Red crates in the door corner (replace the green-lid box) |
| ammo_box | DanKit | 4,382 | Ammo cans under the workbench (replace the carton) |
| desk_lamp_arm_01 | Yann Kervran, Kuutti Siitonen | 24,102 | Arm lamp at the end of the control desk |
| tool_cart | Savva Zakharov | 29,394 | Green tool cart right of the workbench |
| modular_electric_cables (pieces: cable_box_3way, cable_plug_4x, cable_plug_covered, cable_straight_short, cable_lightswitch_double) | Kuutti Siitonen | about 7,000 for the pieces used | Junction box, outlets above the bench, light switch by the door |

From Sketchfab, downloaded by the user (CC-BY 4.0: the author must be credited on the site):

| Asset | Author | Triangles | Use |
|---|---|---|---|
| [Dell P2314H 23" LED Monitor](https://sketchfab.com/3d-models/dell-p2314h-23-led-monitor-bb9d6552c2604ef19fa3d879ca6642e7) | dub (dub12) | 12,133 | The three control-desk monitors, scaled so the panel fills each `Screen_*` anchor; the stand drops to the desk. The built-in desktop picture is covered by the screenshot plane. |
| [Mechanical keyboard](https://sketchfab.com/3d-models/mechanical-keyboard-1ba4055c33674567b51b783701ed05ce) | FelikinRuslan | 8,410 without its lead | Both control-desk keyboards; our own leads run to the back |
| [Office PC](https://sketchfab.com/3d-models/office-pc-69188a48a0b04b18aa015719b0551eaa) | fluffyw0lf | 1,700 | Tower under the control desk |
| [Drone_Lipo_battery_4s](https://sketchfab.com/3d-models/drone-lipo-battery-4s-2279697ec4b44d75813fd365d96a4e07) | 3dArenaRaj | 7,420 without its studio backdrop | LiPo on the workbench |
| [Lipo Battery Safe Bag](https://sketchfab.com/3d-models/lipo-battery-safe-bag-f5356b9d5d2c4b318b403065b5f1e1cc) | kimgd247 | 17,072 | LiPo bag on the workbench |

Surface scans (CC0, Poly Haven), used as variation, roughness and relief on top of the existing colours:

| Texture | Authors | Use |
|---|---|---|
| smooth_concrete_floor | Dimitrios Savva | Floor |
| oak_veneer_01 | Jenelle van Heerden | Bench and desk tops, own colour at our brightness |
| plywood | Rob Tuytel | Plywood parts (cart top) |
| worn_concrete_floor (roughness map only) | Dimitrios Savva | Smudge mask for the wear on old props |
| painted_plaster_wall | Amal Kumar | Faint variation on the painted wall panels |

Downloaded but not used: `steel_frame_shelves_01`, `wood_table_001` (its grain read as streaks), `metal_plate` (a diamond tread pattern, wrong for monitor stands and handles).

The team props (flight case, HELICAL and CLOVER boxes, black toolbox, the parts boxes under the bench) keep their shapes, which come from team photos. They only get wear: grime where parts meet, rubbed edges, uneven gloss, dust near the floor.

## Sources checked but not used

| Source | Result |
|---|---|
| CGTrader "Free Demo Furniture and Home Asset Pack" | The page blocks automated access and the download needs a login, so its contents and license could not be checked. The title points to home furniture, not workshop props. |
| Sketchfab | Downloads need a login, so the user downloaded the five models listed above. Skipped: curved "Basic PC Monitors" (low quality), FPV tri-blade propeller (not the quadplane prop), no usable LiPo charger found. |
| Kenney | Stylised low-poly. Does not fit the realistic look. |

## Web cost (not yet optimised)

Raw, the 24 props are about 220k triangles and about 45 MB of 1k textures. Before they go on the website they must be decimated (target about 25k triangles in all) and baked into one shared texture atlas, compressed with KTX2 or AVIF.
