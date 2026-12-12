import { useRef, useState } from "react";
import { blip } from "../lib/sound";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const START = [22, 35, 30, 48, 57, 71, 64];
const clamp = (value) => Math.round(Math.min(100, Math.max(0, value)));

// Ordinary least squares: the straight line that sits closest to all the bars
const fitLine = (values) => {
  const middle = (values.length - 1) / 2;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  let top = 0;
  let bottom = 0;
  values.forEach((value, i) => {
    top += (i - middle) * (value - mean);
    bottom += (i - middle) ** 2;
  });
  return { mean, at: (i) => mean + (top / bottom) * (i - middle) };
};

const DataDemo = () => {
  const [values, setValues] = useState(START);
  const [hovered, setHovered] = useState(null);
  const chartRef = useRef(null);
  const line = fitLine(values);
  const next = clamp(line.at(values.length));
  const best = values.indexOf(Math.max(...values));

  const change = (index, value) =>
    setValues((old) => old.map((v, i) => (i === index ? clamp(value) : v)));

  const paint = (event) => {
    const box = chartRef.current.getBoundingClientRect();
    const index = Math.floor(((event.clientX - box.left) / box.width) * values.length);
    const inside = index >= 0 && index < values.length;
    setHovered(inside ? index : null);
    if (inside && event.currentTarget.hasPointerCapture(event.pointerId)) {
      change(index, (1 - (event.clientY - box.top) / box.height) * 100);
    }
  };

  const keys = (index) => (event) => {
    const step = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5 }[event.key];
    if (!step) return;
    event.preventDefault();
    change(index, values[index] + step);
  };

  return (
    <div data-demo className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={chartRef}
        data-cursor="Draw"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          blip(1);
          paint(event);
        }}
        onPointerMove={paint}
        onPointerLeave={() => setHovered(null)}
        className="relative flex min-h-[12rem] flex-1 touch-pan-y border-b-2 border-ink/25"
      >
        {values.map((value, i) => (
          <div
            key={DAYS[i]}
            role="slider"
            tabIndex={0}
            aria-label={`${DAYS[i]} visitors`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={value}
            onKeyDown={keys(i)}
            onFocus={() => setHovered(i)}
            onBlur={() => setHovered(null)}
            className="relative flex-1 rounded-md"
          >
            <div
              className="absolute inset-x-[19%] bottom-0 rounded-t-[4px] bg-kelp transition-[height] duration-150"
              style={{ height: `${value}%`, opacity: hovered === null || hovered === i ? 1 : 0.55 }}
            />
            {hovered === i && (
              <span
                className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 rounded-lg bg-ink px-2 py-1.5 text-sm font-bold leading-none text-fog"
                style={{ bottom: `min(${value}% + 0.5rem, 100% - 1.5rem)` }}
              >
                {value}
              </span>
            )}
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 size-full"
        >
          <line
            x1="0"
            x2="100"
            y1={100 - line.at(-0.5)}
            y2={100 - line.at(values.length - 0.5)}
            stroke="#FF5A1F"
            strokeWidth="3"
            strokeDasharray="8 5"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      </div>
      <div aria-hidden="true" className="mt-1.5 flex text-xs font-semibold text-ink/70">
        {DAYS.map((day) => (
          <span key={day} className="flex-1 text-center">
            {day.slice(0, 3)}
          </span>
        ))}
      </div>
      <p className="mt-3 text-sm font-semibold leading-snug">
        Average {Math.round(line.mean)} visitors, best on {DAYS[best]}. The dashed trend points to {next} next
        Monday.
      </p>
    </div>
  );
};

export default DataDemo;
