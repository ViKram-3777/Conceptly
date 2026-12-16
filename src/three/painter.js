import {
  BoxGeometry,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  Matrix4,
  TorusGeometry,
  TorusKnotGeometry,
  Vector3,
} from "three";

// Draws a three.js scene on an ordinary 2D canvas, for browsers that can't use WebGL.
// It does by hand what a graphics card does: move every triangle in front of the camera, light it,
// sort from far to near, then paint one over the other.

const SUN = new Vector3(-3, 5, 6).normalize();

// Light adds up correctly in linear values, but screens expect sRGB
const TO_SRGB = Uint8Array.from({ length: 1025 }, (_, i) => {
  const v = i / 1024;
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
});
const channel = (v) => TO_SRGB[v <= 0 ? 0 : v >= 1 ? 1024 : (v * 1024) | 0];
export const css = (r, g, b) => `rgb(${channel(r)},${channel(g)},${channel(b)})`;

// Smooth shapes have far more triangles than flat painting needs
const simplify = (geometry) => {
  const p = geometry.parameters;
  switch (geometry.type) {
    case "RoundedBoxGeometry": {
      geometry.computeBoundingBox();
      const size = geometry.boundingBox.getSize(new Vector3());
      const middle = geometry.boundingBox.getCenter(new Vector3());
      return new BoxGeometry(size.x, size.y, size.z).translate(middle.x, middle.y, middle.z);
    }
    case "TorusGeometry":
      return new TorusGeometry(p.radius, p.tube, 14, 34);
    case "TorusKnotGeometry":
      return new TorusKnotGeometry(p.radius, p.tube, 130, 12);
    case "CapsuleGeometry":
      return new CapsuleGeometry(p.radius, p.height, 6, 18);
    case "ConeGeometry":
      return new ConeGeometry(p.radius, p.height, 28);
    default:
      return geometry;
  }
};

const ballSprite = (color) => {
  const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
  const draw = canvas.getContext("2d");
  const tone = (light, gloss = 0) => css(color.r * light + gloss, color.g * light + gloss, color.b * light + gloss);
  const shade = draw.createRadialGradient(46, 38, 2, 60, 58, 72);
  shade.addColorStop(0, tone(1.1, 0.5));
  shade.addColorStop(0.16, tone(1.08, 0.04));
  shade.addColorStop(0.5, tone(0.86));
  shade.addColorStop(0.82, tone(0.46));
  shade.addColorStop(1, tone(0.36));
  draw.fillStyle = shade;
  draw.beginPath();
  draw.arc(64, 64, 63, 0, Math.PI * 2);
  draw.fill();
  return canvas;
};

