# December 26 • Pocket Arcade

Run `node build.mjs` and serve each title's dist directory via HTTP. To export standalone Loopit packages, pass an empty absolute output directory as the first argument. The catalog order is Claw Crush, Boba Rush and Locker Avalanche.

Each game uses its own play.js plus the shared Pocket Six rendering and input helpers, procedural geometry and Web Audio cues. The backing loop is the original Little Days Sound recording. Three.js is vendored under its MIT license in shared/LICENSE. No remote assets are required.
