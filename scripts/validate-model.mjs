import { readFile } from 'node:fs/promises';
import validator from 'gltf-validator';
const file = new URL('../models/ascent-hoodie.glb', import.meta.url);
const report = await validator.validateBytes(new Uint8Array(await readFile(file)));
const { numErrors, numWarnings, messages } = report.issues;
console.log(
  `Ascent GLB • ${report.info.totalTriangleCount} triangles, ${report.info.animationCount} animation • ${numErrors} errors, ${numWarnings} warnings`,
);
if (numErrors || numWarnings) {
  console.error(messages);
  process.exitCode = 1;
}
