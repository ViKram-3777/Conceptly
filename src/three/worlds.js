import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Scene,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector3,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Four small 3D worlds for the hero. Each one is a ring, so the preview tile
// can sit in the middle without covering anything.

const INK = "#10131A";
const FOG = "#E4E9EE";
const TANGERINE = "#FF5A1F";
const KELP = "#0F4D3F";
const SKY = "#8FC7FF";
const PETAL = "#FFB3D1";

const plastic = (color, roughness = 0.28) => new MeshStandardMaterial({ color, roughness });

// Repeatable pseudo-random numbers, so a world looks the same on every visit
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const wordTexture = (word, color, condensed) => {
  const canvas = document.createElement("canvas");
  const draw = canvas.getContext("2d");
  const font = `900 ${condensed ? "extra-condensed" : "expanded"} 420px "Archivo Variable"`;
  draw.font = font;
  const box = draw.measureText(word);
  canvas.width = Math.ceil(box.actualBoundingBoxLeft + box.actualBoundingBoxRight) + 8;
  canvas.height = Math.ceil(box.actualBoundingBoxAscent + box.actualBoundingBoxDescent) + 8;
  draw.font = font;
  draw.fillStyle = color;
  draw.fillText(word, box.actualBoundingBoxLeft + 4, box.actualBoundingBoxAscent + 4);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
};

