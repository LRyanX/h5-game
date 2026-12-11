# Siltline

Pilot a yellow survey sub through a submerged facility, recover two recorders, and return to the recovery cradle. Siltline is an original single-player 3D game designed for a phone in portrait orientation. The build runs in a WebGL 2 browser.

## Play

- Select **Upper**, **Middle**, or **Lower** to change depth. The sub takes time to reach the selected band.
- Tap **Drive forward** to move. Tap **Brake** to stop near an opening. For the moving pump shutter, line up at the orange floor marks and leave as soon as the opening reaches your band.
- Approach each recorder's ring and hold its depth while it scans. Recovery stations save progress on the current browser. After a collision, retry from the latest recovered recorder.
- Use **Side view** to inspect the depth and clearance. On a keyboard, use **1**, **2**, and **3** for the bands and **Space** for drive and brake when focus is outside a button.

## Build

Use Node.js 22.19.0 or newer for the local Loopit workflow.

```sh
npm ci
npm run build
python3 -m http.server 8000 --directory dist
```

Open `http://localhost:8000`. `dist/` contains the complete static build. The model, maps, and WebAssembly decoder are served from the same build. The motor, submerged ambience, music, sonar, and interaction cues are synthesized in Web Audio. Audio starts after interaction.

## Asset credits

| Asset | Source | License |
| --- | --- | --- |
| Yellow submersible, v1 LOD0 | [Small Submersible by Tevy](https://tevy.dev/models/submersible) | CC0 1.0 |
| Steel color, normal, and roughness maps | [Metal Plate 02 by Rob Tuytel, Poly Haven](https://polyhaven.com/a/metal_plate_02) | CC0 1.0 |
| Concrete color and normal maps | [Concrete Floor 02 by Rob Tuytel, Poly Haven](https://polyhaven.com/a/concrete_floor_02) | CC0 1.0 |

The game includes [Three.js r180](https://github.com/mrdoob/three.js/tree/r180) with its loader dependencies in `vendor/`. Third-party license text is included alongside the vendored files.
