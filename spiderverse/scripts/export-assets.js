// Writes the kit to assets/: props as .glb, artwork as .svg. Run with: npm run assets
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import * as THREE from 'three';
import opentype from 'opentype.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { INKS } from '../src/kit/inks.js';
import { PROPS, buildProp } from '../src/kit/props.js';
import { STICKERS, WORDS, wordSticker } from '../src/kit/stickers.js';

// GLTFExporter only uses the browser's FileReader to turn a Blob into bytes.
globalThis.FileReader = class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then(buffer => {
      this.result = buffer;
      this.onloadend();
    });
  }
};

const out = new URL('../assets/', import.meta.url);
const folder = async name => {
  const url = new URL(`${name}/`, out);
  await mkdir(url, { recursive: true });
  return url;
};

const props = await folder('props');
for (const name of Object.keys(PROPS)) {
  const group = new THREE.Group();
  group.name = name;
  for (const { ink, geometry } of buildProp(name)) {
    const { color, glow = false } = INKS[ink];
    const material = new THREE.MeshStandardMaterial({ name: ink, color, roughness: 1, metalness: 0, emissive: glow ? color : 0x000000 });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${name}-${ink}`;
    group.add(mesh);
  }
  await writeFile(new URL(`${name}.glb`, props), Buffer.from(await new GLTFExporter().parseAsync(group, { binary: true })));
}

const effects = await folder('effects');
for (const [name, draw] of Object.entries(STICKERS)) await writeFile(new URL(`${name}.svg`, effects), draw(), 'utf8');

const words = await folder('words');
const fontFile = await readFile(new URL('./fonts/Bangers-Regular.ttf', import.meta.url));
const font = opentype.parse(fontFile.buffer.slice(fontFile.byteOffset, fontFile.byteOffset + fontFile.byteLength));
const SIZE = 210;
for (const [name, [text, color, tilt]] of Object.entries(WORDS)) {
  let x = 0;
  const letters = [...text].map(character => {
    const letter = { d: font.getPath(character, 0, 0, SIZE).toPathData(1), x };
    x += font.getAdvanceWidth(character, SIZE) + 8;
    return letter;
  });
  await writeFile(new URL(`${name}.svg`, words), wordSticker(letters, x, color, tilt), 'utf8');
}
console.log(`${Object.keys(PROPS).length} props, ${Object.keys(STICKERS).length} effects, ${Object.keys(WORDS).length} words`);
