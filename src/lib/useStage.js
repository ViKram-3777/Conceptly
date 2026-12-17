import { useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion, useInView } from "./motion";

// Starts a 3D stage on a fresh canvas. If WebGL can't start, the 2D version takes over.
// Browsers may also drop a WebGL connection later on (a driver update, a sleeping laptop, too many
// 3D tabs). `onLost` is called when that happens, so the stage can be started again.
export const startStage = async ({ create, createFlat, flat, options, onLost }) => {
  // A fresh canvas each time: a used one can't change between WebGL and 2D
  const fresh = () => {
    const canvas = document.createElement("canvas");
    canvas.className = "absolute inset-0 block size-full";
    return canvas;
  };
  if (!flat) {
    const canvas = fresh();
    try {
      const stage = await create(canvas, options);
      const lost = (event) => {
        event.preventDefault();
        onLost();
      };
      canvas.addEventListener("webglcontextlost", lost);
      const { dispose } = stage;
      stage.dispose = () => {
        canvas.removeEventListener("webglcontextlost", lost);
        dispose.call(stage);
      };
      return { canvas, stage, flat: false };
    } catch (error) {
      console.info("WebGL isn't available, so this scene is drawn in 2D.", error.message);
    }
  }
  const canvas = fresh();
  return { canvas, stage: await (await createFlat())(canvas, options), flat: true };
};

// After this many lost connections, stop asking and stay with the 2D version
export const MAX_LOSSES = 2;

// Runs a stage inside a <div>: downloads its code when the div first comes close to the screen,
// draws only while it is visible, and cleans up afterwards. `load` and `loadFlat` must be stable
// functions that resolve to (canvas) => stage.
export const useStage = (load, loadFlat) => {
  const [holderRef, near] = useInView("60% 0px");
  const stageRef = useRef(null);
  const [wanted, setWanted] = useState(false);
  const [losses, setLosses] = useState(0);
  const [status, setStatus] = useState("idle");

  // Once started, a stage stays: opening a new WebGL connection on every visit uses them up
  useEffect(() => {
    if (near) setWanted(true);
  }, [near]);

  useEffect(() => {
    if (!wanted) return;
    const holder = holderRef.current;
    let cancelled = false;
    let cleanup = () => {};

    const start = async () => {
      const { canvas, stage, flat } = await startStage({
        create: async (target) => (await load())(target),
        createFlat: loadFlat,
        flat: losses >= MAX_LOSSES,
        onLost: () => !cancelled && setLosses(losses + 1),
      });
      if (cancelled) return stage.dispose();
      stageRef.current = stage;
      holder.replaceChildren(canvas);

      let visible = false;
      const sizes = new ResizeObserver(() => {
        if (!holder.clientWidth) return;
        stage.resize(holder.clientWidth, holder.clientHeight);
        stage.render(0);
      });
      const watcher = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
      const tick = (time) => {
        if (visible && !(prefersReducedMotion() && !stage.alwaysRender)) stage.render(time);
      };
      sizes.observe(holder);
      watcher.observe(holder);
      gsap.ticker.add(tick);
      // A new value each time, so the section sets the new stage up again
      setStatus(`${flat ? "flat" : "ready"}-${losses}`);

      cleanup = () => {
        gsap.ticker.remove(tick);
        sizes.disconnect();
        watcher.disconnect();
        stage.dispose();
        stageRef.current = null;
        holder.replaceChildren();
      };
    };

    start().catch((error) => {
      if (cancelled) return;
      console.warn("3D scene unavailable.", error);
      setStatus("failed");
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [wanted, losses, load, loadFlat, holderRef]);

  return { holderRef, stageRef, status };
};
