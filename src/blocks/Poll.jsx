import { useState } from "react";

const OPTIONS = ["Noodles", "Tacos", "Soup, again"];

const Poll = () => {
  const [votes, setVotes] = useState(OPTIONS.map(() => 0));
  const total = votes.reduce((a, b) => a + b, 0);

  return (
    <>
      <p className="mb-2 font-semibold">Where is Friday lunch?</p>
      <div className="space-y-1.5">
        {OPTIONS.map((option, i) => {
          const share = total ? Math.round((votes[i] / total) * 100) : 0;
          return (
            <button
              key={option}
              type="button"
              onClick={() => setVotes(votes.map((v, n) => (n === i ? v + 1 : v)))}
              className="relative flex w-full justify-between overflow-hidden rounded-[var(--soft)] bg-ink/10 px-3.5 py-2.5 text-left font-semibold"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 origin-left bg-[var(--accent)] transition-transform duration-500"
                style={{ transform: `scaleX(${share / 100})`, opacity: 0.55 }}
              />
              <span className="relative">{option}</span>
              <span className="relative tabular-nums">{share}%</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-sm">{total === 1 ? "1 vote" : `${total} votes`}. Vote as often as you like.</p>
    </>
  );
};

export default Poll;
