import { useRef } from "react";
import { gsap, useFinePointer, useReducedMotion } from "../lib/motion";

// Leans toward the cursor and carries a soft light under it.
// It lies almost flat over a demo, so dragging inside one stays accurate.
const TiltCard = ({ className = "", children }) => {
  const ref = useRef(null);
  const glowRef = useRef(null);
  const reduced = useReducedMotion();
  const active = useFinePointer() && !reduced;

  const move = (event) => {
    if (!active) return;
    const box = ref.current.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    const amount = event.buttons ? 0 : event.target.closest("[data-demo]") ? 1.5 : 9;
    gsap.to(ref.current, {
      rotateY: (x - 0.5) * amount,
      rotateX: (0.5 - y) * amount,
      transformPerspective: 900,
      duration: 0.5,
      ease: "power2.out",
      overwrite: true,
    });
    glowRef.current.style.setProperty("--x", `${x * 100}%`);
    glowRef.current.style.setProperty("--y", `${y * 100}%`);
  };

  const leave = () => {
    if (!active) return;
    gsap.to(ref.current, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.9,
      ease: "elastic.out(1, 0.5)",
      overwrite: true,
    });
  };

  return (
    <article
      ref={ref}
      onPointerMove={move}
      onPointerLeave={leave}
      className={`group relative overflow-hidden rounded-3xl ${className}`}
    >
      <div ref={glowRef} aria-hidden="true" className="glow" />
      {children}
    </article>
  );
};

export default TiltCard;
