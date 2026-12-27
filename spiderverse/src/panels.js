// Slanted comic panels that show a second and third view on top of the page.
import * as THREE from 'three';

// Corners as fractions of the page, starting bottom left, counter-clockwise.
const LAYOUTS = [
  { joint: 'head', corners: [[0.035, 0.54], [0.265, 0.60], [0.300, 0.955], [0.035, 0.955]], offset: [0.25, 0.10, 0.95], fov: 40 },
  { joint: 'footL', corners: [[0.750, 0.13], [0.965, 0.13], [0.965, 0.50], [0.715, 0.44]], offset: [0.55, -0.35, 0.90], fov: 46 },
];

export class Panels {
  constructor(print, figure) {
    this.print = print;
    this.figure = figure;
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 900);
    this.page = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1);
    this.views = LAYOUTS.map(layout => {
      const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
      const scene = new THREE.Scene();
      const ink = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x0d0519, depthTest: false }));
      const paper = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0xfffaf0, depthTest: false }));
      const picture = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: target.texture, depthTest: false }));
      [ink, paper, picture].forEach((mesh, i) => { mesh.renderOrder = i; mesh.frustumCulled = false; scene.add(mesh); });
      return { ...layout, target, scene, ink, paper, picture };
    });
  }

  setSize(width, height, pixel) {
    for (const view of this.views) {
      const xs = view.corners.map(c => c[0]), ys = view.corners.map(c => c[1]);
      const left = Math.min(...xs), bottom = Math.min(...ys);
      const w = Math.max(...xs) - left, h = Math.max(...ys) - bottom;
      view.target.setSize(Math.round(w * width), Math.round(h * height));
      const center = [xs, ys].map(v => v.reduce((a, b) => a + b) / 4);
      const shape = (mesh, grow) => {
        const corners = view.corners.map(([x, y]) => [
          x + Math.sign(x - center[0]) * grow * pixel / width,
          y + Math.sign(y - center[1]) * grow * pixel / height]);
        mesh.geometry.dispose();   // three.js does not free replaced attributes by itself
        mesh.geometry.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [x, y, 0]), 3));
        mesh.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(corners.flatMap(([x, y]) => [(x - left) / w, (y - bottom) / h]), 2));
        mesh.geometry.setIndex([0, 1, 2, 0, 2, 3]);
      };
      shape(view.ink, 11);
      shape(view.paper, 8);
      shape(view.picture, 0);
    }
  }

  draw(renderer, scene, mainCamera, { pixel, step, world, figure, mood }) {
    const aim = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    for (const view of this.views) {
      const { width, height } = view.target;
      this.figure.locate(view.joint, aim);
      if (view.joint === 'head') aim.add(offset.set(0, 0.12, 0.02).applyQuaternion(this.figure.turnOf('head', turn)));
      this.camera.position.copy(aim).add(offset.set(...view.offset).applyQuaternion(this.figure.turnOf(view.joint, turn)));
      this.camera.up.copy(mainCamera.up).applyQuaternion(mainCamera.quaternion);
      this.camera.fov = view.fov;
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(aim);
      this.print.render(scene, this.camera, {
        output: view.target, width, height, pixel, step,
        focus: this.camera.position.distanceTo(aim), center: { x: 0.5, y: 0.5 }, world, figure, mood,
      });
      renderer.autoClear = false;
      renderer.render(view.scene, this.page);
      renderer.autoClear = true;
    }
  }
}
