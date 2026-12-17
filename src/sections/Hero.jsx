import { useCallback, useEffect, useRef, useState } from "react";
import Magnetic from "../components/Magnetic";
import { gsap, prefersReducedMotion, scrollToId, useReducedMotion } from "../lib/motion";
import { blip } from "../lib/sound";
import { MAX_LOSSES, startStage } from "../lib/useStage";

const SCENES = [
  { word: "Think", line: "Machines that learn from examples.", text: "#10131A" },
  { word: "Stack", line: "Numbers piled high enough to see over.", text: "#E4E9EE" },
  { word: "Loop", line: "Work that keeps running after you leave.", text: "#10131A" },
  { word: "Shape", line: "Objects you can walk around, minus the floor.", text: "#10131A" },
];

const tileSize = (width, height) => Math.round(Math.min(190, width * 0.32, height * 0.24));

const Hero = ({ onProgress, ready }) => {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const tileRef = useRef(null);
  const stageRef = useRef(null);
  const busyRef = useRef(false);
  const changeRef = useRef(null);
  const [scene, setScene] = useState(0);
  const [broken, setBroken] = useState(false);
  const [losses, setLosses] = useState(0);
  const reduced = useReducedMotion();
  const next = SCENES[(scene + 1) % SCENES.length];

  useEffect(() => {
    document.documentElement.style.setProperty("--scene-ink", SCENES[scene].text);
  }, [scene]);

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};
    const root = rootRef.current;

    const start = async () => {
      const fonts = document.fonts.load('900 100px "Archivo Variable"', "THINK");
      const { canvas, stage } = await startStage({
        create: async (target, options) => {
          const [{ createHeroStage }] = await Promise.all([import("../three/heroStage"), fonts]);
          if (!cancelled) onProgress(0.35);
          return createHeroStage(target, options);
        },
        createFlat: async () => {
          const [{ createFlatHeroStage }] = await Promise.all([import("../three/flatHeroStage"), fonts]);
          return createFlatHeroStage;
        },
        flat: losses >= MAX_LOSSES,
        options: {
          lite: window.innerWidth < 768,
          onProgress: (share) => !cancelled && onProgress(0.35 + share * 0.65),
        },
        onLost: () => !cancelled && setLosses(losses + 1),
      });
      if (cancelled) return stage.dispose();
      canvasRef.current.replaceChildren(canvas);
      stageRef.current = stage;
      // A restarted stage begins with the first scene and no transition running
      busyRef.current = false;
      setScene(0);

      let visible = true;
      const resize = () => {
        const { clientWidth, clientHeight } = root;
        stage.resize(clientWidth, clientHeight);
        if (!busyRef.current) stage.tile.size = tileSize(clientWidth, clientHeight);
        if (prefersReducedMotion()) stage.render(2, true);
      };
      const move = (event) => {
        const box = root.getBoundingClientRect();
        const x = ((event.clientX - box.left) / box.width) * 2 - 1;
        const y = 1 - ((event.clientY - box.top) / box.height) * 2;
        stage.point(x, y);
        if (prefersReducedMotion()) return;
        // The tile leans toward the cursor, and its button follows along
        gsap.to(stage.tile, {
          x: x * 22,
          y: -y * 18,
          duration: 0.8,
          ease: "power3.out",
          overwrite: "auto",
          onUpdate: () => gsap.set(tileRef.current, { x: stage.tile.x, y: stage.tile.y }),
        });
      };
      const tick = (time) => {
        if (visible && !prefersReducedMotion()) stage.render(time);
      };
      const sizes = new ResizeObserver(resize);
      sizes.observe(root);
      const watcher = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
      watcher.observe(root);
      root.addEventListener("pointermove", move, { passive: true });
      gsap.ticker.add(tick);

      cleanup = () => {
        sizes.disconnect();
        watcher.disconnect();
        root.removeEventListener("pointermove", move);
        gsap.ticker.remove(tick);
        changeRef.current?.kill();
        gsap.killTweensOf(stage.tile);
        stage.dispose();
        stageRef.current = null;
      };
    };

    start().catch((error) => {
      if (cancelled) return;
      console.warn("3D hero unavailable, showing the plain version.", error);
      setBroken(true); // even 2D failed, so leave plain type
      onProgress(1);
    });

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [onProgress, losses]);

  // Entrance, once the loader has cleared
  useEffect(() => {
    if (!ready || reduced) return;
    const context = gsap.context(() => {
      gsap.from(".hero-in", { y: 46, opacity: 0, duration: 0.9, stagger: 0.09, ease: "power3.out" });
    }, rootRef);
    const tile = stageRef.current?.tile;
    if (tile) gsap.from(tile, { size: 0, duration: 1.3, delay: 0.3, ease: "elastic.out(1, 0.55)" });
    return () => context.revert();
  }, [ready, reduced]);

  const advance = useCallback(() => {
    const stage = stageRef.current;
    if (busyRef.current) return;
    blip(scene);
    const upcoming = (scene + 1) % SCENES.length;
    if (!stage) return setScene(upcoming);
    if (prefersReducedMotion()) {
      stage.endExpand();
      stage.render(2, true);
      return setScene(upcoming);
    }

    busyRef.current = true;
    const size = stage.tile.size;
    const world = stage.worlds[upcoming];
    stage.beginExpand();
    changeRef.current = gsap
      .timeline({
        onComplete: () => {
          busyRef.current = false;
        },
      })
      .to(stage.tile, { size: size * 0.8, duration: 0.18, ease: "power2.out" })
      .to(stage.tile, { grow: 1, duration: 1.25, ease: "power3.inOut" })
      .fromTo(world, { energy: 0 }, { energy: 1, duration: 0.6, ease: "power2.in" }, "<0.1")
      .call(() => setScene(upcoming), null, "<0.35")
      .to(world, { energy: 0, duration: 1.4, ease: "elastic.out(1, 0.5)" }, ">")
      .call(
        () => {
          stage.endExpand();
          stage.tile.size = 0;
          const { clientWidth, clientHeight } = rootRef.current;
          gsap.to(stage.tile, {
            size: tileSize(clientWidth, clientHeight),
            duration: 1,
            ease: "elastic.out(1, 0.6)",
          });
        },
        null,
        1.45
      );
  }, [scene]);

  return (
    <section
      id="top"
      ref={rootRef}
      aria-label="Introduction"
      className="relative h-svh min-h-[34rem] w-full overflow-hidden bg-tangerine"
      style={{ color: "var(--scene-ink)", transition: "color 0.5s" }}
    >
      <div ref={canvasRef} aria-hidden="true" className="absolute inset-0" />
      {broken && (
        <p aria-hidden="true" className="display absolute bottom-6 left-5 text-[22vw] uppercase text-ink md:left-10">
          {SCENES[0].word}
        </p>
      )}

      <div className="shell pointer-events-none relative flex h-full flex-col justify-between pb-8 pt-24 md:pt-32">
        <div className="max-w-[21rem] md:portrait:max-w-xl landscape:max-lg:max-w-[14rem]">
          <h1 className="hero-in display text-[2rem] max-[359px]:text-[1.6rem] md:portrait:text-[2.75rem] landscape:max-lg:text-[1.75rem] lg:text-[2.25rem] xl:text-[2.75rem]">
            Explore technology. See what it can build.
          </h1>
          <p className="hero-in mt-4 hidden text-balance font-medium lg:landscape:block">
            Five fields, five working demos, and a workbench for making something of your own.
          </p>
          <div className="hero-in pointer-events-auto mt-5 inline-block">
            <Magnetic>
              <button
                type="button"
                className="btn bg-ink text-fog"
                data-text="Start exploring"
                onClick={() => scrollToId("explore")}
              >
                <span>Start exploring</span>
              </button>
            </Magnetic>
          </div>
        </div>
      </div>

      <p
        aria-live="polite"
        className="hero-in pointer-events-none absolute max-w-[11rem] font-semibold portrait:bottom-[calc(38vw+0.75rem)] portrait:left-5 md:portrait:left-10 landscape:right-5 landscape:top-1/2 landscape:text-right lg:landscape:right-10"
      >
        {SCENES[scene].line}
      </p>

      {!broken && (
        <button
          ref={tileRef}
          type="button"
          onClick={advance}
          data-cursor="Open"
          aria-label={`Open the next scene: ${next.word}`}
          className="absolute left-1/2 top-1/2 -ml-[min(95px,16vw,12svh)] -mt-[min(95px,16vw,12svh)] size-[min(190px,32vw,24svh)] rounded-[21%]"
        >
          <span className="absolute -bottom-2 -right-2 grid size-9 place-items-center rounded-full bg-ink text-fog">
            <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9.5 2H14v4.5M14 2 9 7M6.5 14H2V9.5M2 14l5-5" />
            </svg>
          </span>
        </button>
      )}
    </section>
  );
};

export default Hero;
