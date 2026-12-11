import { cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('./', import.meta.url);
const dist = new URL('dist/', root);
await rm(dist, { force: true, recursive: true });
await mkdir(dist);
for (const entry of ['index.html', 'style.css', 'src', 'assets', 'vendor']) {
  await cp(new URL(entry, root), new URL(entry, dist), { recursive: true });
}
