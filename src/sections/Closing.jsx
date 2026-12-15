import { useEffect, useRef } from "react";
import Logo from "../components/Logo";
import Magnetic from "../components/Magnetic";
import { gsap, scrollToId, useFinePointer, useInView, useReducedMotion } from "../lib/motion";

const LINES = ["Go make", "something", "odd."];
const NARROW = 66;
const WIDE = 125;

// Archivo is a variable font: its width is a dial, not a fixed style. Every letter gets its own
// dial here, turned up by how close the cursor is. On touch screens a wave does the turning.
const StretchyWords = () => {
  const [rootRef, inView] = useInView();
  const pointer = useRef(null);
  const reduced = useReducedMotion();
  const fine = useFinePointer();

  useEffect(() => {
    if (reduced || !inView) return;
    const root = rootRef.current;
    const letters = [...root.querySelectorAll(".letter")];
    const widths = letters.map(() => 90);

    const track = (event) => (pointer.current = { x: event.clientX, y: event.clientY });
    const forget = () => (pointer.current = null);
    if (fine) {
      root.parentElement.addEventListener("pointermove", track);
      root.parentElement.addEventListener("pointerleave", forget);
    }

    const tick = (time) => {
      const reach = root.clientWidth * 0.2;
      // Read every position first, then write, so the browser lays the text out only once
      const goals = letters.map((letter, i) => {
        if (!pointer.current) return 0.5 + 0.5 * Math.sin(time * 1.8 - i * 0.55);
        const box = letter.getBoundingClientRect();
        const dx = pointer.current.x - (box.left + box.width / 2);
        const dy = pointer.current.y - (box.top + box.height / 2);
        return Math.exp(-(dx * dx + dy * dy) / (2 * reach * reach));
      });
      letters.forEach((letter, i) => {
        widths[i] += (NARROW + (WIDE - NARROW) * goals[i] - widths[i]) * 0.12;
        letter.style.fontStretch = `${widths[i].toFixed(1)}%`;
      });
    };
    gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      root.parentElement.removeEventListener("pointermove", track);
      root.parentElement.removeEventListener("pointerleave", forget);
    };
  }, [reduced, inView, fine, rootRef]);

  return (
    <h2 ref={rootRef} aria-label={LINES.join(" ")} className="display text-[clamp(3.5rem,15vw,15rem)] !leading-[0.86]">
      {LINES.map((line) => (
        <span key={line} aria-hidden="true" className="block whitespace-pre">
          {[...line].map((character, i) => (
            <span key={i} className="letter">
              {character}
            </span>
          ))}
        </span>
      ))}
    </h2>
  );
};

const Closing = () => {
  const go = (id) => (event) => {
    event.preventDefault();
    scrollToId(id);
  };

  return (
    <>
      <section aria-label="Start building" className="overflow-hidden bg-tangerine py-28 text-ink md:py-36">
        <div className="shell">
          <StretchyWords />
          <div className="mt-12 flex flex-col items-start gap-7 md:mt-16 md:flex-row md:items-center md:gap-10">
            <Magnetic>
              <button
                type="button"
                className="btn bg-ink text-lg text-fog"
                data-text="Back to the blocks"
                onClick={() => scrollToId("build")}
              >
                <span>Back to the blocks</span>
              </button>
            </Magnetic>
            <p className="max-w-sm text-balance text-lg font-semibold leading-snug">
              Six blocks, five colours and one silly name are enough to start.
            </p>
          </div>
        </div>
      </section>
      <footer className="bg-ink py-12 text-fog md:py-16">
        <div className="shell flex flex-col gap-10 md:flex-row md:items-end md:justify-between">
          <div className="max-w-md">
            <Logo />
            <p className="mt-5 leading-relaxed">
              There isn&apos;t a single photo or video on this site. Your own device draws everything you see, with
              React, GSAP, Lenis and three.js.
            </p>
          </div>
          <nav aria-label="Footer" className="-mx-3 flex flex-wrap font-semibold">
            {[
              ["explore", "Explore"],
              ["build", "Build it"],
              ["top", "Back to top"],
            ].map(([id, label]) => (
              <a key={id} href={`#${id}`} onClick={go(id)} className="px-3 py-3 underline-offset-4 hover:underline">
                {label}
              </a>
            ))}
          </nav>
        </div>
      </footer>
    </>
  );
};

export default Closing;