export const createPainter = () => {
  const faces = new WeakMap();
  const sprites = new Map();
  const items = [];
  const world = new Matrix4();
  const instance = new Matrix4();
  const view = new Matrix4();
  const eye = new Vector3();
  const color = new Color();
  const white = new Color("#ffffff");

  const getFaces = (geometry) => {
    if (!faces.has(geometry)) {
      const simple = simplify(geometry);
      const flat = simple.index ? simple.toNonIndexed() : simple;
      faces.set(geometry, { points: flat.attributes.position.array, uvs: flat.attributes.uv?.array });
    }
    return faces.get(geometry);
  };

  const getSprite = (tint) => {
    const key = tint.getHex();
    if (!sprites.has(key)) sprites.set(key, ballSprite(tint));
    return sprites.get(key);
  };

  const addBall = (radius, tint, width, height, focal) => {
    const e = world.elements;
    const v = view.elements;
    const depth = -(v[2] * e[12] + v[6] * e[13] + v[10] * e[14] + v[14]);
    if (depth < 0.2) return;
    const x = v[0] * e[12] + v[4] * e[13] + v[8] * e[14] + v[12];
    const y = v[1] * e[12] + v[5] * e[13] + v[9] * e[14] + v[13];
    const size = (radius * Math.hypot(e[0], e[1], e[2]) * focal) / depth;
    items.push({
      depth,
      sprite: getSprite(tint),
      x: width / 2 + (x * focal) / depth - size,
      y: height / 2 - (y * focal) / depth - size,
      size: size * 2,
    });
  };

  const addFaces = (mesh, tint, width, height, focal) => {
    const { points, uvs } = getFaces(mesh.geometry);
    const { stripes, flow } = mesh.material.userData;
    const metal = mesh.material.metalness > 0.5;
    const double = mesh.material.side === DoubleSide;
    const e = world.elements;
    const v = view.elements;
    const p = new Float32Array(9);

    for (let i = 0; i < points.length; i += 9) {
      const item = { depth: 0, fill: "", points: new Float32Array(6) };
      let behind = false;
      for (let k = 0; k < 3; k++) {
        const x = points[i + k * 3];
        const y = points[i + k * 3 + 1];
        const z = points[i + k * 3 + 2];
        const wx = (p[k * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]);
        const wy = (p[k * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]);
        const wz = (p[k * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]);
        const depth = -(v[2] * wx + v[6] * wy + v[10] * wz + v[14]);
        if (depth < 0.2) behind = true;
        item.depth += depth / 3;
        item.points[k * 2] = width / 2 + ((v[0] * wx + v[4] * wy + v[8] * wz + v[12]) * focal) / depth;
        item.points[k * 2 + 1] = height / 2 - ((v[1] * wx + v[5] * wy + v[9] * wz + v[13]) * focal) / depth;
      }
      if (behind) continue;

      const s = item.points;
      const front = (s[2] - s[0]) * (s[5] - s[1]) - (s[4] - s[0]) * (s[3] - s[1]) < 0;
      if (!front && !double) continue;

      // The direction this triangle faces decides how much light it gets
      const ax = p[3] - p[0];
      const ay = p[4] - p[1];
      const az = p[5] - p[2];
      const bx = p[6] - p[0];
      const by = p[7] - p[1];
      const bz = p[8] - p[2];
      let nx = ay * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - ay * bx;
      const length = (Math.hypot(nx, ny, nz) || 1) * (front ? 1 : -1);
      nx /= length;
      ny /= length;
      nz /= length;

      let { r, g, b } = tint;
      if (stripes) {
        const along = (uvs[(i / 3) * 2] + uvs[(i / 3) * 2 + 2] + uvs[(i / 3) * 2 + 4]) / 3;
        const step = (((along * 12 + flow.value) % 1) + 1) % 1;
        ({ r, g, b } = stripes[Math.floor(step * 3)]);
      }
      if (metal) {
        // Pretend to reflect a room: bright ceiling, dark horizon, dim floor
        const facing = nx * (eye.x - p[0]) + ny * (eye.y - p[1]) + nz * (eye.z - p[2]);
        const distance = Math.hypot(eye.x - p[0], eye.y - p[1], eye.z - p[2]);
        const up = (2 * facing * ny - (eye.y - p[1])) / distance;
        const room = up > 0 ? 0.28 + up ** 1.5 * 0.85 : 0.05 + up * up * 0.4;
        item.fill = css(r * room, g * room, b * room);
      } else {
        const sun = Math.max(0, nx * SUN.x + ny * SUN.y + nz * SUN.z);
        const light = 0.36 + ny * 0.1 + sun * 0.66;
        const gloss = sun ** 18 * 0.16;
        item.fill = css(r * light + gloss, g * light + gloss, b * light + gloss);
      }
      items.push(item);
    }
  };

  const drawSign = (context, mesh, width, height, focal) => {
    const depth = eye.z - mesh.position.z;
    const w = (mesh.scale.x * focal) / depth;
    const h = (mesh.scale.y * focal) / depth;
    context.drawImage(
      mesh.material.map.image,
      width / 2 - w / 2,
      height / 2 - ((mesh.position.y - eye.y) * focal) / depth - h / 2,
      w,
      h
    );
  };

  return (context, scene, camera, width, height) => {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    view.copy(camera.matrixWorld).invert();
    eye.setFromMatrixPosition(camera.matrixWorld);
    const focal = height / 2 / Math.tan((camera.fov * Math.PI) / 360);

    if (scene.background) {
      context.fillStyle = `#${scene.background.getHexString()}`;
      context.fillRect(0, 0, width, height);
    } else context.clearRect(0, 0, width, height);

    items.length = 0;
    scene.traverseVisible((mesh) => {
      if (!mesh.isMesh) return;
      if (mesh.material.map) return drawSign(context, mesh, width, height, focal);
      const ball = mesh.geometry.type === "SphereGeometry" && mesh.geometry.parameters.radius;
      const add = (tint) =>
        ball ? addBall(ball, tint, width, height, focal) : addFaces(mesh, tint, width, height, focal);
      if (!mesh.isInstancedMesh) {
        world.copy(mesh.matrixWorld);
        return add(mesh.material.color ?? white);
      }
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, instance);
        world.multiplyMatrices(mesh.matrixWorld, instance);
        mesh.getColorAt(i, color);
        add(color);
      }
    });

    items.sort((a, b) => b.depth - a.depth);
    context.lineWidth = 1;
    context.lineJoin = "round";
    items.forEach((item) => {
      if (item.sprite) return context.drawImage(item.sprite, item.x, item.y, item.size, item.size);
      const s = item.points;
      context.beginPath();
      context.moveTo(s[0], s[1]);
      context.lineTo(s[2], s[3]);
      context.lineTo(s[4], s[5]);
      context.closePath();
      // The thin outline closes the hairline gaps between neighbouring triangles
      context.fillStyle = context.strokeStyle = item.fill;
      context.fill();
      context.stroke();
    });
  };
};

// Keeps a flat stage quick: at most ~30 pictures a second, and fewer pixels if it still struggles
export const createPacer = (onSlower) => {
  let last = -1;
  let cost = 0;
  let scale = 1;
  return {
    get scale() {
      return scale;
    },
    reset() {
      last = -1;
    },
    run(time, draw) {
      if (last >= 0 && time > last && time - last < 0.03) return;
      last = time;
      const start = performance.now();
      draw();
      cost += (performance.now() - start - cost) * 0.08;
      if (cost > 24 && scale > 0.5) {
        scale *= 0.8;
        cost = 10;
        onSlower(); // resizing a canvas empties it, so fill it again right away
        draw();
      }
    },
  };
};
