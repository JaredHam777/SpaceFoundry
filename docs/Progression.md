# Orbital Foundry campaign

## Resource audit before the campaign

The seed bus supplied 60 kW peak, drew 4 kW idle and stored 2 of 5 MJ. Solar wings added 60 kW each. Eclipse and battery charge scaled the whole machine pool. Starting stock was 500 kg water, 200 kg fuel and 5,000 credits. Other stocks started empty. Construction listed costs but never charged them. Inspection scenes injected ore directly.

| Device | Feed per second at full power | Product per second | Load |
| --- | --- | --- | --- |
| Ore Separator | 0.8 ore | 0.36 aluminum | 12 kW |
| Smelter | 1 ore | 0.7 iron | 25 kW |
| Alloy Furnace | 0.5445 iron + 0.0055 carbon | 0.55 steel | 32 kW |
| Glass Kiln | 0.35 ore | 0.21 glass | 18 kW |
| Assembler | 0.135 steel + 0.045 glass | 0.18 components | 11 kW |
| Electrolyzer | 0.12 water | 1/9 hydrogen and 8/9 oxygen by mass | 16 kW |

Steel, iron and aluminum were construction inputs. Arrays required silicon, which had no producer. Ore and carbon had no normal source. Components, gas, fuel and credits had no sinks. The asteroid and mining ship were preview assets. No travel, landing, research or inventory persistence existed.

## Starting a campaign

New stations carry 395 steel, 100 iron, 190 aluminum, 20 silicon, 500 water, 130 fuel, one processor and 5,000 credits. Buy additional processors at the Freight Terminal for 500 credits each. Dismantling refunds construction materials.

The optional tutorial adds 12 kg of ore. Mount an Ore Separator or Smelter under **Q → Production**, inspect it with **E** and choose **Connect open ports to wall**. Use **Tab** to skip the tutorial from the pause menu.

**Routing pipes.** Each wall machine needs every input and output connected. Choose an endpoint for each port or select **Place**, aim at a highlighted diamond and click. Use **Disconnected** to remove a pipe. Full production bays have built-in wall feeds.

- Wall pipes use station stock. Set **Keep for building** on a wall input to protect that amount from all production lines.
- Direct pipes connect matching materials on adjacent or opposite machines. A smelter feeding a furnace directly keeps station iron available for construction. Connect the furnace’s carbon and steel ports too. If any machine stalls, the linked chain stops without consuming stock.

**Creative** has independent toggles for unlimited construction materials, fuel and production feedstock, unlocked technology, full power, instant construction and the tutorial. With technology progression enabled, start at Earth or Kestrel. With all technology unlocked, start at any orbit. A start beyond Kestrel includes four components to bootstrap a Mining Hangar with finite resources. The drone and lander retain physical payload limits.

Press **Q** to choose an affordable design. Red quantities indicate shortages. After placing an item you return to flight. Press **F** to edit. Aim at the wall of an ordinary tube and press **J** to replace it with a junction for 20 steel and 10 aluminum. Stand near its center or outside the work area. Remove attached equipment first. Connected branches keep their spacing.

## Station controls

Use **E** near the relevant hardware. The four wall terminals are free. Each uses one interior socket.

| Hardware | Function |
| --- | --- |
| Mission Control | **T** selects the first screen and then opens navigation remotely. Each burn requires a Transfer Drive, exterior Thruster Pod and an airlock. |
| Cargo Dock | Fly close and press **E** to connect. Unload the whole drone hold or withdraw up to 10 kg of one material. Only raw regolith earns credits. |
| Research Lab | Inspect the science tree, select a node and purchase it with Science. A question mark hides undiscovered technology. |
| Orbital Survey | Sends data automatically. Each powered lab generates Science from the shared archive. |
| Freight Terminal | Choose a shipment and confirm the price. Processors and shielding come exclusively from Earth. |
| Industry Terminal | Inspect stock, pause production lines or control the exterior Asteroid Drill. Individual machines also have their own controls. |
| Mining Hangar | Dispatch a mining ship. Automatic mode starts another mission after 60 seconds below 80 kg of ore. |
| Lander Bay | Launch the lander, operate field labs and bring back cargo. The station stays in orbit. |
| Cloud Skimmer | Lower and recover a tethered atmospheric balloon at Jupiter. |

## Flight and extraction

