import { PerspectiveCamera, Vector2 } from "three";
import { createPacer, createPainter } from "./painter";
import { createWorld, WORLD_SETUP } from "./worlds";

// The hero without WebGL. Same four worlds, same tile and same controls as heroStage.js.

// A rounded square whose edge ripples, as a list of points around the centre
const tracePortal = (context, x, y, halfW, halfH, radius, wobble, time) => {
  context.beginPath();
  for (let i = 0; i < 96; i++) {
    const angle = (i / 96) * Math.PI * 2;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    // Walk outward until the rounded box ends
    let reach = Math.min(halfW / Math.max(1e-4, Math.abs(dx)), halfH / Math.max(1e-4, Math.abs(dy)));
    const cornerX = halfW - radius;
    const cornerY = halfH - radius;
    if (Math.abs(dx) * reach > cornerX && Math.abs(dy) * reach > cornerY) {
      const along = Math.abs(dx) * cornerX + Math.abs(dy) * cornerY;
      const off = cornerX ** 2 + cornerY ** 2 - along ** 2;
      reach = along + Math.sqrt(Math.max(0, radius ** 2 - off));
    }
    reach -= (Math.sin(angle * 3 + time * 2.2) * 0.6 + Math.sin(angle * 5 - time * 1.7) * 0.4) * wobble;
    context.lineTo(x + dx * reach, y + dy * reach);
  }
  context.closePath();
};

export const createFlatHeroStage = async (canvas, { onProgress }) => {
  const context = canvas.getContext("2d", { alpha: false });
  const inside = document.createElement("canvas");
  const insideContext = inside.getContext("2d", { alpha: false });
  const paint = createPainter();
  const camera = new PerspectiveCamera(35, 1, 0.1, 40);
  camera.position.z = 10;
  const worlds = WORLD_SETUP.map((setup) => createWorld(setup, { lite: true, flat: true }));

  let width = 1;
  let height = 1;
  let ratio = 1;
  let current = 0;
  let expanding = false;
  const tile = { size: 0, x: 0, y: 0, grow: 0 };
  const pointer = new Vector2(9, 9);
  const aim = new Vector2(9, 9);
  const nextIndex = () => (current + 1) % worlds.length;

  const stage = {
    tile,
    worlds,
    resize(w, h) {
      width = w;
      height = h;
      ratio = Math.min(window.devicePixelRatio, 1.5) * pacer.scale;
      Object.assign(canvas, { width: Math.round(w * ratio), height: Math.round(h * ratio) });
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      worlds.forEach((world) => world.layout(camera, camera.aspect, h));
      pacer.reset();
    },
    point(x, y) {
      const top = Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
      aim.set(x * top * camera.aspect, y * top);
    },
    beginExpand() {
      expanding = true;
    },
    endExpand() {
      expanding = false;
      current = nextIndex();
      tile.grow = 0;
      return current;
    },
    render(time, still = false) {
      if (still) pacer.reset();
      pacer.run(time, () => {
        pointer.lerp(aim, 0.18);
        const back = worlds[current];
        const front = worlds[nextIndex()];
        back.update(time, pointer);
        paint(context, back.scene, camera, canvas.width, canvas.height);
        if (!expanding && tile.size < 1) return;

        const share = expanding ? Math.max(0.35, tile.grow) : 0.35;
        const w = Math.round(canvas.width * share);
        const h = Math.round(canvas.height * share);
        if (inside.width !== w || inside.height !== h) Object.assign(inside, { width: w, height: h });
        front.update(time, pointer);
        paint(insideContext, front.scene, camera, w, h);

        const { grow } = tile;
        const mix = (from, to) => from + (to - from) * grow;
        const half = (tile.size / 2) * ratio;
        const x = canvas.width / 2 + tile.x * ratio * (1 - grow);
        const y = canvas.height / 2 + tile.y * ratio * (1 - grow);
        const zoom = mix(Math.max(0.02, (tile.size * 1.18) / height), 1);
        const wobble = (Math.min(3, tile.size * 0.02) + Math.sin(grow * Math.PI) * 34) * ratio;
        tracePortal(
          context,
          x,
          y,
          mix(half, canvas.width / 2 + 60 * ratio),
          mix(half, canvas.height / 2 + 60 * ratio),
          mix(half * 0.42, 0),
          wobble,
          time
        );
        context.save();
        context.shadowColor = "rgba(16, 19, 26, 0.45)";
        context.shadowBlur = 26 * ratio * (1 - grow);
        context.fillStyle = `#${front.scene.background.getHexString()}`;
        context.fill();
        context.shadowColor = "transparent";
        context.clip();
        context.drawImage(
          inside,
          x - (canvas.width * zoom) / 2,
          y - (canvas.height * zoom) / 2,
          canvas.width * zoom,
          canvas.height * zoom
        );
        context.strokeStyle = `rgba(255, 255, 255, ${0.5 * Math.min(1, (1 - grow) * 4)})`;
        context.lineWidth = 9 * ratio;
        context.stroke();
        context.restore();
      });
    },
    dispose() {
      worlds.forEach((world) => world.dispose());
    },
  };
  const pacer = createPacer(() => stage.resize(width, height));
  onProgress?.(1);
  return stage;
};
