import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../lib/motion";
import { blip } from "../lib/sound";
import { useStage } from "../lib/useStage";

const load = () => import("../three/solidStage").then((module) => module.createSolidStage);
const loadFlat = () =>
  import("../three/flatSolidStage").then((module) => module.createFlatSolidStage);
const SHAPES = ["Knot", "Gem", "Ring", "Cube"];
const FINISHES = ["clay", "chrome", "wire"];

const SolidDemo = () => {
  const { holderRef, stageRef, status } = useStage(load, loadFlat);
  const reduced = useReducedMotion();
  const last = useRef(null);
  const [shape, setShape] = useState(0);
  const [finish, setFinish] = useState("clay");

  useEffect(() => {
    if (!stageRef.current) return;
    stageRef.current.still = reduced;
    stageRef.current.setShape(shape);
  }, [shape, status, reduced, stageRef]);

  useEffect(() => {
    stageRef.current?.setFinish(finish);
  }, [finish, status, stageRef]);

  const move = (event) => {
    if (!last.current) return;
    stageRef.current?.push(event.clientX - last.current.x, event.clientY - last.current.y);
    last.current = { x: event.clientX, y: event.clientY };
  };
  const release = () => (last.current = null);

  const keys = (event) => {
    const turns = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -14], ArrowDown: [0, 14] };
    if (!turns[event.key]) return;
    event.preventDefault();
    stageRef.current?.push(...turns[event.key]);
  };

  return (
    <div data-demo className="relative flex min-h-0 flex-1 flex-col gap-3">
      <div
        ref={holderRef}
        role="img"
        aria-label={`A ${SHAPES[shape].toLowerCase()} with a ${finish} finish. Use the arrow keys to turn it.`}
        tabIndex={0}
        data-cursor="Spin"
        onKeyDown={keys}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        className="relative h-0 min-h-[16rem] flex-1 touch-pan-y rounded-2xl"
      />
      {status.startsWith("flat") && (
        <p className="text-sm">
          Your browser has 3D graphics (WebGL) switched off, so this is drawn in a simpler way.
        </p>
      )}
      <div className="flex flex-wrap gap-2 text-sm font-bold">
        <button
          type="button"
          className="rounded-xl bg-fog px-3.5 py-3 leading-none text-ink hover:bg-white"
          onClick={() => {
            blip(shape);
            setShape((shape + 1) % SHAPES.length);
          }}
        >
          Next shape
        </button>
        <div role="group" aria-label="Finish" className="flex gap-1 rounded-xl bg-ink/30 p-1">
          {FINISHES.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={finish === name}
              onClick={() => setFinish(name)}
              className={`rounded-lg px-3 py-2 capitalize leading-none ${
                finish === name ? "bg-fog text-ink" : "hover:bg-fog/20"
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default SolidDemo;