1. **Earth.** Build an airlock on one end, a Four-Way Junction on the other and a Transfer Drive on one branch. Press E at the inner hatch and again in the chamber. Fly outside and fit a Thruster Pod over a free end window under Power. Return and use Mission Control to fly to Kestrel. Orbital Survey and the Research Lab can start collecting data and producing Science before departure.
2. **Kestrel.** Leave via the airlock. Approach the marked rock, aim within 4.5 metres of its surface and hold E. A full 60 kg hold takes five seconds. The beam carves the surface, so move closer or switch to a fresh patch as you dig. The segmented meter on the drone’s back also appears in first person. Return through the airlock, connect to a Cargo Dock and select **Unload all** to deliver 51 ore, 3 carbon and 6 silicon and earn 240 credits. Repeat for stock as needed.
3. **Industry.** Use the Research Lab to unlock Carbon metallurgy. Run a separator, smelter, glass kiln and furnace. Research Rotary extraction for an exterior drill. Deploy it at Kestrel for 90 ore, 4 carbon, 8 silicon, 25 water and 200 credits per twelve seconds at full power. Retract before departing. Precision assembly unlocks the assembler. Closed-cycle propulsion unlocks the electrolyzer and Propellant Works.
4. **Resupply.** Autonomous mining combines Rotary extraction and Precision assembly. Build a Mining Hangar for travel beyond Kestrel. A 36-second ship mission brings 320 ore, 12 carbon, 25 silicon, 100 water and 800 credits. This route remains available while the station travels onward.
5. **Luna.** Research Powered descent. Build a Lander Bay and send a field lab from lunar orbit. The lander reserves 20 fuel per round trip. A lab uses 10 aluminum, 4 components and a processor. It occupies 15 kg of the 40 kg hold until deployed. Fly around Shackleton and use Q or 1–4 to select a structure. Aim at the ground, scroll to rotate and press E to weld. Placing the lab nearest the water flag doubles its data yield. Other buildings draw from station stores. Each array powers two dishes or extractors. F selects removal mode and E confirms the refund. The field lab stays in place. Collect 40 kg at an ilmenite flag in 10 kg batches with E, then press E beside the lander to ascend. Undeployed kits return intact.
6. **Jupiter.** Unlock Vacuum sintering and Deep-space telemetry. A full lunar load plus 10 glass yields 30 ceramic. The skimmer and cryogenic plant take 4 each. The transfer uses 12. Unlock Gravity assist and import shielding. Skim 24 helium, 12 hydrogen and 35 data, then unlock Helium refrigeration. The Cryogenic Plant yields 18 coolant, enough for the crossing and final observatory.
7. **Europa.** Research Radiation hardening, import shielding and cross with 12 coolant. Deploy a field lab, return 30 ice, research Subglacial observatory and install the Ice Observatory. The station remains playable.

## Beyond Europa

Open the **Lander Bay** after the Ice Observatory picks up the signal. Keep 1 coolant for the recovery and 100 fuel for the flight home. Read the gate receipt, cut the link, then use Mission Control to escape. The log in Mission Control replays transmissions, including Dot’s local radio calls.

Cache 200 water, 10 glass and 8 components via the **Mining Hangar** at Kestrel. Make three trips to Earth from Mission Control. Each round trip costs 30 fuel. Open Mission Control in Earth orbit to handle each encounter. A missed opening resets the maneuver. Return to Kestrel with each item before starting the next run.

Fit the ring with 40 steel, 12 glass and 12 components. The jump requires 80 fuel and an installed Lander Bay. Bring 60 extra steel to supply a compact settlement, or use local mining and the orbital foundry after arrival.

## On foot on Lumen

![The greenhouse and nursery along the settlement path](lumen-walk.webp)

Walk with **WASD**, hold **Shift** to run, and turn with the mouse or arrow keys. **R** returns you to the landing base. **V** returns you to the station. Use **T** and **Land on Lumen** to come back. Rebound controls use the keys shown in game.

1. **Build.** Select a plan with **1–8**, face a nearby empty plot and press **E**. **F** toggles reclaim mode. Press **T** for the map, supplies and construction palette. The arrow shows your position and the gold outline marks your next destination.
2. **Supply.** The first 18 kits come with the lander. Exchange 10 steel for 6 kits at the landing base console or on the map. Place solar panels on the ridge for 8 power instead of 5. Pumps need riverbank plots 19–24. Each serves 24 residents. Each glasshouse feeds 12 and each habitat sleeps 12.
3. **Commission.** Use **E** at the solar array’s front label. Enter buildings from the river side, walk to the rear console and use **E**. Prime the intake, harvest tomatoes, check the clinic and open the nursery. The first twelve also need a habitat.
4. **Grow.** Light Alma’s window at a habitat, expand for 24 people and open the school. Expand again for 36 people, hold the election at the assembly hall and meet Alma at the marked pump house. You can keep building after the ending.

## Economy and timing

Only imports spend credits. At the Industry Terminal use **Input allocation** to divide a shared feed. For example, set 80% for a separator and 20% for a kiln. Machines respect their maximum rates. Auto restores the split based on rated demand. Paused machines leave the split. **Protected stock** sets a floor in 5 kg steps for automatic consumption. Construction, missions and dock transfers can still use those materials. The assembler takes 0.45 kg of feed per second. The electrolyzer splits 1.5 kg water per second into hydrogen and oxygen in a 1 to 8 mass ratio. Propellant Works consumes this mixture at 1.5 kg/s. Ceramic Foundry consumes 0.4 ilmenite and 0.1 glass per second. Cryogenic Plant converts 0.5 helium to 0.375 coolant per second.

Station time runs at one speed, including in control panels. The campaign light cycle takes three minutes. Each powered Orbital Survey sends 0.5 data/s at Earth and another 0.25 per successive destination. A field lab sends 1 or 2 data/s even after departure. A Research Lab draws 18 kW. At full power one lab generates 0.055 times the square root of archived data per second, capped at 0.75 Science/s. Multiple labs multiply the rate by the square root of the lab count. The station banks 250 Science plus 50 per additional lab. Removing a lab preserves excess Science and pauses new accrual until there is space. Power shortages scale orbital collection and research. Science purchases preserve the archive.

The main route costs 1,010 Science including mining logistics. Flywheel storage triples battery capacity. Folding cargo frame raises payload to 60 kg. Signal compression doubles field lab transmission rates.

## Local saves

Name each station at launch. **Continue** opens the latest save. **Load game** lists slots and lets you delete one after confirmation. Press **P** to save now, save a named copy without changing the active slot, or return to the menu. The browser saves every five seconds, on closing mission panels and on page exit. Slots are local to this browser profile and site. Clearing site data removes them.

Saves include station layout, inventory, the drone’s position and view, creative rules, research, surface and flight missions, drone cargo and asteroid cuts. Early builds can change the save format. Incompatible slots are hidden. Diagnostic views are separate from campaign saves.
