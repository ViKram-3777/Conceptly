import { Color, Vector3 } from "three";
import { createPacer, css } from "./painter";
import { buildParts, createTrip } from "./townStage";

// The town without WebGL: the same buildings, camera and sweep line, painted from far to near.

const SUN = new Vector3(-14, 22, 12).normalize();
const lineAt = (x, y, z) => x * 0.75 + z * 0.5 - y * 0.35;

// Work out once what never changes: which way each triangle faces and how much light it gets
const prepare = ({ solid, outline, lot }) => {
  const points = solid.attributes.position.array;
  const tint = solid.attributes.color.array;
  const facade = solid.attributes.facade.array;
  const faces = [];
  let low = Infinity;
  let high = -Infinity;
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const normal = new Vector3();
  for (let i = 0; i < points.length; i += 9) {
    a.fromArray(points, i);
    b.fromArray(points, i + 3);
    c.fromArray(points, i + 6);
    normal.copy(b).sub(a).cross(c.clone().sub(a)).normalize();
    if (normal.y < -0.9) continue; // nobody sees the underside
    [a, b, c].forEach((p) => {
      const line = lineAt(p.x, p.y, p.z);
      low = Math.min(low, line);
      high = Math.max(high, line);
    });
    // Two triangles that make up one flat wall become a single shape
    const corners = [a.toArray(), b.toArray(), c.toArray()];
    const before = faces.at(-1);
    if (
      before?.corners.length === 3 &&
      same(before.normal, normal.toArray()) &&
      same(before.corners[1], corners[0]) &&
      same(before.corners[2], corners[2])
    ) {
      before.corners.splice(2, 0, corners[1]);
      continue;
    }
    const light = 0.5 + normal.y * 0.12 + Math.max(0, normal.dot(SUN)) * 0.6;
    faces.push({
      corners,
      normal: normal.toArray(),
      offset: normal.dot(a),
      color: [tint[i] * light, tint[i + 1] * light, tint[i + 2] * light],
      windows: facade[i / 3] > 0 && Math.abs(normal.y) < 0.5,
    });
  }
  faces.forEach((face) => {
    face.panes = face.windows ? windowsOn(face.corners, face.normal) : [];
  });
  const shadow = hull(
    faces.flatMap((face) =>
      face.corners.map(([x, y, z]) => [x - (SUN.x / SUN.y) * y, 0, z - (SUN.z / SUN.y) * y])
    )
  );
  return { faces, edges: outline.attributes.position.array, low, high, shadow, x: lot[0], z: lot[1] };
};

const same = (p, q) => p.every((value, i) => Math.abs(value - q[i]) < 1e-4);

// Windows sit on a grid across the whole town, as they do in the WebGL version
const windowsOn = (corners, normal) => {
  const axis = Math.abs(normal[0]) > 0.5 ? 2 : 0; // the direction the wall runs in
  const fixed = corners[0][2 - axis];
  const along = corners.map((p) => p[axis]);
  const tall = corners.map((p) => p[1]);
  const [left, right] = [Math.min(...along), Math.max(...along)];
  const [bottom, top] = [Math.min(...tall), Math.max(...tall)];
  const panes = [];
  const spot = (a, y) => (axis ? [fixed, y, a] : [a, y, fixed]);
  for (let u = Math.floor((left + fixed) * 2.1); u <= (right + fixed) * 2.1; u++) {
    const a = Math.max(left, (u + 0.3) / 2.1 - fixed);
    const b = Math.min(right, (u + 0.72) / 2.1 - fixed);
    if (b - a < 0.05) continue;
    for (let v = Math.floor(bottom * 1.9); v <= top * 1.9; v++) {
      const low = Math.max(bottom, (v + 0.28) / 1.9);
      const high = Math.min(top, (v + 0.74) / 1.9);
      if (high - low > 0.05) panes.push([spot(a, low), spot(b, low), spot(b, high), spot(a, high)]);
    }
  }
  return panes;
};

// The outline around a set of ground points (Andrew's monotone chain)
const hull = (points) => {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  const half = (list) => {
    const chain = [];
    list.forEach((p) => {
      while (chain.length > 1) {
        const [a, b] = chain.slice(-2);
        if ((b[0] - a[0]) * (p[2] - a[2]) - (b[2] - a[2]) * (p[0] - a[0]) > 0) break;
        chain.pop();
      }
      chain.push(p);
    });
    return chain.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
};

// Keep only the part of a polygon that lies behind the sweep line
const cut = (corners, reveal, seam) => {
  const kept = [];
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length];
    const a = reveal - lineAt(...from);
    const b = reveal - lineAt(...to);
    if (a >= 0) kept.push(from);
    if (a >= 0 === b >= 0) return;
    const t = a / (a - b);
    const edge = from.map((value, n) => value + (to[n] - value) * t);
    kept.push(edge);
    seam?.push(edge);
  });
  return kept;
};

