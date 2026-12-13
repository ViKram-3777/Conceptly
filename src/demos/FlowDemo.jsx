import { useEffect, useRef, useState } from "react";
import { gsap, prefersReducedMotion } from "../lib/motion";
import { blip } from "../lib/sound";

// Each step takes the record, returns a new one, and says what it did.
const STEPS = [
  {
    id: "tidy",
    label: "Tidy the name",
    run: (data) => {
      const name = data.name
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase()
        .replace(/(^|[\s'-])\p{L}/gu, (letter) => letter.toUpperCase());
      return [{ ...data, name }, name];
    },
  },
  {
    id: "handle",
    label: "Make a handle",
    run: (data) => {
      const slug = data.name
        .toLowerCase()
        .replace(/[^\p{L}\p{N}]+/gu, "-")
        .replace(/^-|-$/g, "");
      return [{ ...data, handle: `@${slug}` }, `@${slug}`];
    },
  },
  {
    id: "greet",
    label: "Write a welcome",
    run: (data) => {
      const handle = data.handle ? ` You're ${data.handle} here.` : "";
      return [{ ...data, message: `Welcome in, ${data.name}!${handle}` }, "Message ready"];
    },
  },
];

const FlowDemo = () => {
  const [name, setName] = useState("  ada   LOVELACE ");
  const [enabled, setEnabled] = useState({ tidy: true, handle: true, greet: true });
  const [results, setResults] = useState({});
  const [output, setOutput] = useState("");
  const [running, setRunning] = useState(false);
  const rootRef = useRef(null);
  const tokenRef = useRef(null);
  const timeline = useRef(null);

  useEffect(() => () => timeline.current?.kill(), []);

  const run = (event) => {
    event.preventDefault();
    if (running || !name.trim()) return;
    let data = { name };
    const notes = {};
    STEPS.filter((step) => enabled[step.id]).forEach((step) => {
      [data, notes[step.id]] = step.run(data);
    });
    const final = data.message ?? [data.name, data.handle].filter(Boolean).join(", ");

    if (prefersReducedMotion()) {
      setResults(notes);
      setOutput(final);
      return;
    }

    setRunning(true);
    setResults({});
    setOutput("");
    const token = tokenRef.current;
    const base = rootRef.current.getBoundingClientRect();
    const stops = [...rootRef.current.querySelectorAll("[data-stop]")].map((stop) => {
      const box = stop.getBoundingClientRect();
      return { id: stop.dataset.stop, x: box.left - base.left, y: box.top - base.top };
    });
    const tl = gsap.timeline({ onComplete: () => setRunning(false) });
    timeline.current = tl;
    tl.set(token, { x: stops[0].x, y: stops[0].y, scale: 0, opacity: 1 }).to(token, { scale: 1, duration: 0.25 });
    stops.slice(1).forEach((stop, i) => {
      const skipped = stop.id !== "end" && !enabled[stop.id];
      tl.to(token, { x: stop.x, y: stop.y, duration: skipped ? 0.22 : 0.45, ease: "power2.inOut" });
      if (skipped) return;
      tl.call(() => {
        blip(i);
        if (stop.id === "end") setOutput(final);
        else setResults((old) => ({ ...old, [stop.id]: notes[stop.id] }));
      }).to(token, { scale: 1.7, duration: 0.14, yoyo: true, repeat: 1 });
    });
    tl.to(token, { scale: 0, duration: 0.2 });
  };

  return (
    <form ref={rootRef} data-demo onSubmit={run} className="relative flex flex-1 flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Name of a new member</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={32}
            spellCheck={false}
            autoComplete="off"
            className="w-full whitespace-pre rounded-xl bg-white px-4 py-3 font-semibold text-ink"
          />
          <span data-stop="start" className="absolute bottom-0 left-8" />
        </label>
        <button
          type="submit"
          aria-disabled={running}
          className="rounded-xl bg-ink px-5 py-3 font-bold text-fog aria-disabled:opacity-60"
        >
          Run it
        </button>
      </div>

      <ol className="grid flex-1 gap-3 md:grid-cols-3">
        {STEPS.map((step) => {
          const on = enabled[step.id];
          return (
            <li key={step.id} className="flex">
              <button
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => setEnabled((old) => ({ ...old, [step.id]: !on }))}
                className={`relative flex w-full flex-col justify-between gap-3 rounded-2xl p-4 text-left text-ink transition-colors ${
                  on ? "bg-white" : "bg-white/35"
                }`}
              >
                <span className="flex w-full items-start justify-between gap-2 font-bold leading-tight">
                  {step.label}
                  <span
                    aria-hidden="true"
                    className={`flex h-6 w-10 shrink-0 rounded-full p-1 ${on ? "justify-end bg-kelp" : "bg-ink/40"}`}
                  >
                    <span className="size-4 rounded-full bg-white" />
                  </span>
                </span>
                <span className="min-h-[1.25rem] break-all font-mono text-xs">
                  {on ? results[step.id] : "Skipped"}
                </span>
                <span data-stop={step.id} className="absolute left-1/2 top-0" />
              </button>
            </li>
          );
        })}
      </ol>

      <p aria-live="polite" className="relative min-h-[3.25rem] rounded-xl bg-ink px-4 py-3.5 font-semibold text-fog">
        {output || <span className="text-fog/70">The result lands here.</span>}
        <span data-stop="end" className="absolute left-8 top-0" />
      </p>
      <span
        ref={tokenRef}
        aria-hidden="true"
        className="pointer-events-none absolute -left-2.5 -top-2.5 z-20 size-5 rounded-full border-4 border-white bg-ink opacity-0"
      />
    </form>
  );
};

export default FlowDemo;
