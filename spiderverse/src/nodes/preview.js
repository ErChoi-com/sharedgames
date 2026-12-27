// The live picture beside the graph: one subject on a disc, printed by the graph or painted with it.
import { madeOf } from '../shaders/layers-made.js';
import * as THREE from 'three';
import { PrintRenderer, inkMaterial } from '../print.js';
import { INKS } from '../kit/inks.js';
import { PROP_THEMES, buildProp } from '../kit/props.js';
import { LOOKS } from '../looks.js';
import { compileSurfaceGraph } from './compile.js';
import { GraphPrint } from './graph-print.js';

const RAD = Math.PI / 180;
const [HOUSE_LOOK] = Object.keys(LOOKS);
const FLAT = 'void surface(inout vec3 color, inout float glow, inout float id) { color = uFlat; id = uOrder; key = n * 0.16; }';
const spaced = name => name.replace(/[-_]+/g, ' ');

/** Subjects by theme: { theme: [[id, name], ...] }. Characters are added when they load. */
export async function listSubjects() {
  const { CAST } = await import('../cast.js');
  return {
    Characters: Object.keys(CAST).map(key => [`cast:${key}`, CAST[key].name]),
    ...Object.fromEntries(Object.entries(PROP_THEMES).map(([theme, names]) => [theme[0].toUpperCase() + theme.slice(1), names.map(name => [`prop:${name}`, spaced(name)])])),
  };
}

function kitMaterials() {
  const names = Object.keys(INKS);
  return Object.fromEntries(names.map((name, i) => [name, inkMaterial(/* glsl */`
    void surface(inout vec3 color, inout float glow, inout float id) { color = uInk; glow = uGlow; id = uOrder; key = cameraKey(); brushSize = 0.25; }`, {
    uInk: { value: new THREE.Color(INKS[name].color) }, uMade: { value: madeOf(INKS[name].made ?? 'paint') }, uGlow: { value: INKS[name].glow ? 1 : 0 }, uOrder: { value: (i + 1) / (names.length + 1) },
  })]));
}

/** Each builder gives { object, box, update?(seconds) }. */
async function buildSubject(id, materials) {
  const [kind, name] = id.split(':');
  if (kind === 'prop') {
    const object = new THREE.Group();
    for (const { ink, geometry } of buildProp(name)) object.add(new THREE.Mesh(geometry, materials[ink]));
    return { object, box: new THREE.Box3().setFromObject(object) };
  }
  const [{ CAST }, { Figure, POSES }, { loadPeople }] = await Promise.all([import('../cast.js'), import('../figure.js'), import('../people.js')]);
  await loadPeople([name]);
  const figure = new Figure(CAST[name]), [low, high] = CAST[name].box, wind = new THREE.Vector3(-0.8, 0.25, -0.5).normalize();
  return {
    object: figure.group, box: new THREE.Box3(new THREE.Vector3(low[0] * 0.6, low[1], low[2]), new THREE.Vector3(high[0] * 0.6, high[1], high[2])),
    update(seconds) { figure.pose(POSES.stand, POSES.stand, 0, seconds * 5); figure.drawScarf(seconds, wind); },
  };
}

export class Preview {
  #subjects = new Map();   // models take long to build, so they are kept
  #subject = null;
  #surface = null;         // { source, material, uniforms } when the graph paints the subject
  #mode = 'page';

