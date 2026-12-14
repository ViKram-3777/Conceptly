import { useEffect, useRef, useState } from "react";
import { getContext } from "../lib/sound";

const STEPS = 8;
const STEP_TIME = 0.17;

const tone = (audio, when, { from, to, length, type, volume }) => {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, when);
  osc.frequency.exponentialRampToValueAtTime(to, when + length);
  gain.gain.setValueAtTime(volume, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(when);
  osc.stop(when + length);
};

const hiss = (audio, when) => {
  const buffer = audio.createBuffer(1, audio.sampleRate * 0.05, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const gain = audio.createGain();
  filter.type = "highpass";
  filter.frequency.value = 6000;
  gain.gain.value = 0.22;
  source.buffer = buffer;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start(when);
};

const ROWS = [
  { name: "Thump", play: (a, t) => tone(a, t, { from: 150, to: 45, length: 0.22, type: "sine", volume: 0.6 }) },
  { name: "Tss", play: hiss },
  { name: "Bloop", play: (a, t) => tone(a, t, { from: 420, to: 640, length: 0.14, type: "triangle", volume: 0.22 }) },
];

const START = [
  [1, 0, 0, 0, 1, 0, 1, 0],
  [0, 0, 1, 0, 0, 0, 1, 0],
  [0, 1, 0, 0, 0, 1, 0, 0],
];

const Beats = () => {
  const [grid, setGrid] = useState(START);
  const [playing, setPlaying] = useState(false);
  const [step, setStep] = useState(-1);
  const gridRef = useRef(grid);
  gridRef.current = grid;

  useEffect(() => {
    if (!playing) return;
    const audio = getContext();
    let next = 0;
    let time = audio.currentTime + 0.08;
    const timers = new Set();
    // Notes are booked slightly early on the audio clock, so the rhythm never wobbles
    const schedule = setInterval(() => {
      while (time < audio.currentTime + 0.12) {
        const now = next;
        ROWS.forEach((row, r) => gridRef.current[r][now] && row.play(audio, time));
        const timer = setTimeout(
          () => {
            timers.delete(timer);
            setStep(now);
          },
          Math.max(0, (time - audio.currentTime) * 1000)
        );
        timers.add(timer);
        next = (next + 1) % STEPS;
        time += STEP_TIME;
      }
    }, 30);
    return () => {
      clearInterval(schedule);
      timers.forEach(clearTimeout);
      setStep(-1);
    };
  }, [playing]);

  const flip = (r, s) =>
    setGrid(grid.map((row, i) => (i === r ? row.map((on, n) => (n === s ? Number(!on) : on)) : row)));

  return (
    <>
      <div className="space-y-1.5">
        {ROWS.map((row, r) => (
          <div key={row.name} className="flex items-center gap-1.5">
            <span className="w-14 shrink-0 text-sm font-semibold">{row.name}</span>
            {grid[r].map((on, s) => (
              <button
                key={s}
                type="button"
                aria-pressed={Boolean(on)}
                aria-label={`${row.name}, beat ${s + 1}`}
                onClick={() => flip(r, s)}
                className={`h-9 min-w-0 flex-1 rounded-md transition-transform ${on ? "bg-[var(--accent)]" : "bg-ink/10"} ${
                  step === s ? "scale-90 ring-2 ring-ink" : ""
                }`}
              />
            ))}
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setPlaying(!playing)} className="app-button mt-3">
        {playing ? "Stop" : "Play"}
      </button>
    </>
  );
};

export default Beats;
