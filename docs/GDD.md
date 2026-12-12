# Orbital Foundry — Game Design Doc (living)

Working title. A space station builder where the player *is* the onboard AI, growing from a
bare floating drone into the intelligence running a whole orbital industry.

Current prototype decisions (v0.8) supersede the earlier proposals below.
See the [implementation backlog](BACKLOG.md) for dependencies, controls and tests.

- The station is in zero gravity. Hatches are the normal way to leave and return.
- Wall machines need pipes. Each material can use the shared station inventory or a direct connection to a compatible neighbor.
  No manual connections are required. Visible service lines are decorative.
- The enclosed ore separator and smelter compete for ore and yield aluminum
  and iron respectively. Inspection shows live stock and rate for each material.
- Solar arrays require EVA. Machines require an interior position. Structures can be built from either side.
- A centrifugal module remains a possible late-game addition.
- A ten-slot hotbar selects buildables. The catalog assigns slots and the pause
  menu configures keyboard controls. Nearby prompts follow the selected object.
- Construction uses a one-second approach, an articulated arm with a retractable laser and a moving weld edge. The core
  can work from a safe distance if the approach is blocked.
- Edit mode removes player-built hardware while protecting occupied modules,
  connected branches and access to the last airlock during EVA.
Repo: C:\Users\jgh19\Documents\ChatGPT\Space Station
Engine: three.js (browser). Art path: concept images -> Blender -> shaders/textures.

---

## 0. Locked decisions (v0.2)

- **Camera.** Toggleable first person (from the AI core body) and third person. Other views
  (tactical builder, full-station management) are progression unlocks, not day-one features.
- **Time.** One full orbit of Earth takes 20 real minutes. Light and shadow cycle with it, so
  solar input rises and falls across the orbit.
- **Flight model.** Command and watch. You dispatch a ship or drone, it flies a realistic
  transfer trajectory (a believable curve, not free-flight Newtonian control), and takes a few
  minutes to reach the asteroid and a few to return. No piloting skill required.
- **Failure.** None yet. Nothing kills a run. Under-powering slows or stalls systems instead of
  destroying them. This keeps the early sim forgiving while we tune the economy.
- **No life support.** The player is a robot, so oxygen is not a survival resource. Oxygen
  survives only as a chemistry input (oxidizer for fuel). Water is coolant and feedstock.
- **Crew.** None aboard. Earth (the surface) is the counterparty. Import and export is a basic
  buy/sell trade system, no missions required (contracts can come later).
- **HUD.** Required from the start. Context-sensitive prompts: when placing a module or machine,
  when within interact distance of something, when a resource line is selected. Think of it as
  the AI surfacing "here is what you can do right now."
- **Materials ladder.** v0.1 ladder accepted as-is for now, to be iterated.
- **Hard problems to design carefully.** The progression system, and machinery
  placement/layout/interface. These get their own design passes.

---

## 1. Premise

You boot up as a minimal station AI, a small floating core with only enough capability to keep
one habitat tube alive. Earth is below, reachable, and paying for what you can send down.
Asteroids are near, rich, and worth the trip. Between those two facts is the entire game.

The fantasy is *agency through capability*. Every system you build is a sense or a limb you did
not have before. Power gives you reach. A refinery gives you materials. A launch module gives you
a fist that can touch a rock and bring something back.

## 2. Design pillars

1. The AI *is* the camera. You have no avatar other than your core body and the station you
   inhabit. Upgrades change how the world feels to perceive and control.
2. Real-ish numbers that stay legible. Watts and joules are the spine of the sim, but the UI
   always shows "this drill wants 40 kW and your battery covers 3 minutes of it."
3. Tubes and walls. Machines mount to walls and share station stock. Layouts must leave
   enough room for the core to travel.
4. Orbit is a resource, not a backdrop. Day/night, sunlight angle, and the trip down and back are
   lever points. 20 minutes per orbit sets the rhythm.
5. Everything is improvised and iterable. We build systems we can retune without a rewrite.

## 3. Core loop (first pass)

Sense -> Decide -> Build -> Automate -> Ship -> Expand.

