import { useEffect, useRef, useState } from "react";
import { readLevels, setSound } from "../lib/sound";

const BARS = 5;

const SoundToggle = () => {
  const [on, setOn] = useState(false);
  const barsRef = useRef(null);

  useEffect(() => {
    const bars = [...barsRef.current.children];
    if (!on) {
      bars.forEach((bar) => (bar.style.transform = "scaleY(0.15)"));
      return;
    }
    // The bars read the real audio signal, so they move with what you hear
    const levels = new Uint8Array(32);
    let frame;
    const draw = () => {
      readLevels(levels);
      bars.forEach((bar, i) => {
        bar.style.transform = `scaleY(${Math.max(0.15, levels[i + (i > 2 ? 1 : 0)] / 255)})`;
      });
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [on]);

  const toggle = () => {
    setSound(!on);
    setOn(!on);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={on}
      aria-label="Sound"
      title={on ? "Turn sound off" : "Turn sound on"}
      className="grid size-11 place-items-center rounded-xl transition-opacity hover:opacity-70"
    >
      <span ref={barsRef} className="flex h-5 items-center gap-[3px]">
        {Array.from({ length: BARS }, (_, i) => (
          <span key={i} className="h-full w-[3px] rounded-full bg-current" />
        ))}
      </span>
    </button>
  );
};

export default SoundToggle;
