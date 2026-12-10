import { useLayoutEffect, useRef } from "react";
import { gsap, useReducedMotion } from "../lib/motion";

// Each word starts folded flat and tipped away from the viewer, and stands up as you scroll.
const RevealHeading = ({ as: Tag = "h2", children, className = "" }) => {
  const ref = useRef(null);
  const reduced = useReducedMotion();

  useLayoutEffect(() => {
    if (reduced) return;
    const context = gsap.context(() => {
      gsap.from(".word", {
        rotateX: -95,
        rotateY: (i) => (i % 2 ? 28 : -28),
        z: -240,
        yPercent: 70,
        opacity: 0,
        transformPerspective: 700,
        ease: "power2.out",
        stagger: 0.12,
        scrollTrigger: { trigger: ref.current, start: "top 92%", end: "top 48%", scrub: 0.5 },
      });
    }, ref);
    return () => context.revert();
  }, [reduced]);

  return (
    <Tag ref={ref} className={`display ${className}`}>
      {children.split(" ").map((word, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="word">{word}</span>
        </span>
      ))}
    </Tag>
  );
};

export default RevealHeading;
