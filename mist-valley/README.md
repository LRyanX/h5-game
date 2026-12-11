# Mistwater Works

A portrait 3D water puzzle. Tap a gate in the gorge, choose its outlet, then release the reservoir. Water only reaches lower inlets. The final two terraces each require watering two beds in one run. Drag the gorge or choose **Side view** to see the height and depth of crossing channels.

## Run locally

Requires Node.js 22.19 or newer. The game serves its modules and assets locally.

```sh
npm ci
npm run build
python3 -m http.server 8080 --directory dist
```

Open `http://localhost:8080/`. The browser stores your terrace progress, ending and sound preference. Web Audio generates the music, ambience and sound effects after the first interaction.

## Third-party assets

| File | Author and source | License | Use |
| --- | --- | --- | --- |
| `assets/rock-largec.glb` | Kenney [Nature Kit](https://kenney.nl/assets/nature-kit), [GLB mirror](https://github.com/Hidencod/tge-assets/blob/main/packs/nature-kit/rock-largec.glb) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | Gorge rocks and spillways |
| `assets/tree-pinedefaulta.glb` | Kenney [Nature Kit](https://kenney.nl/assets/nature-kit), [GLB mirror](https://github.com/Hidencod/tge-assets/blob/main/packs/nature-kit/tree-pinedefaulta.glb) | CC0 1.0 | Pines around planting beds and reservoirs |
| `vendor/` | three.js r180 and GLTFLoader, Three.js Authors | [MIT](vendor/LICENSE) | WebGL rendering and model loading |
