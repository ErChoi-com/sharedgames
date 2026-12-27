// Writes the props to assets/props/ as .glb, and removes files no prop names any more. Run with: npm run assets
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { INKS } from '../src/kit/inks.js';
import { PROPS, buildProp } from '../src/kit/props.js';

// GLTFExporter only uses the browser's FileReader to turn a Blob into bytes.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buffer => {
      this.result = buffer;
      this.onloadend();
    });
  }
};

const folder = new URL('../assets/props/', import.meta.url);
await mkdir(folder, { recursive: true });

const names = Object.keys(PROPS);
for (const name of names) {
  const group = new THREE.Group();
  group.name = name;
  for (const { ink, geometry } of buildProp(name)) {
    const { color, glow = false } = INKS[ink];
    const material = new THREE.MeshStandardMaterial({ name: ink, color, roughness: 1, metalness: 0, emissive: glow ? color : 0x000000 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${name}-${ink}`;
    group.add(mesh);
  }
  await writeFile(new URL(`${name}.glb`, folder), Buffer.from(await new GLTFExporter().parseAsync(group, { binary: true })));
}

const wanted = new Set(names.map(name => `${name}.glb`));
const stale = (await readdir(folder)).filter(file => !wanted.has(file));
for (const file of stale) await rm(new URL(file, folder));
console.log(`${names.length} props written, ${stale.length} old files removed`);