- **Sense.** Read the dashboard. Power, water, fuel, stock, and what Earth is buying.
- **Decide.** What the station is short on, and what is worth selling this cycle.
- **Build / Mine.** Build modules, mount machines, or dispatch a ship to a rock.
- **Automate.** Power machines to process available stock automatically.
- **Ship.** Sell refined goods to Earth, buy modules and parts you cannot yet make.
- **Expand.** Reinvest into the next capability, which unlocks the next rock and recipe.

## 4. Resources

### 4.1 Energy

| Quantity | Unit | Notes |
| --- | --- | --- |
| Power (flow) | watt (W) | Instantaneous draw or generation. Sum of all producers and consumers. |
| Energy (stored) | joule (J) | Battery capacity and charge. Watts x seconds = joules. |

Power is the throttle on the whole station. Solar output scales with the orbit's sunlight angle,
so the 20-minute orbit directly drives how much the station can do. Generators and batteries are
separate modules. Machines hold a duty cycle, so an under-powered station runs slower rather than
dying outright.

### 4.2 Other resources

- **Water.** Coolant and chemistry feedstock (electrolysis splits it into hydrogen and oxygen).
- **Oxygen.** Chemistry only, as an oxidizer for fuel. Not a life-support resource.
- **Fuel.** Typed by engine family (see 6). Fuel is shared across the station.
- **Money.** Earned by selling to Earth, spent importing modules and parts.

### 4.3 Materials and progression (proposed ladder)

| Tier | Materials | Made by | Unlocks |
| --- | --- | --- | --- |
| T0 | Regolith / raw ore | Mining an asteroid | Feedstock |
| T1 | Aluminum, Iron | Smelter | Structural parts, basic machines |
| T2 | Steel | Alloy furnace (iron + carbon) | Pressure vessels, drills, rails |
| T3 | Glass, Silicon | Kiln / refinement | Windows, solar cells, electronics |
| T4 | Composites, Titanium, Electronics | Advanced fab | Deep-space gear, better engines |

Rationale: aluminum and iron as the first two gives a real split (light structural metal vs dense
cheap metal) instead of a single "metal" number, and steel is the first *made* alloy, which
teaches the refine loop.

## 5. Station structure

The seed station is a single habitat tube with glass at both ends and a barely-there power source.
Your core body floats inside. Everything else is bolted on.

- **Modules** are hull units snapped to the tube or to each other (habitat, power, storage,
  refinery, cargo/import, comms, greenhouse).
- **Machines** mount to interior walls and convert goods (separator, smelter,
  electrolyzer, assembler).
- **Shared inventory** connects machines on placement. Power uses one station bus.
- **Import/export** runs through a cargo module that talks to Earth. Surface to orbit brings
  modules and parts up. Orbit to surface sends finished goods down for money.

## 6. Engines and fuel

Proposed families, each with a tradeoff so fuel type matters.

| Engine | Fuel | Strength | Cost |
| --- | --- | --- | --- |
| Chemical | Methane and LOX, or hydrazine | High thrust, cheap tech | Thirsty, heavy tanks |
| Ion | Xenon plus lots of power | Efficient, long trips | Weak thrust, power-hungry |
| Nuclear | Enriched fuel | Thrust and efficiency | Late, expensive, risky |

Fuel choice then flows back into station design (an electrolyzer and tank farm for methane, or a
big reactor for ion). v1 likely ships chemical only, with ion as the first upgrade.

## 7. The AI body (the player's avatar)

Start state: a small floating core, slow, one manipulator, limited vision. It must physically
travel inside or between modules to interact, or act through installed hardware.

Upgrade axes:
- **Perception.** More sensors reveal more of the sim (thermal view, ore scanning, deep
  telemetry) and extend control range. Unlocks the tactical and management views.
- **Mobility.** Thrusters, manipulators, tether, the ability to leave the station to service the
  hull or a docked ship.
- **Compute.** Runs more automation lines at once, better auto-routing, idle optimization.
- **Body.** The core grows from a simple drone into a distributed intelligence across the
  station, less "I must be there" and more "the station is me."

