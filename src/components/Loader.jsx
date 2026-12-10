import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "../lib/motion";

// The wordmark's letters stretch from condensed to expanded as real loading progresses.
const Loader = ({ progress, onDone }) => {
  const rootRef = useRef(null);
  const wordRef = useRef(null);
  const shown = useRef({ value: 0 });

  useEffect(() => {
    const reduced = prefersReducedMotion();
    const tween = gsap.to(shown.current, {
      value: progress,
      duration: reduced ? 0.01 : 0.9,
      ease: "power2.out",
      onUpdate: () => {
        wordRef.current.style.fontStretch = `${62 + shown.current.value * 63}%`;
      },
      onComplete: () => {
        if (progress < 1) return;
        gsap.to(rootRef.current, {
          clipPath: "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)",
          duration: reduced ? 0.01 : 0.9,
          ease: "power4.inOut",
          onComplete: onDone,
        });
        if (!reduced) gsap.to(wordRef.current, { y: -120, duration: 0.8, ease: "power3.in" });
      },
    });
    return () => tween.kill();
  }, [progress, onDone]);

  return (
    <div
      ref={rootRef}
      role="status"
      aria-label="Loading Conceptly"
      className="fixed inset-0 z-[80] grid place-items-center overflow-hidden bg-ink text-fog"
      style={{ clipPath: "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)" }}
    >
      <span
        ref={wordRef}
        aria-hidden="true"
        className="text-[14vw] font-black leading-none tracking-tighter"
        style={{ fontStretch: "62%" }}
      >
        Conceptly
      </span>
    </div>
  );
};

export default Loader;