  /** onShaderError gets a message when the graphics driver refuses the GLSL. */
  constructor(canvas, onShaderError) {
    THREE.ColorManagement.enabled = false;   // inks are already the colours to show
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.debug.onShaderError = (gl, program, vertex, fragment) => onShaderError(gl.getShaderInfoLog(fragment) || gl.getProgramInfoLog(program) || 'unknown reason');
    this.graphPrint = new GraphPrint(this.renderer);
    this.materials = kitMaterials();
    this.view = { azimuth: 32, elevation: 12, step: 1 };
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 900);
    this.scene = new THREE.Scene();
    this.holder = new THREE.Group();
    this.back = new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), inkMaterial(FLAT, { uFlat: { value: new THREE.Color('#ffd98a') }, uOrder: { value: 0 } }, THREE.BackSide));
    this.floor = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.05, 72).translate(0, -0.025, 0), inkMaterial(FLAT, { uFlat: { value: new THREE.Color('#f78f4e') }, uOrder: { value: 0.015 } }));
    for (const { material } of [this.back, this.floor]) material.uniforms.uPaint = { value: 0 };
    this.scene.add(this.holder, this.back, this.floor);
    this.city = null;
  }

  async setSubject(id) {
    this.wanted = id;
    if (!this.#subjects.has(id)) this.#subjects.set(id, buildSubject(id, this.materials));
    const subject = await this.#subjects.get(id);
    if (this.wanted !== id) return;   // another choice came while this one was built
    this.#dress(false);
    this.#subject = subject;
    this.holder.clear();
    this.holder.add(subject.object);
    this.#dress(this.#mode === 'surface');
  }

  async setBackdrop(inCity) {
    if (inCity && !this.city) {
      const { City } = await import('../city.js');
      this.city = new City();
      this.scene.add(this.city.group);
    }
    if (this.city) this.city.group.visible = inCity;
    this.back.visible = !inCity;
  }

  // Puts the graph's paint on the subject, or gives the subject its own inks back.
  #dress(on) {
    this.#subject?.object.traverse(mesh => {
      if (!mesh.isMesh) return;
      mesh.userData.own ??= mesh.material;
      mesh.material = on && this.#surface ? this.#surface.material : mesh.userData.own;
    });
  }

  /** Shows a page graph. `whole` is the rest of its look: line, slip, cutout. */
  setPage(graph, whole) {
    this.graphPrint.setGraph(graph, whole);
    this.#mode = 'page';
    this.#dress(false);
  }

  setSurface(graph) {
    const { surface, uniforms } = compileSurfaceGraph(graph);
    if (surface !== this.#surface?.source) {
      this.#surface?.uniforms.uGraph.value.dispose();
      this.#surface?.material.dispose();
      this.#surface = { source: surface, uniforms, material: inkMaterial(surface, uniforms) };
    } else {
      this.#surface.uniforms.uGraph.value.dispose();
      this.#surface.uniforms.uGraph.value = uniforms.uGraph.value;
    }
    this.housePrint ??= new PrintRenderer(this.renderer, { looks: { [HOUSE_LOOK]: LOOKS[HOUSE_LOOK] } });
    this.#mode = 'surface';
    this.#dress(true);
  }

  draw() {
    const pixels = Math.min(devicePixelRatio, 1.5), width = Math.round(this.canvas.clientWidth * pixels), height = Math.round(this.canvas.clientHeight * pixels);
    if (!this.#subject || width < 2 || height < 2) return;
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.renderer.setSize(width, height, false);
      this.graphPrint.dropTargets();
      this.housePrint?.dropTargets();
    }
    const { azimuth, elevation, step } = this.view, seconds = step / 12;
    this.#subject.update?.(seconds);
    this.city?.update(seconds, 0);
    if (this.#surface) this.#surface.uniforms.uStep.value = step;
    const distance = this.#place(width / height, azimuth * RAD, elevation * RAD);
    const options = { width, height, pixel: Math.max(0.6, this.canvas.clientHeight / 620) * pixels, step, focus: distance, center: { x: 0.5, y: 0.5 } };
    if (this.#mode === 'page') this.graphPrint.render(this.scene, this.camera, options);
    else this.housePrint.render(this.scene, this.camera, { ...options, world: HOUSE_LOOK, figure: HOUSE_LOOK });
  }

  // Scales the subject to a radius of one metre and moves the camera until all of it is seen.
  #place(aspect, a, e) {
    const { box } = this.#subject, size = box.getSize(new THREE.Vector3()), scale = 2 / size.length(), half = size.y / 2 * scale;
    const disc = Math.max(Math.hypot(size.x, size.z) / 2 * scale * 1.12, half * 0.48);
    this.holder.scale.setScalar(scale);
    this.holder.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-scale);
    this.floor.position.y = -half;
    this.floor.scale.set(disc, 1, disc);
    const slope = Math.tan(this.camera.fov * RAD / 2), seen = half * Math.cos(e) + disc * Math.sin(Math.abs(e));
    const distance = Math.max(seen * 1.1 / slope, disc * 1.06 / (slope * aspect)) + disc * 0.6;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(distance);
    this.camera.lookAt(0, 0, 0);
    this.camera.updateMatrixWorld();
    return distance;
  }
}
