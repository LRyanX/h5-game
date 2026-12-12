# 3D portrait arcade games

Three English-language browser games for quick rounds on phones. Each runs in WebGL 2, uses relative assets, and works without a backend. Each game's English cover is in its own `art/cover.jpg`.

| Game | How to play | Loopit caption |
| --- | --- | --- |
| **Candy Chute Club** | Drag the chute left or right, or tap a bin. Match the color and candy shape. Sort at least nine candies to win. | Drag the chute and send a candy rush into the right bins. Can you sort all twelve? |
| **Charm Stack Pop** | Pop the glowing clips, then turn the 3D tower to find the hidden ones. Pop all three layers to collect the charms. | Turn the tower, pop the clips, and reveal all three surprise charms. |
| **Plush Dunk Party** | Hold to charge and release when the meter hits the mint zone. Dunk into baskets at three heights. Get at least five baskets to win. | Hold, bounce, and dunk a plush bunny into three different hoops. Can you land a perfect round? |

## Build and serve

```sh
npm ci
npm run build
python3 -m http.server 8813
```

Open `http://localhost:8813/<game>/dist/`, where `<game>` is the directory name shown in this folder. Use `node build.mjs <game> --root-dist` to build just one game into a root `dist/` for a static hosting workspace. A standalone workspace contains the chosen game folder, `shared/`, `build.mjs`, and the package files. Its build script uses the chosen game and `--root-dist`.

## Assets and audio

- The candy chute uses the funnel and marble from [Marble Kit by Kenney](https://kenney.nl/assets/marble-kit), CC0. Charm Stack Pop and Plush Dunk Party use round components from [Brick Kit by Kenney](https://kenney.nl/assets/brick-kit), CC0. The selected models, associated textures, and license notices are in `shared/assets/`. Some meshes use game-specific materials so shapes and colors remain easy to match.
- Characters, playfields, and animation are original 3D work. The covers render models and scenes from the games. Audio cues are synthesized through Web Audio after interaction.
- Shared rendering uses Three.js r180 under its included MIT license.
