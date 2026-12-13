import { useEffect, useRef } from "react";
import RevealHeading from "../components/RevealHeading";
import TiltCard from "../components/TiltCard";
import DataDemo from "../demos/DataDemo";
import FlowDemo from "../demos/FlowDemo";
import NeuralDemo from "../demos/NeuralDemo";
import SolidDemo from "../demos/SolidDemo";
import WebDemo from "../demos/WebDemo";
import { gsap, useReducedMotion } from "../lib/motion";

const CARDS = [
  {
    title: "AI",
    text: "This network is learning to tell orange from green while you watch. Click the map to add dots and make its job harder.",
    Demo: NeuralDemo,
    look: "bg-petal text-ink",
    span: "lg:col-span-7 lg:row-span-2",
  },
  {
    title: "Web",
    text: "One page, every screen. Drag the handle to squeeze it.",
    Demo: WebDemo,
    look: "bg-sky text-ink",
    span: "lg:col-span-5",
  },
  {
    title: "Data",
    text: "Draw a week of visitors. The maths keeps up.",
    Demo: DataDemo,
    look: "bg-fog text-ink",
    span: "lg:col-span-5",
  },
  {
    title: "3D",
    text: "Grab it, throw it, change what it's made of.",
    Demo: SolidDemo,
    look: "bg-kelp text-fog",
    span: "lg:col-span-5",
  },
  {
    title: "Automation",
    text: "Type a messy name and let three steps sort it out. Switch one off to see what breaks.",
    Demo: FlowDemo,
    look: "bg-tangerine text-ink",
    span: "lg:col-span-7",
  },
];

const Explore = () => {
  const gridRef = useRef(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const context = gsap.context(() => {
      gsap.utils.toArray(".bento").forEach((cell) => {
        gsap.from(cell, {
          y: 90,
          rotateX: -14,
          scale: 0.94,
          transformPerspective: 1000,
          ease: "power2.out",
          scrollTrigger: { trigger: cell, start: "top 100%", end: "top 62%", scrub: 0.4 },
        });
      });
    }, gridRef);
    return () => context.revert();
  }, [reduced]);

  return (
    <section id="explore" aria-label="Explore" className="relative bg-ink py-28 md:py-40">
      <div className="shell">
        <RevealHeading className="max-w-6xl text-[clamp(2.75rem,8vw,7.5rem)]">
          Five fields. Please touch everything.
        </RevealHeading>
        <div ref={gridRef} className="mt-14 grid gap-4 md:mt-20 md:gap-5 lg:grid-cols-12">
          {CARDS.map(({ title, text, Demo, look, span }) => (
            <div key={title} className={`bento min-w-0 ${span}`}>
              <TiltCard className={`flex h-full flex-col gap-5 p-5 md:p-7 ${look}`}>
                <header className="relative">
                  <h3 className="display text-4xl md:text-5xl">{title}</h3>
                  <p className="mt-2 max-w-md text-balance font-medium leading-snug">{text}</p>
                </header>
                <Demo />
              </TiltCard>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Explore;
