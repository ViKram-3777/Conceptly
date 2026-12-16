import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  EdgesGeometry,
  Float32BufferAttribute,
  Fog,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// A little town that exists twice: as an outline drawing and as solid buildings.
// A line sweeps diagonally across it; behind the line the town is solid, ahead it is a sketch.

const SPACING = 3.1;
const LOTS = 5; // lots on each side of the centre
const WALLS = ["#FF5A1F", "#FFB3D1", "#E4E9EE", "#E4E9EE", "#0F4D3F", "#FFFFFF", "#10131A"];

const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

const paint = (geometry, color, windows = 0) => {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry;
  const { r, g, b } = new Color(color);
  const count = plain.attributes.position.count;
  plain.setAttribute("color", new Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3));
  plain.setAttribute("facade", new Float32BufferAttribute(new Array(count).fill(windows), 1));
  plain.deleteAttribute("uv");
  return plain;
};

// One entry per lot, so the 2D version can paint them one by one
export const buildParts = () => {
  const random = seeded(29);
  const parts = [];
  let solids;
  let edges;
  const add = (geometry, color, windows) => {
    edges.push(new EdgesGeometry(geometry, 25));
    solids.push(paint(geometry, color, windows));
  };

  for (let x = -LOTS; x <= LOTS; x++) {
    for (let z = -LOTS; z <= LOTS; z++) {
      solids = [];
      edges = [];
      const px = x * SPACING;
      const pz = z * SPACING;
      const roll = random();
      const color = WALLS[Math.floor(random() * WALLS.length)];
      const central = 1 - Math.min(1, Math.hypot(x, z) / (LOTS + 1));

      if (roll < 0.16) {
        // A small park
        for (let i = 0; i < 4; i++) {
          const tx = px + (random() - 0.5) * 1.6;
          const tz = pz + (random() - 0.5) * 1.6;
          const size = 0.34 + random() * 0.26;
          add(new CylinderGeometry(0.06, 0.06, 0.6, 5).translate(tx, 0.3, tz), "#10131A");
          add(new IcosahedronGeometry(size, 0).translate(tx, 0.55 + size, tz), "#0F4D3F");
        }
      } else if (roll < 0.42) {
        // A house with a pointed roof
        const height = 0.9 + random() * 0.5;
        add(new BoxGeometry(1.6, height, 1.6).translate(px, height / 2, pz), color, 1);
        add(
          new ConeGeometry(1.32, 0.9, 4).rotateY(Math.PI / 4).translate(px, height + 0.45, pz),
          color === "#FF5A1F" ? "#10131A" : "#FF5A1F"
        );
      } else if (roll < 0.52) {
        // A round tower
        const height = 2.2 + central * 3 + random();
        add(new CylinderGeometry(0.85, 0.85, height, 20).translate(px, height / 2, pz), color);
        add(new CylinderGeometry(0.95, 0.95, 0.18, 20).translate(px, height + 0.09, pz), "#FFFFFF");
      } else {
        // A block, sometimes with a smaller one on top
        const height = 1.2 + central * central * 6.5 * random() + random() * 1.2;
        add(new BoxGeometry(1.9, height, 1.9).translate(px, height / 2, pz), color, 1);
        if (random() > 0.45) {
          const top = 0.5 + random() * 1.1;
          add(new BoxGeometry(1.1, top, 1.1).translate(px, height + top / 2, pz), color, 1);
        }
      }
      parts.push({ solid: mergeGeometries(solids), outline: mergeGeometries(edges), lot: [px, pz] });
    }
  }
  return parts;
};

// The camera flight, the changing sky and the traffic
export const createTrip = () => {
  const camera = new PerspectiveCamera(34, 1, 0.5, 120);
  const from = new Vector3(0, 27, 19);
  const to = new Vector3(13, 7.5, 21);
  const look = new Vector3();
  const sketch = new Color("#0F4D3F");
  const day = new Color("#8FC7FF");
  const random = seeded(5);
  const cars = Array.from({ length: 34 }, (_, index) => ({
    index,
    street: (Math.floor(random() * LOTS * 2) - LOTS + 0.5) * SPACING,
    alongX: index % 2 === 0,
    offset: random() * 60,
    speed: 1.6 + random() * 1.8,
  }));
  const span = (LOTS * 2 + 2) * SPACING;
  let distance = 1;

  return {
    camera,
    background: sketch.clone(),
    near: 26,
    far: 62,
    resize(width, height) {
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      distance = MathUtils.clamp(1.35 / camera.aspect, 1, 1.45);
      this.near = 26 * distance;
      this.far = 62 * distance;
    },
    // Moves everything for progress p and returns where the sweep line is
    move(time, p) {
      const ease = p * p * (3 - 2 * p);
      camera.position.lerpVectors(from, to, ease).multiplyScalar(distance);
      camera.position.applyAxisAngle(camera.up, Math.sin(time * 0.15) * 0.08 + ease * 0.25);
      camera.lookAt(look.set(0, MathUtils.lerp(0, 3.2, ease), 0));
      this.background.lerpColors(sketch, day, MathUtils.smoothstep(p, 0.3, 0.85));
      return MathUtils.lerp(-24, 130, p < 0.8 ? (p / 0.8) * 0.3 : 0.3 + ((p - 0.8) / 0.2) ** 2 * 0.7);
    },
    cars(time) {
      return cars.map(({ index, street, alongX, offset, speed }) => {
        const along = ((offset + time * speed) % span) - span / 2;
        return alongX
          ? { index, alongX, x: along, z: street + 0.25 }
          : { index, alongX, x: street - 0.25, z: along };
      });
    },
  };
};

