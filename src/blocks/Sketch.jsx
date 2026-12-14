import { useEffect, useRef } from "react";

const Sketch = () => {
  const canvasRef = useRef(null);
  const last = useRef(null);

  useEffect(() => {
    // Match the canvas to its real size once, and keep the drawing if that size changes
    const canvas = canvasRef.current;
    const observer = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (!width || (canvas.width === width && canvas.height === height)) return;
      const copy = document.createElement("canvas");
      Object.assign(copy, { width: canvas.width, height: canvas.height });
      copy.getContext("2d").drawImage(canvas, 0, 0);
      Object.assign(canvas, { width, height });
      canvas.getContext("2d").drawImage(copy, 0, 0, width, height);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const point = (event) => {
    const canvas = canvasRef.current;
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / box.width) * canvas.width,
      y: ((event.clientY - box.top) / box.height) * canvas.height,
    };
  };

  const draw = (event) => {
    if (!last.current) return;
    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    const next = point(event);
    context.strokeStyle = getComputedStyle(canvas).getPropertyValue("--accent");
    context.lineWidth = (canvas.width / canvas.clientWidth) * 7;
    context.lineCap = "round";
    context.beginPath();
    context.moveTo(last.current.x, last.current.y);
    context.lineTo(next.x, next.y);
    context.stroke();
    last.current = next;
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Drawing area"
        data-cursor="Draw"
        width={4}
        height={2}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          last.current = point(event);
          draw(event);
        }}
        onPointerMove={draw}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
        className="block h-40 w-full touch-none rounded-[var(--soft)] bg-ink/10"
      />
      <button
        type="button"
        className="app-button mt-2.5"
        onClick={() => {
          const canvas = canvasRef.current;
          canvas.getContext("2d").clearRect(0, 0, canvas.width, canvas.height);
        }}
      >
        Wipe it clean
      </button>
    </>
  );
};

export default Sketch;
