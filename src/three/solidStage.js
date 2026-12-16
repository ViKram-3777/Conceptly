import {
  Color,
  DirectionalLight,
  EdgesGeometry,
  HemisphereLight,
  IcosahedronGeometry,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  TorusGeometry,
  TorusKnotGeometry,
  WebGLRenderer,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const SHAPES = [
  () => new TorusKnotGeometry(0.86, 0.31, 180, 28),
  () => new IcosahedronGeometry(1.35, 0),
  () => new TorusGeometry(0.95, 0.45, 36, 72),
  () => new RoundedBoxGeometry(1.8, 1.8, 1.8, 6, 0.3),
];
// Coarser copies, so the wire finish shows the triangles a 3D model is made of
const WIRES = [
  () => new TorusKnotGeometry(0.86, 0.31, 72, 8),
  () => new IcosahedronGeometry(1.35, 0),
  () => new TorusGeometry(0.95, 0.45, 10, 28),
  () => new RoundedBoxGeometry(1.8, 1.8, 1.8, 2, 0.3),
];

export const FINISHES = {
  clay: { color: "#FF5A1F", roughness: 0.75, metalness: 0 },
  chrome: { color: "#E4E9EE", roughness: 0.08, metalness: 1 },
  wire: null,
};

export const outlineOf = (index) => {
  const source = WIRES[index]();
  const edges = new EdgesGeometry(source, 1);
  source.dispose();
  return edges;
};

export const createSolidStage = (canvas) => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  const maker = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = maker.fromScene(room, 0.03).texture;
  maker.dispose();
  room.dispose();

  const scene = new Scene();
  scene.environment = environment;
  scene.environmentIntensity = 0.8;
  scene.add(new HemisphereLight("#ffffff", "#0F4D3F", 0.6));
  const sun = new DirectionalLight("#ffffff", 1.8);
  sun.position.set(-3, 4, 5);
  scene.add(sun);

  const material = new MeshStandardMaterial(FINISHES.clay);
  const solid = new Mesh(SHAPES[0](), material);
  const wire = new LineSegments(outlineOf(0), new LineBasicMaterial({ color: "#E4E9EE" }));
  wire.visible = false;
  solid.rotation.set(0.5, 0.4, 0);
  scene.add(solid, wire);

  const camera = new PerspectiveCamera(32, 1, 0.1, 30);
  const spin = { x: 0.002, y: 0.008 };
  let pop = 1;

  return {
    alwaysRender: true, // visitors can turn it even with reduced motion; see `still`
    still: false,
    resize(width, height) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.z = 6.4 / Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
    },
    push(dx, dy) {
      spin.y = dx * 0.012;
      spin.x = dy * 0.012;
    },
    setShape(index) {
      solid.geometry.dispose();
      wire.geometry.dispose();
      solid.geometry = SHAPES[index]();
      wire.geometry = outlineOf(index);
      material.flatShading = index === 1;
      material.needsUpdate = true;
      pop = this.still ? 1 : 0.55;
    },
    setFinish(name) {
      const finish = FINISHES[name];
      solid.visible = Boolean(finish);
      wire.visible = !finish;
      if (!finish) return;
      material.color = new Color(finish.color);
      material.roughness = finish.roughness;
      material.metalness = finish.metalness;
    },
    render() {
      // Friction slows a throw to a gentle idle turn, or to a full stop if motion is reduced
      spin.x += ((this.still ? 0 : 0.002) - spin.x) * 0.04;
      spin.y += ((this.still ? 0 : 0.008) - spin.y) * 0.04;
      pop += (1 - pop) * 0.14;
      solid.rotation.x += spin.x;
      solid.rotation.y += spin.y;
      solid.scale.setScalar(pop);
      wire.rotation.copy(solid.rotation);
      wire.scale.copy(solid.scale);
      renderer.render(scene, camera);
    },
    dispose() {
      solid.geometry.dispose();
      wire.geometry.dispose();
      wire.material.dispose();
      material.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // give the graphics connection back at once
    },
  };
};
