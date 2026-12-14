import { useEffect, useRef, useState } from "react";
import { blip } from "../lib/sound";

const CHOICES = [1, 5, 25];
const AROUND = 2 * Math.PI * 52;

const Timer = () => {
  const [minutes, setMinutes] = useState(5);
  const [left, setLeft] = useState(5 * 60);
  const [running, setRunning] = useState(false);
  const endsAt = useRef(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      // Measured from the clock, so it stays right even if the tab sleeps
      const seconds = Math.max(0, Math.ceil((endsAt.current - Date.now()) / 1000));
      setLeft(seconds);
      if (!seconds) {
        setRunning(false);
        blip(4);
      }
    }, 200);
    return () => clearInterval(id);
  }, [running]);

  const choose = (value) => {
    setMinutes(value);
    setLeft(value * 60);
    setRunning(false);
  };

  const toggle = () => {
    const seconds = left || minutes * 60;
    setLeft(seconds);
    endsAt.current = Date.now() + seconds * 1000;
    setRunning(!running);
  };

  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;

  return (
    <div className="flex items-center gap-4">
      <div className="relative size-24 shrink-0">
        <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden="true">
          <circle cx="60" cy="60" r="52" fill="none" stroke="#10131A" strokeOpacity="0.12" strokeWidth="12" />
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="12"
            strokeDasharray={AROUND}
            strokeDashoffset={AROUND * (1 - left / (minutes * 60))}
          />
        </svg>
        <span role="timer" className="absolute inset-0 grid place-items-center text-xl font-extrabold tabular-nums">
          {left ? text : "Done"}
        </span>
      </div>
      <div className="space-y-2.5">
        <div role="group" aria-label="Length in minutes" className="flex gap-1">
          {CHOICES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={minutes === value}
              onClick={() => choose(value)}
              className={`rounded-lg px-2 py-2 text-sm font-bold leading-none ${
                minutes === value ? "bg-ink text-white" : "bg-ink/10"
              }`}
            >
              {value}m
            </button>
          ))}
        </div>
        <button type="button" onClick={toggle} className="app-button">
          {running ? "Pause" : "Start"}
        </button>
      </div>
    </div>
  );
};

export default Timer;
