# Concept Art — Visual Target

These images define the look we build the 3D assets and shaders against. They are the
reference, not the shipping UI. Where the mock HUD or build UI shows extra columns or numbers,
we follow the *style* (cyan holographic panels, monospace type, glowing thin edges, dark
translucent backgrounds, grid snap markers, green guideline beams, blue valid / green valid /
red blocked placement) and our own systems for the numbers.

## New scenes

Create concept photos before building a new scene. Save the visual targets here, compare a game capture with the concepts, then iterate on composition, silhouettes, lighting and materials. Keep the controls and paths through the scene usable as the artwork changes.

## The set

| # | File | What it defines |
| --- | --- | --- |
| 01 | 01_interior_hero.png | The interior target. Wall-mounted machines (drill, smelter), cyan/orange/green tubes, catwalk grating, ribbed hull, Earth through the round glass end. Machinery is INSIDE the hull. |
| 02 | 02_ai_core_start.png | The player avatar at boot. Compact hexagonal core, one cyan sensor eye, folding manipulator arms, thruster nozzles, a scan grid projected from the eye. |
| 03 | 03_station_exterior.png | The seed station from outside in low Earth orbit. Central tube, round glass end, gold thermal blanket, solar wings, radial modules, Earth below. |
| 04 | 04_asteroid_ship.png | The single asteroid plus the reusable mining ship, laser mining with molten splash. |
| 05 | 05_transfer_arc.png | The command-and-watch transfer moment. Ship under thrust, Earth limb, asteroid ahead, implied trajectory. |
| 06 | 06_ai_core_upgraded.png | A later AI core state. Larger distributed body, multiple arms, sensor pods, holographic data rings. Shows the direction of the body upgrade axis. |
| 07 | 07_hud_mock.png | HUD language: title panel, telemetry top-right, resource gauges bottom-left, material stock bottom-right, build menu with category tabs and cards, valid and blocked placement ghosts. |
| 08 | 08_build_ui_mock.png | Placement close-up: blueprint hologram on a wall, green guideline beam to a target port, info card with power draw and cost, hotkey hint bar. |
| 09 | [09_expedition.png](09_expedition.png) | Lunar landing, Europa ice, Jovian gas collection and station research racks. [Prompt and scene direction](09_expedition.md). |
| 10 | [10_transfer_mining.png](10_transfer_mining.png) | Chase camera, drone sampling and telescoping drill. [Prompt](10_transfer_mining.md). |
| 13 | [Pipe routing](13_pipes.png) | Blue inlets, orange outlets, steel couplings and a clear flight path. [Game capture](../../previews/pipe-station.png). |

## What we take from each, concretely

- **Palette.** Cool grey-white hulls, brushed metal, gold/amber thermal blanket, and cyan as the
  signature UI and accent color. Orange and green reserved for tube/logistics classes.
- **Lighting.** Warm amber industrial work lights inside, hard cold sun outside, volumetric haze.
- **Placement look.** Translucent hologram with visible scanlines and wireframe edges, an
  occupancy outline on the floor/wall, snap markers, and a green beam between ports.
- **HUD look.** Dark translucent panels with thin cyan borders, monospace type, small icons,
  charge bars, and a cost readout that flags anything unaffordable.

## Mapping to the build order

- Interior hero frames the Blender work for module interiors and wall-mounted machines.
- AI core images frame the player body model and its upgrade states.
- Exterior frames the station hull kit and the Earth-facing composition.
- Asteroid and transfer images frame the ship, the rock, and the dispatch sequence.
- HUD and build UI frame the DOM/CSS HUD and the placement hologram shader.