const thinking = (group, lite) => {
  const count = lite ? 130 : 260;
  const random = seeded(11);
  const mesh = new InstancedMesh(new SphereGeometry(1, 20, 14), plastic("#ffffff", 0.22), count);
  const colors = [FOG, FOG, PETAL, PETAL, KELP, INK, SKY].map((c) => new Color(c));
  const balls = Array.from({ length: count }, (_, i) => {
    mesh.setColorAt(i, colors[Math.floor(random() * colors.length)]);
    const tube = Math.sqrt(random()) * 0.72;
    return {
      angle: random() * Math.PI * 2,
      tube,
      around: random() * Math.PI * 2,
      size: 0.08 + random() ** 2.4 * 0.36,
      speed: 0.6 + random() * 0.8,
      offset: new Vector3(),
    };
  });
  group.add(mesh);

  const matrix = new Matrix4();
  const spin = new Quaternion();
  const position = new Vector3();
  const scale = new Vector3();
  const push = new Vector3();

  return (time, pointer, energy) => {
    const swell = 1 + energy * 0.35;
    balls.forEach((ball, i) => {
      const angle = ball.angle + time * 0.12;
      const around = ball.around + time * 0.35 * ball.speed;
      const reach = 1.95 + Math.cos(around) * ball.tube * swell;
      position.set(Math.cos(angle) * reach, Math.sin(angle) * reach, Math.sin(around) * ball.tube * swell);
      // The cursor pushes balls aside; they drift back on their own
      push.set(position.x - pointer.x, position.y - pointer.y, 0);
      const near = Math.max(0, 1 - push.length() / 1.1);
      push.normalize().multiplyScalar(near * 0.75).setZ(near * 0.5);
      ball.offset.lerp(push, 0.12);
      position.add(ball.offset);
      // A "thought" travels around the ring and lights up whatever it passes
      const thought = Math.max(0, Math.cos(angle - time * 1.5)) ** 12;
      scale.setScalar(ball.size * (1 + thought * 0.65));
      mesh.setMatrixAt(i, matrix.compose(position, spin, scale));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
};

const stacking = (group, lite) => {
  const rings = lite ? [1.35, 1.8, 2.25] : [1.3, 1.62, 1.94, 2.26, 2.58];
  const slots = rings.flatMap((radius, ring) => {
    const total = Math.floor((radius * Math.PI * 2) / (lite ? 0.36 : 0.29));
    return Array.from({ length: total }, (_, i) => ({ radius, ring, angle: (i / total) * Math.PI * 2 }));
  });
  const size = lite ? 0.27 : 0.22;
  const mesh = new InstancedMesh(
    new RoundedBoxGeometry(size, 1, size, 2, 0.04).translate(0, 0.5, 0),
    plastic("#ffffff", 0.35),
    slots.length
  );
  const low = new Color("#2F9E7E");
  const high = new Color(FOG);
  const hot = new Color(TANGERINE);
  const color = new Color();
  const stage = new Group();
  stage.rotation.x = 0.95;
  stage.position.y = -0.15;
  stage.add(mesh);
  group.add(stage);

  const matrix = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const position = new Vector3();
  const scale = new Vector3();

  return (time, pointer, energy) => {
    stage.rotation.y = time * 0.08;
    const aim = Math.atan2(-pointer.y, pointer.x) - stage.rotation.y;
    const reach = Math.min(1, Math.hypot(pointer.x, pointer.y) / 1.5);
    slots.forEach((slot, i) => {
      const wave =
        Math.sin(slot.angle * 3 + time * 1.1 + slot.ring * 0.5) * 0.5 +
        Math.sin(slot.angle * 5 - time * 0.8) * 0.3;
      const lift = Math.max(0, Math.cos(slot.angle + aim)) ** 8 * reach;
      const height = 0.16 + Math.max(0, wave + 0.5) * 0.62 + lift * 0.9 + energy * 0.8;
      position.set(Math.cos(slot.angle) * slot.radius, 0, Math.sin(slot.angle) * slot.radius);
      turn.setFromAxisAngle(up, -slot.angle);
      scale.set(1, height, 1);
      mesh.setMatrixAt(i, matrix.compose(position, turn, scale));
      color.lerpColors(low, high, Math.min(1, height * 0.85));
      if (height > 1.02) color.lerp(hot, Math.min(1, (height - 1.02) * 5));
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };
};

// A closed band whose cross-section makes a full turn on its way around the ring
const twistedBand = (along, across) => {
  const points = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= along; i++) {
    const a = (i / along) * Math.PI * 2;
    const radius = 1.95 + Math.sin(a * 3) * 0.16;
    const lift = Math.cos(a * 2) * 0.3;
    for (let j = 0; j <= across; j++) {
      const b = (j / across) * Math.PI * 2;
      const x = Math.cos(b) * 0.62;
      const y = Math.sin(b) * 0.17;
      const out = x * Math.cos(a * 2) - y * Math.sin(a * 2);
      const depth = x * Math.sin(a * 2) + y * Math.cos(a * 2);
      points.push(Math.cos(a) * (radius + out), Math.sin(a) * (radius + out), depth + lift);
      uvs.push(i / along, j / across);
      if (i < along && j < across) {
        const p = i * (across + 1) + j;
        index.push(p, p + across + 1, p + 1, p + across + 1, p + across + 2, p + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
};

const looping = (group, lite, flat) => {
  const flow = { value: 0 };
  const material = plastic("#ffffff", 0.2);
  material.defines = { USE_UV: "" };
  material.side = 2;
  const stripes = [FOG, TANGERINE, INK].map((c) => new Color(c));
  material.userData = { flow, stripes }; // read by painter.js
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFlow = flow;
    shader.uniforms.uStripes = { value: stripes };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uFlow;\nuniform vec3 uStripes[3];")
      .replace(
        "#include <color_fragment>",
        `float band = fract(vUv.x * 12.0 + uFlow) * 3.0;
         float soft = fwidth(vUv.x * 36.0);
         vec3 stripe = mix(uStripes[0], uStripes[1], smoothstep(1.0 - soft, 1.0, band));
         stripe = mix(stripe, uStripes[2], smoothstep(2.0 - soft, 2.0, band));
         stripe = mix(stripe, uStripes[0], smoothstep(3.0 - soft, 3.0, band));
         diffuseColor.rgb = stripe;`
      );
  };
  const band = flat ? twistedBand(288, 8) : twistedBand(lite ? 200 : 360, lite ? 24 : 40);
  const mesh = new Mesh(band, material);
  group.add(mesh);

  let travelled = 0;
  let last = 0;
  return (time, pointer, energy) => {
    const speed = 0.35 + energy * 4 + Math.min(1.2, Math.abs(pointer.x) * 0.3);
    travelled += Math.min(0.05, time - last) * speed;
    last = time;
    flow.value = -travelled;
    mesh.rotation.z = time * 0.1;
    mesh.rotation.x = Math.sin(time * 0.4) * 0.25 + pointer.y * 0.08;
    mesh.rotation.y = Math.cos(time * 0.35) * 0.25 + pointer.x * 0.08;
  };
};

const starShape = () => {
  const shape = new Shape();
  for (let i = 0; i < 10; i++) {
    const radius = i % 2 ? 0.26 : 0.55;
    const angle = (i / 10) * Math.PI * 2 + Math.PI / 2;
    shape[i ? "lineTo" : "moveTo"](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  shape.closePath();
  const bevel = { depth: 0.14, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 5 };
  return new ExtrudeGeometry(shape, bevel).center();
};

const shaping = (group) => {
  const parts = [
    [new RoundedBoxGeometry(0.85, 0.85, 0.85, 5, 0.16), TANGERINE],
    [new SphereGeometry(0.5, 40, 28), KELP],
    [new TorusGeometry(0.4, 0.19, 24, 48), FOG],
    [starShape(), INK],
    [new CapsuleGeometry(0.27, 0.55, 10, 28), SKY],
    [new IcosahedronGeometry(0.56, 0), TANGERINE],
    [new TorusGeometry(0.4, 0.19, 24, 48), KELP],
    [new ConeGeometry(0.5, 0.85, 40), FOG],
    [new RoundedBoxGeometry(0.75, 0.75, 0.75, 5, 0.16), INK],
  ];
  const meshes = parts.map(([geometry, color], i) => {
    const mesh = new Mesh(geometry, plastic(color, 0.24));
    mesh.material.flatShading = geometry.type === "IcosahedronGeometry";
    mesh.userData = { angle: (i / parts.length) * Math.PI * 2, spin: i, size: 1 };
    group.add(mesh);
    return mesh;
  });

  return (time, pointer, energy) => {
    meshes.forEach((mesh, i) => {
      const data = mesh.userData;
      const angle = data.angle - time * 0.14;
      const radius = 2.02 + Math.sin(time * 0.7 + i * 2.1) * 0.16 + energy * 0.5;
      mesh.position.set(
        Math.cos(angle) * radius,
        Math.sin(angle) * radius,
        Math.sin(time * 0.6 + i * 1.7) * 0.45
      );
      const gap = Math.hypot(mesh.position.x - pointer.x, mesh.position.y - pointer.y);
      const near = Math.max(0, 1 - gap / 1.2);
      data.spin += 0.006 + near * 0.09 + energy * 0.12;
      data.size += (1 + near * 0.4 - data.size) * 0.12;
      mesh.rotation.set(data.spin * 0.8, data.spin, data.spin * 0.3);
      mesh.scale.setScalar(data.size);
    });
  };
};

export const WORLD_SETUP = [
  { word: "THINK", ground: TANGERINE, ink: INK, build: thinking },
  { word: "STACK", ground: KELP, ink: SKY, build: stacking },
  { word: "LOOP", ground: SKY, ink: INK, build: looping },
  { word: "SHAPE", ground: PETAL, ink: TANGERINE, build: shaping },
];

export const createWorld = ({ word, ground, ink, build }, { lite, flat, environment = null }) => {
  const scene = new Scene();
  scene.background = new Color(ground);
  scene.environment = environment;
  scene.environmentIntensity = 0.42;
  scene.add(new HemisphereLight("#ffffff", ground, 0.75));
  const sun = new DirectionalLight("#ffffff", 1.7);
  sun.position.set(-3, 5, 6);
  scene.add(sun);

  const group = new Group();
  scene.add(group);
  const animate = build(group, lite, flat);

  const sign = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ transparent: true, toneMapped: false })
  );
  sign.position.z = -1.6;
  scene.add(sign);
  let signMode = null;
  const local = { x: 0, y: 0 };

  return {
    scene,
    energy: 0,
    layout(camera, aspect, height = 900) {
      const halfView = Math.tan((camera.fov * Math.PI) / 360);
      const condensed = aspect < 0.9;
      if (signMode !== condensed) {
        signMode = condensed;
        sign.material.map?.dispose();
        sign.material.map = wordTexture(word, ink, condensed);
        sign.material.needsUpdate = true;
      }
      const image = sign.material.map.image;
      const viewHeight = 2 * halfView * (camera.position.z - sign.position.z);
      const viewWidth = viewHeight * aspect;
      // Fill the width, but never take more than 40% of the height
      const width = Math.min(viewWidth * 0.95, viewHeight * 0.4 * (image.width / image.height));
      const tall = (width * image.height) / image.width;
      sign.scale.set(width, tall, 1);
      sign.position.y = -viewHeight / 2 + tall / 2 + viewWidth * 0.025;
      // Leave room for the text: beside the ring on wide screens, above it on tall ones
      const frontHeight = 2 * halfView * camera.position.z;
      const frontWidth = frontHeight * aspect;
      const textWidth = (350 / height) * frontHeight;
      const room = condensed
        ? frontWidth * (frontWidth * height > 600 * frontHeight || height < 700 ? 0.72 : 1.12)
        : aspect < 1.25
          ? frontWidth * 0.55 // nearly square windows: the ring may tuck in behind the text a little
          : frontWidth - textWidth * 1.5;
      group.scale.setScalar(Math.min(0.92, Math.max(0.35, room / 5.4)));
    },
    update(time, pointer) {
      local.x = pointer.x / group.scale.x;
      local.y = pointer.y / group.scale.x;
      group.rotation.y = pointer.x * 0.05;
      group.rotation.x = -pointer.y * 0.05;
      animate(time, local, this.energy);
    },
    dispose() {
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.map?.dispose();
        object.material?.dispose();
        object.dispose?.();
      });
    },
  };
};
