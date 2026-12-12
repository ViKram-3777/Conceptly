import { useEffect, useRef, useState } from "react";

const MIN = 34;
const rem = 16;

// The small page inside uses CSS container queries, so it reacts to its own width,
// exactly as a real site reacts to the width of a phone or a laptop.
const WebDemo = () => {
  const trackRef = useRef(null);
  const pageRef = useRef(null);
  const [width, setWidth] = useState(100);
  const [device, setDevice] = useState("Laptop");

  // Same breakpoints as the container queries in index.css
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const inner = entry.contentRect.width;
      setDevice(inner >= 21 * rem ? "Laptop" : inner >= 12 * rem ? "Tablet" : "Phone");
    });
    observer.observe(pageRef.current);
    return () => observer.disconnect();
  }, []);

  const set = (value) => setWidth(Math.min(100, Math.max(MIN, value)));

  const drag = (event) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const box = trackRef.current.getBoundingClientRect();
    set(((event.clientX - box.left) / box.width) * 100);
  };

  const keys = (event) => {
    const steps = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, Home: -100, End: 100 };
    const change = steps[event.key];
    if (!change) return;
    event.preventDefault();
    set(width + change);
  };

  return (
    <div data-demo className="relative flex min-h-0 flex-1 flex-col">
      <div className="flex flex-1 pr-6">
        <div ref={trackRef} className="relative min-h-[14rem] flex-1">
          <div className="absolute inset-y-0 left-0" style={{ width: `${width}%` }}>
            <div ref={pageRef} className="mini-page h-full overflow-hidden rounded-2xl bg-white p-3 text-ink">
              <div className="mini-layout">
                <div className="mini-nav">
                  <b>Tidepool</b>
                  <i />
                  <i />
                  <i />
                </div>
                <div className="mini-hero">Snorkels for city people</div>
                <div className="mini-card bg-tangerine" />
                <div className="mini-card bg-kelp" />
                <div className="mini-card bg-petal" />
              </div>
            </div>
            <div
              role="slider"
              tabIndex={0}
              aria-label="Page width"
              aria-valuemin={MIN}
              aria-valuemax={100}
              aria-valuenow={Math.round(width)}
              aria-valuetext={`${device} width`}
              data-cursor="Drag"
              onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
              onPointerMove={drag}
              onKeyDown={keys}
              className="absolute -right-6 top-1/2 grid h-20 w-11 -translate-y-1/2 touch-none place-items-center rounded-xl"
            >
              <span className="flex h-14 w-5 items-center justify-center gap-[3px] rounded-lg bg-ink">
                <span className="h-5 w-0.5 rounded bg-fog" />
                <span className="h-5 w-0.5 rounded bg-fog" />
              </span>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-sm font-semibold">{device} layout</p>
    </div>
  );
};

export default WebDemo;
