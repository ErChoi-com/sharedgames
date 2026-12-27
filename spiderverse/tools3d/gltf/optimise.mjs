// Makes finished .glb files small and quick to draw, without anything a viewer needs an extra decoder for.
// Usage: node optimise.mjs <folder out> <file.glb> ...
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { Logger, NodeIO } from '@gltf-transform/core';
import { KHRMaterialsEmissiveStrength, KHRMaterialsUnlit, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import validator from 'gltf-validator';

const LINE = 'ink-line';       // the outline's material, named in blender/common.py
const [out, ...files] = process.argv.slice(2);
if (!out || !files.length) throw new Error('usage: node optimise.mjs <folder out> <file.glb> ...');
await MeshoptEncoder.ready;
await mkdir(out, { recursive: true });
const io = new NodeIO().setLogger(new Logger(Logger.Verbosity.WARN)).registerExtensions([KHRMaterialsEmissiveStrength, KHRMaterialsUnlit, KHRMeshQuantization]);

/** Ink is black whatever the light, so its hull needs no normals and no pen direction. */
function flattenLines(model) {
  const unlit = model.createExtension(KHRMaterialsUnlit).createUnlit();
  for (const mesh of model.getRoot().listMeshes()) {
    for (const part of mesh.listPrimitives()) {
      if (part.getMaterial()?.getName() !== LINE) continue;
      part.getMaterial().setExtension('KHR_materials_unlit', unlit);
      part.setAttribute('NORMAL', null);
      part.setAttribute('_ALONG', null);
    }
  }
}

/** Leaves the pen's direction out of parts that have none, and keeps the others in the range that whole numbers can store. */
function tidyDirections(model) {
  for (const mesh of model.getRoot().listMeshes()) {
    for (const part of mesh.listPrimitives()) {
      const along = part.getAttribute('_ALONG');
      if (!along) continue;
      const values = along.getArray();
      if (values.every(value => value === 0)) part.setAttribute('_ALONG', null);
      else along.setArray(values.map(value => Math.max(-1, Math.min(1, value))));
    }
  }
}

for (const file of files) {
  const model = await io.read(file);
  // `near` must be the scene that simple viewers show.
  const near = model.getRoot().listScenes().find(scene => scene.getName() === 'near');
  if (near) model.getRoot().setDefaultScene(near);
  flattenLines(model);
  tidyDirections(model);
  await model.transform(
    dedup({ keepUniqueNames: true }), weld(),     // inks keep their names, also where two have the same colour
    reorder({ encoder: MeshoptEncoder, target: 'performance' }),       // meshoptimizer: fewer vertices drawn twice
    quantize({ quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8, quantizationVolume: 'scene' }),
    prune(),
  );
  const bytes = await io.writeBinary(model);
  const { issues } = await validator.validateBytes(bytes, { uri: basename(file) });
  const bad = issues.messages.filter(({ severity }) => severity < 2);   // 0 error, 1 warning
  if (bad.length) throw new Error(`${file} is not valid glTF: ${JSON.stringify(bad.slice(0, 5), null, 1)}`);
  await writeFile(join(out, basename(file)), bytes);
}
console.log(`${files.length} models optimised into ${out}, all valid glTF`);
