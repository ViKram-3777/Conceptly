import { useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion, useInView } from "./motion";

// Runs a three.js stage inside a <div>: downloads its code when the div comes close to the
// screen, draws only while it is visible, and cleans up afterwards.
// `load` must be a stable function that resolves to (canvas) => stage.
export const useStage = (load) => {
  const [holderRef, near] = useInView("60% 0px");
  const stageRef = useRef(null);
  const [wanted, setWanted] = useState(false);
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
      const create = await load();
      if (cancelled) return;
      const canvas = document.createElement("canvas");
      canvas.className = "block size-full";
      const stage = create(canvas);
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
      setStatus("ready");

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
  }, [wanted, load, holderRef]);

  return { holderRef, stageRef, status };
};