## 8. The HUD

Context-sensitive and diegetic where possible, framed as the AI's own readout.

- **Idle state.** Power in/out, battery state, water, fuel, money, and current stock.
- **Placement mode.** Ghost preview of the module or machine, valid/invalid tint, snap points,
  and the cost plus power draw of what is about to be placed.
- **Interact state.** When the core is near something actionable, a prompt appears for what the
  action is and its hotkey.
- **Machine selected.** Input and output rates, power demand and shared stock.
- **Orbit state.** Time to next sunrise or sunset, and current solar yield.

## 9. Open questions (status)

Round 2 questions, now answered (see section 13 for the locked detail):

1. **Progression spine.** Recommended default: infrastructure-first. Building and powering a thing
   is what unlocks capability, money buys blueprints and imported parts. Still to confirm.
2. **Placement and layout.** Settled. Grid-snapped everywhere, Satisfactory as the
   visual guide. See section 12.
3. **Interfaces.** Settled. One panel per machine, opened on interact. See section 13.
4. **Asteroid richness.** Settled. One rock for now.
5. **Economy pressure.** Deferred. Placeholder numbers, to be designed later.
6. **Ship count.** Settled. One reusable mining ship.

## 10. Visual and technical targets

- Style: high realism, quality PBR shaders, physically motivated lighting.
- Earth: low-orbit hero asset, high-res surface, atmosphere scattering, cloud layer.
- Other planets and a Milky Way skybox at comparable quality.
- Performance floor: 40 fps average, so aggressive LOD, impostors, and instanced geometry.
- Pipeline: concept images -> Blender blockouts and hero models -> textures -> GLSL and three.js.

## 11. Build order (proposed)

1. Greybox. One tube, the core body, first/third person toggle, Earth as a sphere with a decent
   shader and a 20-minute orbit.
2. Resource sim. Power, energy, water, fuel ticking against the orbit. A HUD that reads like a
   real console.
3. Build system. Snap modules to the tube, mount a machine, and preview placement with
   placement ghosts and context prompts.
4. First asteroid run. Dispatch a ship, watch a transfer arc, mine, return, refine, sell.
5. Art pass. Concept images, Blender hero models, textures and shaders, skybox.


## 12. Placement and layout (Satisfactory-modeled, locked v0.3)

Placement is grid-snapped. Satisfactory is the explicit
reference for the look and feel of every placement interaction. The vocabulary below is what
we build against.

### 12.1 Core vocabulary

- **Buildable.** Any placeable module or machine.
- **Hologram.** A translucent preview snaps to the compatible mount aimed at with the center
  reticle. Left-click places it and right-click cancels placement.
- **Hologram color.** Blue is a valid placement. Red is a hard conflict (it overlaps something
  that cannot be overlapped). Yellow is a soft conflict (it overlaps something non-blocking,
  which is allowed but flagged). Colors are player-customizable in settings.
- **Snapping.** Holograms snap to grid cells and to existing snap points (module sockets, machine
  ports). Snapping inputs to outputs is the whole point.
- **Guidelines.** Green lines drawn from the hologram's ports to nearby compatible ports while
  the guideline key is held. A solid line shows side alignment, a gradient line shows an
  input-to-output alignment.
- **Rotation.** Scroll wheel rotates in 45 degree steps by default, 90 degrees when snapped to
  the grid. Hold the fine modifier for 10 degree steps.
- **Quick switch.** Cycles between variants of the current buildable (module sizes).
- **Zoop.** Drag to lay several in a line, up to a cap, one dimension at a time. Structural
  buildables only (hull panels, walls), never machines.
- **Multi-click buildables.** Some things take two clicks. The first confirms the start point,
  the second confirms the end or the height.
- **Nudge mode.** Locks the hologram in place so it can be inspected and moved in fixed steps
  without re-aiming.
- **Dismantle.** Aim at something built and remove it. Returns 100 percent of the materials. A
  filter restricts dismantling to one buildable type. Mass dismantle grabs many at once.

### 12.2 Adaptation to an orbital station

