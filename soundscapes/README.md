# Soundscapes & Pocket Locks

Use Node 22+ from this directory. Run `node build.mjs`, serve this folder over HTTP and open any slug's dist/index.html. Run `node build.mjs pack` to make ten independent source folders under packages. Each package has its own package.json and builds with `node build.mjs <slug>`. Keep each package separate. Code in core.js and the two mode files is shared, catalog.json selects the visualizer or puzzle and palette. Three.js is copied with its MIT LICENSE from ../overseas-3d/shared/vendor. The phone puzzles use synthetic codes and never access device information or credentials.

## Listening

Five visualizers use the actual recording's spectrum via Web Audio. Each starts on a different track. Tap the scene to play a chime, drag to change the view. FX switches the synthesized interaction sounds. Native haptics are optional on devices that expose the Vibration API. No microphone or media library permission is required.

## Recording credits

The five complete, unmodified MP3 files are by Josh Woodward. Each source lists Creative Commons Attribution 4.0 International (https://creativecommons.org/licenses/by/4.0/). The app shows artist, track, source and license. Interaction sounds are synthesized separately. For file names see songs.json. The original files were verified against Internet Archive metadata.

- [Perfect Recipe](https://archive.org/details/josh-woodward-perfect-recipe)
- [Better Days, from Sandcastles](https://archive.org/details/josh-woodward-sandcastles)
- [A Thousand Years](https://archive.org/details/josh-woodward-athousand-years)
- [The Merrier](https://archive.org/details/josh-woodward-the-merrier)
- [Words We Will Remember](https://archive.org/details/josh-woodward-words-we-will-remember)
