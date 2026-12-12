# Shackleton in game

[Original concept](../assets/concepts/14_lunar.png) · [Orbit and map seam check](orbits/index.html) · [Gameplay with the HUD](lunar-base.png)

![KIT hovering over Shackleton](luna-outpost.webp)

The concept sets the height of the horizon, the dark side of Earth, the long shadows and the contrast between white equipment and gray dust. The playable outpost keeps individual buildings small enough to place independently. The reference lab is longer, with denser equipment and more reflective windows. The game uses procedural terrain for Shackleton and NASA elevation data for the orbital view.

| Field lab | Descent stage |
| --- | --- |
| ![Lab hardware](luna-habitat.webp) | ![Lander](luna-lander.webp) |
| **Rim from ground level** | **Base from above** |
| ![Crater rim](luna-rim.webp) | ![Survey](luna-survey.webp) |

[Rooftop cradle](lunar-mount.png) · [Braking burn](lunar-burn.png) · [Sky above the landing site](lunar-sky.png) · [Looking toward the Sun](luna-sun.webp)

Run `node tools/review-luna.cjs` from the repository root to recreate these six frames. It places four buildings in a test session, positions KIT and captures the WebGL canvas without the HTML interface. The [browser test](../tests/lunar.cjs) exercises player placement, flight, reload and return to orbit.
