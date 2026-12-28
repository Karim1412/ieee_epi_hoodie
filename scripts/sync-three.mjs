// Refresh the browser-ready copies when changing the pinned Three.js version.
import { copyFile, mkdir } from 'node:fs/promises';
const src = new URL('../node_modules/three/', import.meta.url);
const dest = new URL('../vendor/three/', import.meta.url);
await mkdir(dest, { recursive: true });
for (const name of ['three.module.min.js', 'three.core.min.js']) {
  await copyFile(new URL('build/' + name, src), new URL(name, dest));
}
await copyFile(new URL('LICENSE', src), new URL('THREE-LICENSE.txt', dest));
console.log('Updated the local Three.js modules and license.');
