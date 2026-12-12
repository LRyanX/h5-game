import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const games = {
  'candy-chute-club': { TITLE: 'Candy Chute Club', BG: '#ffccd9', INK: '#4b1643', ACCENT: '#ffae60' },
  'charm-stack-pop': { TITLE: 'Charm Stack Pop', BG: '#cdbffd', INK: '#312258', ACCENT: '#b6f0e1' },
  'plush-dunk-party': { TITLE: 'Plush Dunk Party', BG: '#fbd1a8', INK: '#44244b', ACCENT: '#ffd76a' },
};
const command = process.argv.slice(2);
const rootDist = command.includes('--root-dist');
const names = command.filter(value => value !== '--root-dist');
const entries = names.length ? names : Object.keys(games);
if (rootDist && entries.length !== 1) throw new Error('Choose one game for a standalone build');
const base = new URL('./', import.meta.url);
const shell = await readFile(new URL('shared/index.html', base), 'utf8');

for (const entry of entries) {
  if (!games[entry]) throw new Error('Unknown game: ' + entry);
  const current = new URL(entry + '/', base);
  const dist = new URL('dist/', rootDist ? base : current);
  await rm(dist, { recursive: true, force: true });
  await mkdir(new URL('shared/', dist), { recursive: true });
  const html = shell.replace(/\{\{([A-Z]+)\}\}/g, (_, key) => games[entry][key]);
  await Promise.all([
    writeFile(new URL('index.html', dist), html),
    cp(new URL('game.js', current), new URL('game.js', dist)),
    cp(new URL('shared/game.css', base), new URL('shared/game.css', dist)),
    cp(new URL('shared/game.js', base), new URL('shared/game.js', dist)),
    cp(new URL('shared/vendor/', base), new URL('shared/vendor/', dist), {recursive:true}),
    cp(new URL('shared/assets/', base), new URL('shared/assets/', dist), {recursive:true,force:true}),
  ]);
}
