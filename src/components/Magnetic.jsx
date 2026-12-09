import { useEffect, useRef } from "react";
import { gsap, useFinePointer, useReducedMotion } from "../lib/motion";

// Pulls its child toward the cursor while the cursor is near, then springs back.
const Magnetic = ({ children, strength = 0.35, className = "inline-block" }) => {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  const active = useFinePointer() && !reduced;

  useEffect(() => {
    if (!active) return;
    const zone = ref.current;
    const target = zone.firstElementChild;

    const move = (event) => {
      const box = zone.getBoundingClientRect();
      gsap.to(target, {
        x: (event.clientX - box.left - box.width / 2) * strength,
        y: (event.clientY - box.top - box.height / 2) * strength,
        duration: 0.4,
        ease: "power3.out",
        overwrite: true,
      });
    };
    const leave = () =>
      gsap.to(target, { x: 0, y: 0, duration: 0.9, ease: "elastic.out(1, 0.4)", overwrite: true });

    zone.addEventListener("pointermove", move);
    zone.addEventListener("pointerleave", leave);
    return () => {
      zone.removeEventListener("pointermove", move);
      zone.removeEventListener("pointerleave", leave);
      gsap.killTweensOf(target);
      gsap.set(target, { clearProps: "transform" });
    };
  }, [active, strength]);

  return (
    <span ref={ref} className={className}>
      {children}
    </span>
  );
};

export default Magnetic;