// Adds "only draw the part behind (or ahead of) the sweep line" to a built-in material
const sweepable = (material, reveal, { behind, windows }) => {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uReveal = reveal;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
         varying vec3 vPlace; ${windows ? "attribute float facade; varying float vFacade;" : ""}`
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
         vec4 place = vec4(transformed, 1.0);
         #ifdef USE_INSTANCING
           place = instanceMatrix * place;
         #endif
         vPlace = (modelMatrix * place).xyz; ${windows ? "vFacade = facade;" : ""}`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
         uniform float uReveal; varying vec3 vPlace; ${windows ? "varying float vFacade;" : ""}`
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
         float line = vPlace.x * 0.75 + vPlace.z * 0.5 - vPlace.y * 0.35;
         if (${behind ? "line > uReveal" : "line < uReveal"}) discard;
         ${
           windows
             ? `vec2 pane = vec2(fract((vPlace.x + vPlace.z) * 2.1), fract(vPlace.y * 1.9));
                float glass = step(0.3, pane.x) * step(pane.x, 0.72) * step(0.28, pane.y) * step(pane.y, 0.74);
                float wall = 1.0 - step(0.5, abs(normalize(cross(dFdx(vPlace), dFdy(vPlace))).y));
                diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45 + vec3(0.05, 0.1, 0.16), glass * wall * vFacade);`
             : ""
         }
         ${behind ? "diffuseColor.rgb = mix(vec3(1.0, 0.1, 0.012), diffuseColor.rgb, smoothstep(0.0, 0.35, uReveal - line));" : ""}`
      );
  };
  return material;
};

export const createTownStage = (canvas) => {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // nothing that casts a shadow ever moves
  renderer.shadowMap.needsUpdate = true;

  const reveal = { value: -20 };
  const trip = createTrip();
  const { camera } = trip;
  const scene = new Scene();
  scene.background = trip.background;
  scene.fog = new Fog(trip.background.clone(), trip.near, trip.far);

  const parts = buildParts();
  const solid = mergeGeometries(parts.map((part) => part.solid));
  const outline = mergeGeometries(parts.map((part) => part.outline));
  const town = new Mesh(
    solid,
    sweepable(new MeshLambertMaterial({ vertexColors: true }), reveal, { behind: true, windows: true })
  );
  town.castShadow = true;
  town.receiveShadow = true;
  const lines = new LineSegments(
    outline,
    sweepable(new LineBasicMaterial({ color: "#E4E9EE" }), reveal, { behind: false })
  );
  const ground = new Mesh(
    new PlaneGeometry(160, 160).rotateX(-Math.PI / 2),
    sweepable(new MeshLambertMaterial({ color: "#C9D9E6" }), reveal, { behind: true })
  );
  ground.receiveShadow = true;
  scene.add(town, lines, ground);

  // Cars drive along the streets between the lots
  const total = trip.cars(0).length;
  const fleet = new InstancedMesh(
    new BoxGeometry(0.62, 0.3, 0.3).translate(0, 0.17, 0),
    sweepable(new MeshLambertMaterial({ color: "#ffffff" }), reveal, { behind: true }),
    total
  );
  const carColors = ["#FF5A1F", "#FFFFFF", "#10131A", "#FFB3D1"].map((c) => new Color(c));
  for (let i = 0; i < total; i++) fleet.setColorAt(i, carColors[i % carColors.length]);
  fleet.frustumCulled = false;
  scene.add(fleet);
  const matrix = new Matrix4();

  scene.add(new HemisphereLight("#ffffff", "#8FC7FF", 1.9));
  const sun = new DirectionalLight("#fff4e6", 2.4);
  sun.position.set(-14, 22, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, far: 70 });
  scene.add(sun);

  return {
    progress: 0, // 0 = sketch from above, 1 = finished town at eye level
    resize(width, height) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.setSize(width, height, false);
      trip.resize(width, height);
      scene.fog.near = trip.near;
      scene.fog.far = trip.far;
    },
    render(time) {
      reveal.value = trip.move(time, this.progress);
      scene.fog.color.copy(trip.background);
      trip.cars(time).forEach((car) => {
        matrix.makeRotationY(car.alongX ? 0 : Math.PI / 2).setPosition(car.x, 0, car.z);
        fleet.setMatrixAt(car.index, matrix);
      });
      fleet.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      fleet.dispose();
      sun.shadow.map?.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // give the graphics connection back at once
    },
  };
};
