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

New stations carry 395 steel, 100 iron, 190 aluminum, 20 silicon, 500 water, 130 fuel, one processor and 5,000 credits. Construction draws from the station. Dismantling refunds the materials. The AI core carries its own mined cargo until it returns through an airlock.

Press **Q** to choose an affordable design. Red quantities indicate shortages. After placing an item you return to flight. Press **F** to edit. Aim at the wall of an ordinary tube and press **J** to replace it with a junction for 20 steel and 10 aluminum. Stand near its center or outside the work area. Remove attached equipment first. Connected branches keep their spacing.

## Station controls

Use **E** near the relevant hardware. The three wall terminals are free. Each uses one interior socket.

| Hardware | Function |
| --- | --- |
| Mission Control | **T** selects the first screen and then opens navigation remotely. Each burn requires a Transfer Drive, exterior Thruster Pod and an airlock. |
| Research Lab | Inspect the science tree, select a node and purchase it with Science. A question mark hides undiscovered technology. |
| Orbital Survey | Sends data automatically. Each powered lab generates Science from the shared archive. |
| Freight Terminal | Choose a shipment and confirm the price. Processors and shielding come exclusively from Earth. |
| Industry Terminal | Inspect stock, pause production lines or control the exterior Asteroid Drill. Individual machines also have their own controls. |
| Mining Hangar | Dispatch a mining ship. Automatic mode starts another mission after 60 seconds below 80 kg of ore. |
| Lander Bay | Launch the lander, operate field labs and bring back cargo. The station stays in orbit. |
| Cloud Skimmer | Lower and recover a tethered atmospheric balloon at Jupiter. |

## Flight and extraction

1. **Earth.** Build an airlock on one end and a Transfer Drive on the other. Press E at the inner hatch and again in the chamber. Fly outside and fit a Thruster Pod to an unused side mount under Power. Return and use Mission Control to fly to Kestrel. Orbital Survey and the Research Lab can start collecting data and producing Science before departure.
2. **Kestrel.** Leave via the airlock. Approach the marked rock, aim within 4.5 metres of its surface and hold E. A full 60 kg hold takes five seconds. Return through the inner hatch to unload 51 ore, 3 carbon and 6 silicon and earn 240 credits. Repeat for stock as needed.
3. **Industry.** Use the Research Lab to unlock Carbon metallurgy. Run a separator, smelter, glass kiln and furnace. Research Rotary extraction for an exterior drill. Deploy it at Kestrel for 90 ore, 4 carbon, 8 silicon, 25 water and 200 credits per twelve seconds at full power. Retract before departing. Precision assembly unlocks the assembler. Closed-cycle propulsion unlocks the electrolyzer and Propellant Works.
4. **Resupply.** Autonomous mining combines Rotary extraction and Precision assembly. Build a Mining Hangar for travel beyond Kestrel. A 36-second ship mission brings 320 ore, 12 carbon, 25 silicon, 100 water and 800 credits. This route remains available while the station travels onward.
5. **Luna.** Research Powered descent. Build a Lander Bay and send a field lab from lunar orbit. The lander reserves 20 fuel per round trip. A lab uses 10 aluminum, 4 components and a processor. It occupies 15 kg of the 40 kg hold until deployed. Sector 02 doubles data yield. Hop to sector 01 to collect 40 kg of ilmenite, then ascend. Undeployed kits return intact.
6. **Jupiter.** Unlock Vacuum sintering and Deep-space telemetry. A full lunar load plus 10 glass yields 30 ceramic. The skimmer and cryogenic plant take 4 each. The transfer uses 12. Unlock Gravity assist and import shielding. Skim 24 helium, 12 hydrogen and 35 data, then unlock Helium refrigeration. The Cryogenic Plant yields 18 coolant, enough for the crossing and final observatory.
7. **Europa.** Research Radiation hardening, import shielding and cross with 12 coolant. Deploy a field lab, return 30 ice, research Subglacial observatory and install the Ice Observatory. The station remains playable.

## Economy and timing

Only imports spend credits. Pause competing machines to reserve ore, iron or steel. The assembler takes 0.45 kg of feed per second. The electrolyzer splits 1.5 kg water per second into hydrogen and oxygen in a 1 to 8 mass ratio. Propellant Works consumes this mixture at 1.5 kg/s. Ceramic Foundry consumes 0.4 ilmenite and 0.1 glass per second. Cryogenic Plant converts 0.5 helium to 0.375 coolant per second.

Station time runs at one speed, including in control panels. The campaign light cycle takes three minutes. Each powered Orbital Survey sends 0.5 data/s at Earth and another 0.25 per successive destination. A field lab sends 1 or 2 data/s even after departure. A Research Lab draws 18 kW and produces the square root of (data ÷ 40) Science/s up to 6. Power shortages scale orbital collection and research. Science purchases preserve the archive.

The main route costs 1,010 Science including mining logistics. Flywheel storage triples battery capacity. Folding cargo frame raises payload to 60 kg. Signal compression doubles field lab transmission rates.

The browser saves locally every five seconds, on panel close and on page exit. Reload restores the layout, research, stocks, mission, surface cargo and equipment. The drone returns to the starting bay. Diagnostic views are separate from campaign saves.
