# Orbital Foundry backlog · 11 December 2026

The checked items are implemented. The dependencies below show where the parallel work joined.

| ID | Work | Depends on | Verification |
| --- | --- | --- | --- |
| [x] 01 | Remove artificial gravity, walkways and ladders | — | Flight through connected bays |
| [x] 02 | Collide with installed station geometry and slide along surfaces | 01 | Collision and deck tests |
| [x] 03 | Build an airlock and operate interlocked hatches from both sides | 02 | Exit, return and rotated placement |
| [x] 04 | Hide replaced windows and plugs, expose installed arrays for inspection in edit mode | 02, 03 for clearance | Preview, cancel and commit tests |
| [x] 05 | Smooth chassis turning independently of aiming | — | Flight and drive tests |
| [x] 06 | Animate three rear jets with thrust | 05 | Drive tests and browser inspection |
| [x] 07 | Share all production stock and remove conveyor placement | — | Production test |
| [x] 08 | Replace protruding drill with enclosed ore separator | 07 | Blender export, catalog render and production test |
| [x] 09 | Expand inspection into a catalog-style modal with live rates and stock | 07, 08 | Production and deck tests |
| [x] 10 | Sharpen Earth surface and cloud detail near the viewer | — | Browser shader compilation |
| [x] 11 | Generate ambient music and sound effects locally | 03, 06 for hatch and jet cues | Audio startup and mute controls |
| [ ] Later | Explore a centrifugal module for local gravity | 01, 02 | Design pending |

## Try it

Run npm run dev. Press Q and choose Structure, then Airlock. Aim at a horizontal end window. Leave three metres clear outside. Press E near a hatch, fly into the middle of the chamber, then press E to cycle the opposite hatch. The doors close after seven seconds when clear.

Use V to watch steering and exhaust. Use M for music and N for effects. Audio starts on a key press or pointer gesture.

Open /?selftest=1 for two machines and 40 kg of ore. Press E to inspect the separator. The regular game still starts without ore. Mining supply and cost balancing are separate work.

Run npm test with Playwright Chromium installed or CHROME_PATH set. The suite starts its own local Vite server.

## Second pass · Build tools, interaction and audio

| ID | Work | Depends on | Verification |
| --- | --- | --- | --- |
| [x] 12 | Plasma motor with pitch and output linked to thrust | 06, 11 | Motor envelope |
| [x] 13 | Pulse available green snap markers | 04 | Placement preview |
| [x] 14 | Mechanical controls and industrial placement sounds | 11 | Synthesized cues and browser audio |
| [x] 15 | Highlight and dismantle player-built items with F | 02, 03, 04 | Branches, loops, ports, airlocks and safety checks |
| [x] 16 | Ten numbered hotbar slots with catalog reassignment | 07 | Keyboard selection and slot swap |
| [x] 17 | Pause simulation and configure keyboard instead of the help strip | 16 | Pause and rebinding |
| [x] 18 | Project interaction icons onto machines and hatches | 03, 09, 17 | Prompt visibility |
| [x] 19 | Fly to the job and weld a moving edge with sparks | 02, 04, 06, 14 | Approach, obstructed path, reveal and restoration |
| [x] 20 | Impact sounds scaled by contact speed | 02, 11 | Hard impacts, glancing slides and sustained contact |

### Default controls

Press P to pause and edit keyboard bindings. Select an action and press a new key. Press Esc to cancel a pending assignment. Bindings and hotbar slots are saved in this browser.

Press Q to open the catalog. Hover over an item or focus it with Tab, then press a digit to swap its slot with that digit. During flight, pressing a number starts placement. The defaults from 1 through 0 are Hull Segment, Four-Way Junction, Airlock, Solar Array, Ore Separator, Smelter, Electrolyzer, Alloy Furnace, Glass Kiln and Assembler.

Left-click to build. The core flies toward the target using normal thrust and collision. If the approach stalls, it welds from the last reachable position. The structure occupies its space immediately and joins production when the weld completes. Right-click during welding to finish immediately and exit placement.

Press F to edit. Aim at an orange-red player-built item and left-click once to remove it. A blocked target displays the reason it must stay. Remove attached machines and arrays before their host module. The starting station is protected. Press F or right-click to exit.

The sound effects and score are generated locally. M toggles music and N toggles effects.

## Third pass · Flight, construction and exterior detail

| ID | Work | Depends on | Verification |
| --- | --- | --- | --- |
| [x] 21 | Preserve camera position when entering or leaving placement and editing | 04, 05 | Camera pose with and without an obstacle |
| [x] 22 | Approach in one second, with shorter approaches under three metres | 19 | Short, long and blocked paths |
| [x] 23 | Dismantle orange-red targets in one click | 15 | Single-click removal and protected branches |
| [x] 24 | Articulate shoulder, elbow and wrist, extend an emissive cutting head and retract after welding | 19, 22 | GLB joint transforms and beam alignment |
| [x] 25 | Install solar arrays outside, machines inside and structures on either side | 03, 04 | Preview and click validation against drone location |
| [x] 26 | Improve Earth terrain, water, clouds and light clusters | 10 | Render seven views with tools/review-earth.cjs |
| [x] 27 | Widen junction openings to five metres | 02, 15 | Off-axis passage, closure and plug targeting |

Approach is measured to the working position. A blocked flight ends at the last safe point. The one-second limit applies to travel. Welding and tool retraction follow it. Solar arrays require an exterior position even if an orbit camera can see through the hull. Use an airlock to reach them.
