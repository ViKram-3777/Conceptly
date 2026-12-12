import { useCallback, useEffect, useRef, useState } from "react";
import { prefersReducedMotion, useInView } from "../lib/motion";
import { createNetwork } from "../lib/network";
import { blip } from "../lib/sound";

const COLS = 48;
const ROWS = 32;
const TEAMS = [
  { name: "Orange", dot: "#FF5A1F", field: [255, 196, 170] },
  { name: "Green", dot: "#0F4D3F", field: [158, 205, 188] },
];

// Two curved arms: easy for a person, impossible to split with a straight line
const starter = () =>
  Array.from({ length: 44 }, (_, i) => {
    const label = i % 2;
    const t = 0.35 + (i / 44) * 2.5;
    const angle = t * 1.7 + label * Math.PI;
    const radius = t * 0.32;
    return {
      x: Math.cos(angle) * radius + (Math.random() - 0.5) * 0.1,
      y: Math.sin(angle) * radius + (Math.random() - 0.5) * 0.1,
      label,
    };
  });

const NeuralDemo = () => {
  const [holderRef, inView] = useInView();
  const canvasRef = useRef(null);
  const smallRef = useRef(null);
  const network = useRef(null);
  const examples = useRef(null);
  const [team, setTeam] = useState(0);
  const [stats, setStats] = useState({ right: 0, steps: 0 });
  network.current ??= createNetwork();
  examples.current ??= starter();

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    const ratio = Math.min(window.devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width) return;
    if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });

    // Ask the network about every cell, then stretch that small picture smoothly
    smallRef.current ??= Object.assign(document.createElement("canvas"), { width: COLS, height: ROWS });
    const small = smallRef.current.getContext("2d");
    const pixels = small.createImageData(COLS, ROWS);
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        const x = ((col + 0.5) / COLS) * 2 - 1;
        const y = ((row + 0.5) / ROWS) * 2 - 1;
        const sure = Math.min(1, Math.max(0, (network.current.predict(x, y) - 0.5) * 4 + 0.5));
        const at = (row * COLS + col) * 4;
        for (let c = 0; c < 3; c++) {
          pixels.data[at + c] = TEAMS[0].field[c] + (TEAMS[1].field[c] - TEAMS[0].field[c]) * sure;
        }
        pixels.data[at + 3] = 255;
      }
    }
    small.putImageData(pixels, 0, 0);
    context.imageSmoothingQuality = "high";
    context.drawImage(smallRef.current, 0, 0, width, height);

    examples.current.forEach((point) => {
      context.beginPath();
      context.arc(((point.x + 1) / 2) * width, ((point.y + 1) / 2) * height, 5.5 * ratio, 0, Math.PI * 2);
      context.fillStyle = TEAMS[point.label].dot;
      context.fill();
      context.lineWidth = 2 * ratio;
      context.strokeStyle = "#fff";
      context.stroke();
    });
  }, []);

  const study = useCallback(
    (rounds) => {
      let right = 0;
      for (let i = 0; i < rounds; i++) right = network.current.train(examples.current);
      draw();
      return { right, steps: network.current.steps() };
    },
    [draw]
  );

  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion()) {
      setStats(study(600));
      return;
    }
    let frame;
    let count = 0;
    const loop = () => {
      const result = study(1);
      if (count++ % 12 === 0) setStats(result);
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [inView, study]);

  // With reduced motion there is no loop, so learn in one go after each change
  const refresh = () => prefersReducedMotion() && setStats(study(600));

  const add = (event) => {
    const box = canvasRef.current.getBoundingClientRect();
    examples.current.push({
      x: ((event.clientX - box.left) / box.width) * 2 - 1,
      y: ((event.clientY - box.top) / box.height) * 2 - 1,
      label: team,
    });
    if (examples.current.length > 160) examples.current.shift();
    blip(team * 2);
    refresh();
  };

  const button = "rounded-xl px-3.5 py-2.5 text-sm font-bold leading-none transition-colors";

  return (
    <div ref={holderRef} data-demo className="relative flex min-h-0 flex-1 flex-col gap-3">
      <canvas
        ref={canvasRef}
        onClick={add}
        data-cursor="Add"
        role="img"
        aria-label="A map of orange and green dots. The background shows which colour the network expects at each spot."
        className="h-0 min-h-[17rem] w-full flex-1 rounded-2xl"
      />
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Colour of the dots you add" className="flex gap-1 rounded-2xl bg-white/60 p-1">
          {TEAMS.map((option, i) => (
            <button
              key={option.name}
              type="button"
              aria-pressed={team === i}
              onClick={() => setTeam(i)}
              className={`${button} flex items-center gap-2 ${team === i ? "bg-ink text-fog" : "hover:bg-white"}`}
            >
              <span className="size-3 rounded-full ring-2 ring-white" style={{ background: option.dot }} />
              {option.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`${button} bg-white/60 hover:bg-white`}
          onClick={() => {
            network.current = createNetwork();
            refresh();
          }}
        >
          Forget everything
        </button>
        <p className="ml-auto text-sm font-semibold tabular-nums">
          {Math.round(stats.right * 100)}% right after {stats.steps.toLocaleString("en")} rounds
        </p>
      </div>
    </div>
  );
};

export default NeuralDemo;
