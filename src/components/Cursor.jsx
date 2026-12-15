import { useEffect, useRef } from "react";
import { gsap, useFinePointer, useReducedMotion } from "../lib/motion";

// Elements opt in with data-cursor="Label"; links and buttons just grow the ring.
const Cursor = () => {
  const dotRef = useRef(null);
  const ringRef = useRef(null);
  const labelRef = useRef(null);
  const reduced = useReducedMotion();
  const active = useFinePointer() && !reduced;

  useEffect(() => {
    if (!active) return;
    const root = document.documentElement;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    const ringX = gsap.quickTo(ring, "x", { duration: 0.35, ease: "power3" });
    const ringY = gsap.quickTo(ring, "y", { duration: 0.35, ease: "power3" });
    let mode = "";

    const setMode = (target) => {
      const tagged = target.closest?.("[data-cursor]");
      const text = tagged?.dataset.cursor ?? "";
      const next = target.closest?.("input, textarea")
        ? "hidden"
        : text || (target.closest?.("a, button, [role=slider]") ? "link" : "idle");
      if (next === mode) return;
      mode = next;
      if (text) label.textContent = text;
      gsap.to(ring, {
        scale: text ? 1.8 : next === "link" ? 1.5 : 1,
        opacity: next === "hidden" ? 0 : 1,
        duration: 0.3,
      });
      gsap.to(dot, { scale: next === "hidden" ? 0 : 1, duration: 0.2 });
      gsap.to(label, { scale: text ? 1 : 0, duration: 0.3, ease: "back.out(2)" });
    };

    const move = (event) => {
      if (event.pointerType === "touch") return;
      root.classList.add("has-cursor");
      gsap.set([dot, ring, label], { visibility: "visible" });
      gsap.set([dot, label], { x: event.clientX, y: event.clientY });
      ringX(event.clientX);
      ringY(event.clientY);
      setMode(event.target);
    };
    // Scrolling slides new things under a cursor that hasn't moved, so look again
    let waiting;
    const scroll = () => {
      clearTimeout(waiting);
      waiting = setTimeout(() => {
        const under = document.elementFromPoint(gsap.getProperty(dot, "x"), gsap.getProperty(dot, "y"));
        if (under) setMode(under);
      }, 60);
    };
    const leave = () => gsap.set([dot, ring, label], { visibility: "hidden" });

    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    root.addEventListener("pointerleave", leave);
    return () => {
      clearTimeout(waiting);
      root.classList.remove("has-cursor");
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div aria-hidden="true">
      <div className="pointer-events-none fixed inset-0 z-[90] mix-blend-difference">
        <div
          ref={ringRef}
          className="invisible absolute -left-5 -top-5 size-10 rounded-full border-2 border-fog"
        />
        <div ref={dotRef} className="invisible absolute -left-1 -top-1 size-2 rounded-full bg-fog" />
      </div>
      <span
        ref={labelRef}
        className="pointer-events-none invisible fixed left-7 top-7 z-[90] origin-top-left scale-0 rounded-lg bg-ink px-2.5 py-1.5 text-sm font-bold leading-none text-fog"
      />
    </div>
  );
};

export default Cursor;
