import { useEffect, useRef } from "react";
import RevealHeading from "../components/RevealHeading";
import { gsap, useReducedMotion } from "../lib/motion";
import { useStage } from "../lib/useStage";

const loadTown = () => import("../three/townStage").then((module) => module.createTownStage);

// Both shapes need the same number of corners so GSAP can slide one into the other
const FULL = "polygon(0% 0%, 50% 0%, 100% 0%, 100% 50%, 100% 100%, 50% 100%, 0% 100%, 0% 50%)";
const CUT = "polygon(31% 20%, 60% 13%, 73% 19%, 69% 47%, 74% 80%, 42% 88%, 27% 82%, 32% 52%)";
const CUT_NARROW = "polygon(13% 24%, 62% 17%, 88% 23%, 82% 49%, 90% 77%, 40% 84%, 10% 78%, 16% 51%)";

// Stands in for the 3D town when WebGL isn't available
const Skyline = () => (
  <svg viewBox="0 0 120 40" preserveAspectRatio="xMidYMax slice" aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[55%] w-full">
    {[18, 26, 14, 32, 22, 12, 28, 20, 34, 16, 24, 15].map((height, i) => (
      <rect
        key={i}
        x={i * 10}
        y={40 - height}
        width="8.6"
        height={height}
        fill={["#FF5A1F", "#E4E9EE", "#0F4D3F", "#FFB3D1", "#10131A"][i % 5]}
      />
    ))}
  </svg>
);

const Morph = () => {
  const rootRef = useRef(null);
  const frameRef = useRef(null);
  const shadowRef = useRef(null);
  const endRef = useRef(null);
  const progress = useRef({ value: 0 });
  const reduced = useReducedMotion();
  const { holderRef, stageRef, status } = useStage(loadTown);

  useEffect(() => {
    if (stageRef.current) {
      stageRef.current.progress = reduced ? 1 : progress.current.value;
      if (reduced) stageRef.current.render(0);
    }
  }, [status, reduced, stageRef]);

  useEffect(() => {
    if (reduced) return;
    const context = gsap.context(() => {
      const words = endRef.current.children;
      gsap.set(words, { yPercent: 110, rotateX: -90, opacity: 0, transformPerspective: 700 });
      const cut = window.innerWidth < 768 ? CUT_NARROW : CUT;
      gsap
        .timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: rootRef.current,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        })
        .fromTo(frameRef.current, { clipPath: cut }, { clipPath: FULL, duration: 0.55, ease: "power1.inOut" }, 0)
        .fromTo(
          shadowRef.current,
          { clipPath: cut, rotate: -7, scale: 1.04 },
          { clipPath: FULL, rotate: 0, scale: 1.04, duration: 0.5, ease: "power1.inOut" },
          0
        )
        .to(
          progress.current,
          {
            value: 1,
            duration: 0.9,
            onUpdate: () => {
              if (stageRef.current) stageRef.current.progress = progress.current.value;
            },
          },
          0.05
        )
        .to(
          words,
          {
            yPercent: 0,
            rotateX: 0,
            opacity: 1,
            stagger: 0.03,
            duration: 0.14,
            ease: "power2.out",
          },
          0.74
        )
        .to({}, { duration: 0.06 });
    });
    return () => context.revert();
  }, [reduced, stageRef]);

  return (
    <section aria-label="From outline to finished" className="bg-fog text-ink">
      <div className="shell pt-28 md:pt-40">
        <RevealHeading className="max-w-5xl text-[clamp(2.75rem,8vw,7.5rem)]">
          Everything starts as an outline.
        </RevealHeading>
      </div>
      <div ref={rootRef} className={reduced ? "mt-12" : "h-[320svh]"}>
        <div className="sticky top-0 h-svh overflow-hidden">
          <div ref={shadowRef} aria-hidden="true" className="absolute inset-0 bg-tangerine" />
          <div ref={frameRef} className={`absolute inset-0 ${status === "failed" ? "bg-sky" : "bg-kelp"}`}>
            <div
              ref={holderRef}
              role="img"
              aria-label="A small town drawn as a wireframe turns into solid, coloured buildings"
              className="size-full"
            />
            {status === "failed" && <Skyline />}
          </div>
          <p
            ref={endRef}
            className="display pointer-events-none absolute inset-x-5 top-24 text-[clamp(2.5rem,7vw,6.5rem)] md:inset-x-10"
          >
            {["Then", "it", "gets", "walls."].map((word) => (
              <span key={word} className="word mr-[0.22em]">
                {word}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
};

export default Morph;