- **Modules** snap to anchor rings on the station hull. The seed tube has end anchors (to extend
  along the axis) and circumferential side anchors (to bolt on radial modules).
- **Machines** snap to wall sockets inside a module.
- **Production** starts after all rack ports are connected. Full production bays have built-in storage connections.
- **Power** has no physical network. Everything placed is assumed wired to the station bus, so
  power is a single station-wide pool. See section 13.

### 12.3 The build menu

Q opens the centered build menu and releases the mouse. Choose Structure, Power or Production
and hover over a model preview to see placement requirements, power and cost. Choosing an item
returns the mouse to camera control. Press Q during placement to change items.
Hotbar bindings and search are planned.

### 12.4 What "every visual detail" means for us

- Ghost holograms with visible edges and faint scanlines, tinted by validity.
- Snap point markers that light up when the hologram is near.
- Green guideline beams to compatible ports.
- A build menu with icons and a cost readout.
- A remaining-cost readout that turns red for anything the station cannot currently afford.
- A dismantle highlight that shows the exact refund before confirming.


## 13. Decisions locked (v0.4)

- **Power has no connectors.** Everything built is assumed wired into the station bus. Power is
  a single station-wide pool (generation vs. total draw). No power cables, no power poles. If a
  machine cannot get its watts, it throttles proportionally rather than failing.
- **Machine interaction is one panel per machine.** Walk up to a machine, interact, and get its
  own panel with inputs, outputs, rate, power draw, and status. No global routing graph for now.
- **One asteroid.** A single reusable mining rock, for now. No belt, no composition choice yet.
- **One reusable mining ship.** A single ship you dispatch and recall. Command and watch, with a
  believable transfer arc and a few minutes of travel each way. No fleet.
- **Economy deferred.** Credits, buy and sell prices, and contract pressure are placeholders and
  get designed later. The loop exists so it can be felt, not balanced.

### 13.1 Resulting core loop (concrete)

1. Build an Ore Separator and a Smelter, both drawing from the station power pool.
2. Dispatch the ship to the asteroid. It flies out, mines a hold of ore, flies back, unloads.
3. The separator and smelter refine ore into iron or aluminum while power allows.
4. Sell refined goods to Earth for credits.
5. Spend credits on imported modules and parts to unlock the next capability.

## 14. Decisions locked (v0.5)

- **Progression spine is a mix.** Infrastructure gates capability (you can only do what you have
  built and powered), and credits also gate it (some capabilities and recipes are bought). Both
  matter. The station is still the main tech tree, but money is a real second key.
- **Machinery is inside the hull.** Machines mount to the interior walls of modules, not the outer
  hull. Production happens in pressurized interior space. This supersedes the earlier "interior or exterior" wording.
- **Concept-image target set.** Interior station hero (wall-mounted machines, colored tubes, Earth
  through the glass end), the AI core body in start and upgraded states, the station exterior in
  low Earth orbit, the asteroid with the mining ship, the transfer-arc moment, and a HUD plus
  build-UI mock.
- **Economy.** Deferred, placeholder numbers only. But given the mix above, credits must be a real
  lever: some recipes and modules are bought, not just built.

## Decks and vertical expansion (prototype)

The core flies freely along all three axes. Space and Ctrl provide upward and
downward thrust relative to the station. The camera retains a stable horizon.

Use Hull Segment for every direction. Aim at a junction floor or ceiling
plate to start a vertical run. Each eight-metre segment has four upright
machine sockets on two opposite walls. The five-metre junction opening stays clear for flight. Connected bays stay open, with a window at the free end.

Stack as many segments as clearance permits. Select Four-Way Junction at
the open end when you want a horizontal landing. One vertical segment
between two junctions gives 18 metres of deck spacing. Each additional
segment increases that spacing by eight metres.

The wall appliances use provisional recipes. Electrolysis separates water into
hydrogen and oxygen. The alloy furnace consumes iron and carbon, the kiln makes
glass from ore, and the assembler combines glass and steel into components.
The machine and vertical previews supply starter stock for testing. Carbon
sourcing, product uses and economic balance remain open.
