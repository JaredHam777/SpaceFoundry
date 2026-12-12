# Planetary maps

## Earth

- [NASA Earth Observatory, Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/) supplies the July 2004 surface map. The original file is [world.200407.3x5400x2700.jpg](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/july/world.200407.3x5400x2700.jpg), saved here as earth.jpg.
- [NASA Earth Observatory, The Blue Marble (2002)](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/) supplies cloud_combined_2048.jpg and land_ocean_ice_lights_2048.jpg. The night composite includes Defense Meteorological Satellite Program city lights.

The game changes lighting, cloud positions and color in a shader. These are historical composites.

## Luna

[NASA’s Scientific Visualization Studio, CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/) provides the Lunar Reconnaissance Orbiter data. The 2025 color map comes from the Lunar Reconnaissance Orbiter Camera and the elevation map from the Lunar Orbiter Laser Altimeter. Credit goes to NASA’s Scientific Visualization Studio and visualizer Ernie Wright.

- `luna.webp` encodes [lroc_color_16bit_srgb_4k.tif](https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_16bit_srgb_4k.tif) at 4096 × 2048.
- `luna-height.webp` encodes [ldem_16_uint.tif](https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_16_uint.tif) at 4096 × 2048. The shader uses local slopes for crater lighting.

## Jupiter

`jupiter.webp` encodes the 3600 × 1800 [Hubble global map from June 2019](https://science.nasa.gov/asset/hubble/jupiter-global-map-2019/). Credit goes to NASA, ESA, A. Simon (Goddard Space Flight Center), and M. H. Wong (University of California, Berkeley). The shader adds fine cloud structure and blends the unobserved poles into haze.

## Europa

`europa.webp` encodes the 4096 × 2048 base color texture from [NASA’s Europa 3D model](https://science.nasa.gov/resource/europa-3d-model/). Credit goes to NASA Visualization Technology Applications and Development (VTAD). The game enhances the contrast between the ice and dark deposits.

## Lumen

The fictional planet has procedurally generated geography and borrows Earth's cloud map. Its continents and colors are artistic choices.