export const createFlatTownStage = (canvas) => {
  const context = canvas.getContext("2d", { alpha: false });
  const trip = createTrip();
  const { camera } = trip;
  const parts = buildParts().map(prepare);
  const groundColor = new Color("#C9D9E6");
  const carColors = ["#FF5A1F", "#FFFFFF", "#10131A", "#FFB3D1"].map((c) => new Color(c));
  let size = [1, 1];
  let ratio = 1;
  let view;
  let focal = 1;

  const depthOf = (x, y, z) => -(view[2] * x + view[6] * y + view[10] * z + view[14]);
  const project = ([x, y, z]) => {
    const depth = depthOf(x, y, z);
    return [
      canvas.width / 2 + ((view[0] * x + view[4] * y + view[8] * z + view[12]) * focal) / depth,
      canvas.height / 2 - ((view[1] * x + view[5] * y + view[9] * z + view[13]) * focal) / depth,
      depth,
    ];
  };
  const trace = (points) => {
    points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
    context.closePath();
  };
  const fogAt = (depth) => Math.min(1, Math.max(0, (depth - trip.near) / (trip.far - trip.near)));

  const drawGround = (reveal) => {
    const sky = trip.background;
    const reach = 45;
    const flat = [
      [-reach, 0, -reach],
      [reach, 0, -reach],
      [reach, 0, reach],
      [-reach, 0, reach],
    ];
    // Cut by the sweep line, then by the camera itself, because the ground runs under it
    const swept = cut(flat, reveal);
    const front = [];
    swept.forEach((from, i) => {
      const to = swept[(i + 1) % swept.length];
      const a = depthOf(...from) - 0.6;
      const b = depthOf(...to) - 0.6;
      if (a >= 0) front.push(from);
      if (a >= 0 !== b >= 0) front.push(from.map((value, n) => value + ((to[n] - value) * a) / (a - b)));
    });
    if (front.length < 3) return;
    const shape = front.map(project);
    const ys = shape.map((p) => p[1]);
    const top = Math.max(0, Math.min(...ys));
    const shade = context.createLinearGradient(0, top, 0, canvas.height);
    for (let i = 0; i <= 8; i++) {
      // How far away is the ground at this height of the picture?
      const y = top + ((canvas.height - top) * i) / 8;
      const slope = (canvas.height / 2 - y) / focal;
      const drop = view[5] * slope - view[6];
      const depth = drop < 0 ? camera.position.y / -drop : 999;
      const fog = fogAt(depth);
      const mix = (key) => groundColor[key] * 1.12 * (1 - fog) + sky[key] * fog;
      shade.addColorStop(i / 8, css(mix("r"), mix("g"), mix("b")));
    }
    context.beginPath();
    trace(shape);
    context.fillStyle = shade;
    context.fill();
  };

  const drawShadows = (reveal) => {
    context.beginPath();
    parts.forEach((part) => {
      if (part.low > reveal) return;
      const shape = cut(part.shadow, reveal).map(project);
      if (shape.length > 2 && shape.every((p) => p[2] > 0.6)) trace(shape);
    });
    context.fillStyle = "rgba(52, 78, 104, 0.3)";
    context.fill();
  };

  const drawSketch = (reveal) => {
    context.beginPath();
    parts.forEach(({ edges, high }) => {
      if (high < reveal) return;
      for (let i = 0; i < edges.length; i += 6) {
        let from = [edges[i], edges[i + 1], edges[i + 2]];
        let to = [edges[i + 3], edges[i + 4], edges[i + 5]];
        const a = lineAt(...from) - reveal;
        const b = lineAt(...to) - reveal;
        if (a < 0 && b < 0) continue;
        const middle = () => from.map((value, n) => value + ((to[n] - value) * a) / (a - b));
        if (a < 0) from = middle();
        else if (b < 0) to = middle();
        const p = project(from);
        const q = project(to);
        if (p[2] < 0.6 || q[2] < 0.6) continue;
        context.moveTo(p[0], p[1]);
        context.lineTo(q[0], q[1]);
      }
    });
    context.strokeStyle = "rgba(228, 233, 238, 0.85)";
    context.lineWidth = Math.max(0.8, ratio * 0.8);
    context.stroke();
  };

  const drawPart = (part, reveal, eye, seams) => {
    if (part.low > reveal) return;
    const sky = trip.background;
    const fog = fogAt(depthOf(part.x, 1, part.z));
    const whole = part.high < reveal;
    part.faces.forEach((face) => {
      const n = face.normal;
      if (n[0] * eye.x + n[1] * eye.y + n[2] * eye.z < face.offset) return; // facing away
      const seam = [];
      const corners = whole ? face.corners : cut(face.corners, reveal, seam);
      if (corners.length < 3) return;
      const shape = corners.map(project);
      if (shape.some((p) => p[2] < 0.6)) return;
      context.beginPath();
      trace(shape);
      const mix = (i, key) => face.color[i] * (1 - fog) + sky[key] * fog;
      context.fillStyle = context.strokeStyle = css(mix(0, "r"), mix(1, "g"), mix(2, "b"));
      context.fill();
      context.stroke();
      if (seam.length === 2) seams.push(seam.map(project));
      if (!face.panes.length || fog > 0.9) return;

      context.beginPath();
      face.panes.forEach((pane) => {
        const visible = whole ? pane : cut(pane, reveal);
        if (visible.length > 2) trace(visible.map(project));
      });
      context.fillStyle = `rgba(74, 98, 124, ${0.55 * (1 - fog)})`;
      context.fill();
    });
  };

  const drawCar = ({ x, z, alongX, index }, reveal) => {
    if (lineAt(x, 0, z) > reveal) return;
    const [hx, hz] = alongX ? [0.31, 0.15] : [0.15, 0.31];
    const corner = (sx, y, sz) => project([x + sx * hx, y, z + sz * hz]);
    const base = carColors[index % carColors.length];
    const fog = fogAt(depthOf(x, 0, z));
    const eye = camera.position;
    const toX = Math.sign(eye.x - x);
    const toZ = Math.sign(eye.z - z);
    const side = (points, light) => {
      if (points.some((p) => p[2] < 0.6)) return;
      const mix = (key) => base[key] * light * (1 - fog) + trip.background[key] * fog;
      context.beginPath();
      trace(points);
      context.fillStyle = css(mix("r"), mix("g"), mix("b"));
      context.fill();
    };
    side([corner(toX, 0.02, -1), corner(toX, 0.32, -1), corner(toX, 0.32, 1), corner(toX, 0.02, 1)], 0.6);
    side([corner(-1, 0.02, toZ), corner(-1, 0.32, toZ), corner(1, 0.32, toZ), corner(1, 0.02, toZ)], 0.75);
    side([corner(-1, 0.32, -1), corner(1, 0.32, -1), corner(1, 0.32, 1), corner(-1, 0.32, 1)], 1.1);
  };

  const stage = {
    progress: 0,
    resize(width, height) {
      size = [width, height];
      ratio = Math.min(window.devicePixelRatio, 1.5) * pacer.scale;
      Object.assign(canvas, { width: Math.round(width * ratio), height: Math.round(height * ratio) });
      trip.resize(width, height);
      pacer.reset();
    },
    render(time) {
      pacer.run(time, () => {
        const reveal = trip.move(time, this.progress);
        camera.updateMatrixWorld();
        view = camera.matrixWorldInverse.elements;
        focal = canvas.height / 2 / Math.tan((camera.fov * Math.PI) / 360);
        const eye = camera.position;

        context.fillStyle = `#${trip.background.getHexString()}`;
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.lineJoin = "round";
        drawGround(reveal);
        drawShadows(reveal);
        drawSketch(reveal);

        // Lots never overlap, so painting the farthest first always comes out right
        context.lineWidth = 1;
        const seams = [];
        const far = (thing) => Math.hypot(thing.x - eye.x, thing.z - eye.z);
        [...parts, ...trip.cars(time)]
          .sort((a, b) => far(b) - far(a))
          .forEach((thing) => {
            if (thing.faces) drawPart(thing, reveal, eye, seams);
            else drawCar(thing, reveal);
          });

        context.beginPath();
        seams.forEach(([p, q]) => {
          context.moveTo(p[0], p[1]);
          context.lineTo(q[0], q[1]);
        });
        context.strokeStyle = "#FF5A1F";
        context.lineWidth = 3 * ratio;
        context.stroke();
      });
    },
    dispose() {},
  };
  const pacer = createPacer(() => stage.resize(...size));
  return stage;
};
