import { useId, useState } from "react";

const Split = () => {
  const id = useId();
  const [bill, setBill] = useState("84");
  const [people, setPeople] = useState(3);
  const [tip, setTip] = useState(10);
  const each = ((Number(bill) || 0) * (1 + tip / 100)) / people;

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${id}-bill`} className="text-sm font-semibold">
            Bill
          </label>
          <input
            id={`${id}-bill`}
            type="number"
            min="0"
            inputMode="decimal"
            value={bill}
            onChange={(event) => setBill(event.target.value)}
            className="app-field mt-1 w-full"
          />
        </div>
        <div role="group" aria-label="People">
          <span className="text-sm font-semibold">People</span>
          <div className="mt-1 flex items-center justify-between gap-1">
            <button
              type="button"
              aria-label="One fewer"
              className="app-button !px-4"
              onClick={() => setPeople(Math.max(1, people - 1))}
            >
              −
            </button>
            <span aria-live="polite" className="text-lg font-extrabold tabular-nums">
              {people}
            </span>
            <button
              type="button"
              aria-label="One more"
              className="app-button !px-4"
              onClick={() => setPeople(Math.min(20, people + 1))}
            >
              +
            </button>
          </div>
        </div>
      </div>
      <label className="mt-3 block text-sm font-semibold">
        Tip: {tip}%
        <input
          type="range"
          min="0"
          max="30"
          value={tip}
          onChange={(event) => setTip(Number(event.target.value))}
          className="mt-1 block w-full accent-[var(--accent)]"
        />
      </label>
      <p className="mt-2 text-2xl font-extrabold tabular-nums">{each.toFixed(2)} each</p>
    </>
  );
};

export default Split;
