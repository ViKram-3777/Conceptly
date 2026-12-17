import { Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, Vector3 } from "three";
import { createPacer, createPainter } from "./painter";
import { FINISHES, outlineOf, SHAPES } from "./solidStage";

// The 3D card without WebGL. Same shapes, finishes and controls as solidStage.js.
export const createFlatSolidStage = (canvas) => {
  const context = canvas.getContext("2d");
  const paint = createPainter();
  const scene = new Scene();
  const solid = new Group();
  const material = new MeshStandardMaterial(FINISHES.clay);
  const mesh = new Mesh(SHAPES[0](), material);
  solid.add(mesh);
  solid.rotation.set(0.5, 0.4, 0);
  scene.add(solid);
  const camera = new PerspectiveCamera(32, 1, 0.1, 30);
  const spin = { x: 0.004, y: 0.016 };
  const point = new Vector3();
  let edges = outlineOf(0).attributes.position;
  let wire = false;
  let pop = 1;
  let ratio = 1;
  let size = [1, 1];

  const drawWire = () => {
    const { width, height } = canvas;
    const at = (i) => {
      point.fromBufferAttribute(edges, i).applyMatrix4(solid.matrixWorld).project(camera);
      return [(point.x * 0.5 + 0.5) * width, (0.5 - point.y * 0.5) * height];
    };
    context.beginPath();
    for (let i = 0; i < edges.count; i += 2) {
      context.moveTo(...at(i));
      context.lineTo(...at(i + 1));
    }
    context.strokeStyle = "#E4E9EE";
    context.lineWidth = ratio;
    context.stroke();
  };

  const stage = {
    alwaysRender: true,
    still: false,
    resize(width, height) {
      size = [width, height];
      ratio = Math.min(window.devicePixelRatio, 1.5) * pacer.scale;
      Object.assign(canvas, { width: Math.round(width * ratio), height: Math.round(height * ratio) });
      camera.aspect = width / height;
      camera.position.z = 6.4 / Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
      pacer.reset();
    },
    push(dx, dy) {
      spin.y = dx * 0.018;
      spin.x = dy * 0.018;
    },
    setShape(index) {
      mesh.geometry = SHAPES[index]();
      edges = outlineOf(index).attributes.position;
      pop = this.still ? 1 : 0.55;
      pacer.reset();
    },
    setFinish(name) {
      const finish = FINISHES[name];
      wire = !finish;
      mesh.visible = Boolean(finish);
      if (finish) material.setValues(finish);
      pacer.reset();
    },
    render(time) {
      pacer.run(time, () => {
        spin.x += ((this.still ? 0 : 0.004) - spin.x) * 0.08;
        spin.y += ((this.still ? 0 : 0.016) - spin.y) * 0.08;
        pop += (1 - pop) * 0.26;
        solid.rotation.x += spin.x;
        solid.rotation.y += spin.y;
        solid.scale.setScalar(pop);
        paint(context, scene, camera, canvas.width, canvas.height);
        if (wire) drawWire();
      });
    },
    dispose() {},
  };
  const pacer = createPacer(() => stage.resize(...size));
  return stage;
};
