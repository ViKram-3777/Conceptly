import {
  HalfFloatType,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createWorld, WORLD_SETUP } from "./worlds";

// Two worlds are drawn every frame: the current one, and the next one. This shader
// then cuts a rounded, wobbling, lens-like hole in the first to reveal the second.
const PORTAL_SHADER = `
  uniform sampler2D uBack, uFront;
  uniform vec2 uRes, uCenter, uHalf;
  uniform float uRadius, uZoom, uTime, uWobble, uLens, uShow;
  varying vec2 vUv;

  float roundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  void main() {
    vec2 p = vUv * uRes - uCenter;
    float angle = atan(p.y, p.x);
    float wave = sin(angle * 3.0 + uTime * 2.2) * 0.6 + sin(angle * 5.0 - uTime * 1.7) * 0.4;
    float d = roundedBox(p, uHalf, uRadius) + wave * uWobble;

    vec3 back = texture2D(uBack, vUv).rgb;
    back *= 1.0 - 0.28 * uShow * exp(-max(d, 0.0) / (uLens * 0.6 + 1.0));

    // Bend the picture near the rim, a little differently for each colour channel
    float rim = smoothstep(-uLens, 0.0, d);
    vec2 bend = normalize(p + 0.0001) * rim * rim * uLens * 0.6;
    vec2 scale = uRes * uZoom;
    vec3 front;
    front.r = texture2D(uFront, clamp(0.5 + (p - bend * 0.82) / scale, 0.0, 1.0)).r;
    front.g = texture2D(uFront, clamp(0.5 + (p - bend) / scale, 0.0, 1.0)).g;
    front.b = texture2D(uFront, clamp(0.5 + (p - bend * 1.18) / scale, 0.0, 1.0)).b;
    front += 0.35 * smoothstep(-uLens * 0.16, 0.0, d) * uShow;

    float mask = (1.0 - smoothstep(-0.8, 0.8, d)) * step(0.001, uHalf.x);
    gl_FragColor = vec4(mix(back, front, mask), 1.0);
    #include <colorspace_fragment>
  }
`;

const MINI = 0.5; // resolution of the next world while it is only a small tile

export const createHeroStage = async (canvas, { lite, onProgress }) => {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  const environmentMaker = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = environmentMaker.fromScene(room, 0.04).texture;
  environmentMaker.dispose();
  room.dispose();

  const camera = new PerspectiveCamera(35, 1, 0.1, 40);
  camera.position.z = 10;

  const targetOptions = { type: HalfFloatType, samples: 4 };
  const targets = [new WebGLRenderTarget(4, 4, targetOptions), new WebGLRenderTarget(4, 4, targetOptions)];

  const portal = new ShaderMaterial({
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: PORTAL_SHADER,
    depthTest: false,
    uniforms: {
      uBack: { value: null },
      uFront: { value: null },
      uRes: { value: new Vector2(1, 1) },
      uCenter: { value: new Vector2() },
      uHalf: { value: new Vector2() },
      uRadius: { value: 0 },
      uZoom: { value: 1 },
      uTime: { value: 0 },
      uWobble: { value: 0 },
      uLens: { value: 40 },
      uShow: { value: 1 },
    },
  });
  const flat = new Scene();
  flat.add(new Mesh(new PlaneGeometry(2, 2), portal));
  const flatCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const worlds = [];
  for (const setup of WORLD_SETUP) {
    const world = createWorld(setup, { lite, environment });
    world.layout(camera, 1);
    await renderer.compileAsync(world.scene, camera);
    worlds.push(world);
    onProgress?.(worlds.length / WORLD_SETUP.length);
  }

  let width = 1;
  let height = 1;
  let ratio = 1;
  let current = 0;
  let expanding = false;
  let quality = 1;
  let frame = 0;
  let slowness = 0;
  let last = 0;
  // Tile state in CSS pixels, animated by Hero.jsx. grow runs 0 (tile) to 1 (full screen).
  const tile = { size: 0, x: 0, y: 0, grow: 0, show: 1 };
  const pointer = new Vector2(9, 9);
  const aim = new Vector2(9, 9);

  const resizeTargets = () => {
    const next = expanding ? 1 : MINI;
    targets[0].setSize(Math.round(width * ratio), Math.round(height * ratio));
    targets[1].setSize(Math.round(width * ratio * next), Math.round(height * ratio * next));
  };

  // On a slow machine, trade a little sharpness for smoothness
  const adapt = (stage, time) => {
    const gap = time - last;
    last = time;
    if (gap > 0.25) return; // the tab was in the background
    slowness += (gap - slowness) * 0.03;
    if (frame > 90 && slowness > 0.024 && quality > 0.75 && !expanding) {
      quality *= 0.82;
      frame = 0;
      slowness = 0.016;
      stage.resize(width, height);
    }
  };

  const nextIndex = () => (current + 1) % worlds.length;

  return {
    tile,
    worlds,
    resize(w, h) {
      width = w;
      height = h;
      ratio = Math.min(window.devicePixelRatio, lite ? 1.5 : 1.75) * quality;
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      worlds.forEach((world) => world.layout(camera, camera.aspect, h));
      portal.uniforms.uRes.value.set(w * ratio, h * ratio);
      resizeTargets();
    },
    // x and y run from -1 to 1 across the hero
    point(x, y) {
      const top = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      aim.set(x * top * camera.aspect, y * top);
    },
    beginExpand() {
      expanding = true;
      resizeTargets();
    },
    endExpand() {
      expanding = false;
      current = nextIndex();
      targets.reverse();
      tile.grow = 0;
      resizeTargets();
      return current;
    },
    render(time, still = false) {
      frame++;
      adapt(this, time);
      pointer.lerp(aim, 0.1);
      const back = worlds[current];
      const front = worlds[nextIndex()];
      back.update(time, pointer);
      // The small preview looks the same at half the frame rate, for half the work.
      // `still` is for a single picture, when motion is reduced
      const drawFront = expanding || (tile.size > 0 && (still || frame % 2 === 0));
      if (drawFront) front.update(time, pointer);
      renderer.setRenderTarget(targets[0]);
      renderer.render(back.scene, camera);
      if (drawFront) {
        renderer.setRenderTarget(targets[1]);
        renderer.render(front.scene, camera);
      }
      renderer.setRenderTarget(null);

      const u = portal.uniforms;
      const grow = tile.grow;
      const lerp = (from, to) => from + (to - from) * grow;
      const half = (tile.size / 2) * ratio;
      const full = u.uRes.value;
      u.uBack.value = targets[0].texture;
      u.uFront.value = targets[1].texture;
      u.uTime.value = time;
      u.uCenter.value.set(full.x / 2 + tile.x * ratio * (1 - grow), full.y / 2 - tile.y * ratio * (1 - grow));
      u.uHalf.value.set(lerp(half, full.x / 2 + 60 * ratio), lerp(half, full.y / 2 + 60 * ratio));
      u.uRadius.value = lerp(half * 0.42, 0);
      u.uZoom.value = lerp(Math.max(0.02, (tile.size * 1.18) / height), 1);
      u.uWobble.value = (Math.min(3, tile.size * 0.02) + Math.sin(grow * Math.PI) * 34) * ratio;
      u.uLens.value = (Math.min(34, tile.size * 0.15) + Math.sin(grow * Math.PI) * 130) * ratio;
      u.uShow.value = Math.min(1, (1 - grow) * 4);
      renderer.render(flat, flatCamera);
    },
    dispose() {
      worlds.forEach((world) => world.dispose());
      targets.forEach((target) => target.dispose());
      portal.dispose();
      environment.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // give the graphics connection back at once
    },
  };
};
