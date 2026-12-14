import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Flip } from "gsap/Flip";
import { ACCENTS, BLOCKS, DEFAULT_APP, fromLink, MAX_NAME, toLink } from "../blocks";
import RevealHeading from "../components/RevealHeading";
import { gsap, prefersReducedMotion } from "../lib/motion";
import { blip } from "../lib/sound";

gsap.registerPlugin(Flip);

const NAMES = ["Tuesday club", "Small plans", "Pocket office", "Snack bureau", "Good enough", "Night shift"];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const Icon = ({ path, className = "size-6" }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={path} />
  </svg>
);

const Build = () => {
  const [app, setApp] = useState(() => fromLink(window.location.hash) ?? DEFAULT_APP);
  const [copied, setCopied] = useState("");
  const previewRef = useRef(null);
  const paletteRef = useRef(null);
  const before = useRef(null);
  const accent = ACCENTS[app.accent];

  // Remember where every block is, change the app, then let them slide to their new places
  const change = (patch) => {
    before.current = {
      state: Flip.getState(previewRef.current.querySelectorAll("[data-block]")),
      ids: app.blocks,
    };
    setApp((old) => ({ ...old, ...patch }));
    setCopied("");
  };

  useLayoutEffect(() => {
    const snapshot = before.current;
    before.current = null;
    if (!snapshot || prefersReducedMotion()) return;
    Flip.from(snapshot.state, { duration: 0.55, ease: "power3.inOut", nested: true });
    const added = app.blocks.filter((id) => !snapshot.ids.includes(id));

    // On small screens, follow the newest block so it doesn't land behind the dock
    if (added.length === 1 && window.innerWidth < 1024) {
      const { bottom } = previewRef.current
        .querySelector(`[data-block="${added[0]}"]`)
        .getBoundingClientRect();
      const hidden = bottom - (window.innerHeight - 110);
      if (hidden > 0) window.scrollBy({ top: hidden, behavior: "smooth" });
    }

    added.forEach((id, i) => {
      // A new block flies in from the button that added it
      const block = previewRef.current.querySelector(`[data-block="${id}"]`);
      const source = paletteRef.current.querySelector(`[data-add="${id}"]`).getBoundingClientRect();
      const target = block.getBoundingClientRect();
      gsap.fromTo(
        block,
        {
          x: source.left + source.width / 2 - (target.left + target.width / 2),
          y: source.top + source.height / 2 - (target.top + target.height / 2),
          scale: 0.25,
          rotate: -10,
          opacity: 0.4,
        },
        {
          x: 0,
          y: 0,
          scale: 1,
          rotate: 0,
          opacity: 1,
          duration: 0.8,
          delay: i * 0.13,
          ease: "back.out(1.3)",
          clearProps: "transform,opacity",
        }
      );
    });
  }, [app.blocks, app.wide]);

  useEffect(() => {
    const onHash = () => {
      const shared = fromLink(window.location.hash);
      if (shared) setApp(shared);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const toggle = (id) => {
    const has = app.blocks.includes(id);
    blip(has ? 0 : app.blocks.length + 1);
    change({ blocks: has ? app.blocks.filter((other) => other !== id) : [...app.blocks, id] });
  };

  const move = (index, by) => {
    const blocks = [...app.blocks];
    [blocks[index], blocks[index + by]] = [blocks[index + by], blocks[index]];
    change({ blocks });
  };

  const surprise = () => {
    const blocks = gsap.utils.shuffle(Object.keys(BLOCKS)).slice(0, 3);
    blip(3);
    change({
      blocks,
      name: pick(NAMES.filter((name) => name !== app.name)),
      accent: Math.floor(Math.random() * ACCENTS.length),
      corners: pick([0, 8, 16, 28]),
    });
  };

  const copy = async () => {
    const link = `${window.location.origin}${window.location.pathname}${toLink(app)}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied("Link copied. It opens this exact app.");
    } catch {
      window.history.replaceState(null, "", toLink(app));
      setCopied("Your browser blocked copying, so the link is in the address bar.");
    }
  };

  return (
    <section id="build" aria-label="Build it" className="bg-fog py-28 text-ink md:py-40">
      <div className="shell">
        <RevealHeading className="max-w-6xl text-[clamp(2.75rem,8vw,7.5rem)]">
          Now you. Pick blocks, get an app.
        </RevealHeading>

        <div className="mt-14 flex flex-col gap-5 md:mt-20 lg:grid lg:grid-cols-12 lg:items-start">
          {/* On small screens this wrapper disappears: the preview comes first and the blocks
              stay in reach as a dock at the bottom of the screen */}
          <div className="contents lg:sticky lg:top-24 lg:col-span-5 lg:block lg:space-y-7">
            <div
              ref={paletteRef}
              role="group"
              aria-label="Blocks"
              className="sticky bottom-3 z-30 order-2 grid grid-cols-6 gap-1 rounded-2xl bg-white p-1.5 shadow-xl lg:static lg:grid-cols-3 lg:gap-2.5 lg:bg-transparent lg:p-0 lg:shadow-none"
            >
              {Object.entries(BLOCKS).map(([id, { title, short, icon }]) => {
                const on = app.blocks.includes(id);
                return (
                  <button
                    key={id}
                    type="button"
                    data-add={id}
                    aria-pressed={on}
                    aria-label={title}
                    onClick={() => toggle(id)}
                    className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-1 py-2.5 text-xs font-bold leading-tight transition-colors lg:h-28 lg:items-start lg:justify-between lg:rounded-2xl lg:p-4 lg:text-base ${
                      on ? "bg-ink text-fog" : "bg-white hover:bg-sky"
                    }`}
                  >
                    <Icon path={icon} />
                    <span className="lg:hidden">{short}</span>
                    <span className="hidden lg:inline">{title}</span>
                  </button>
                );
              })}
            </div>

            <div className="order-3 mt-4 grid gap-6 sm:grid-cols-2 lg:mt-0">
              <label className="font-bold">
                App name
                <input
                  value={app.name}
                  maxLength={MAX_NAME}
                  onChange={(event) => setApp({ ...app, name: event.target.value })}
                  className="mt-2 block w-full rounded-xl bg-white px-4 py-3 font-medium"
                />
              </label>
              <label className="font-bold">
                Corners
                <input
                  type="range"
                  min="0"
                  max="28"
                  value={app.corners}
                  onChange={(event) => setApp({ ...app, corners: Number(event.target.value) })}
                  className="mt-5 block w-full accent-ink"
                />
              </label>
              <fieldset>
                <legend className="font-bold">Colour</legend>
                <div className="mt-2 flex gap-2">
                  {ACCENTS.map((option, i) => (
                    <button
                      key={option.name}
                      type="button"
                      aria-label={option.name}
                      aria-pressed={app.accent === i}
                      onClick={() => setApp({ ...app, accent: i })}
                      className={`size-11 rounded-full border-4 border-fog ${app.accent === i ? "ring-[3px] ring-ink" : ""}`}
                      style={{ background: option.color }}
                    />
                  ))}
                </div>
              </fieldset>
              <div role="group" aria-label="Layout" className="hidden md:block">
                <span className="font-bold">Layout</span>
                <div className="mt-2 flex w-fit gap-1 rounded-2xl bg-white p-1 text-sm font-bold">
                  {[
                    ["Phone", false],
                    ["Desktop", true],
                  ].map(([label, wide]) => (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={app.wide === wide}
                      onClick={() => change({ wide })}
                      className={`rounded-xl px-4 py-2.5 leading-none ${app.wide === wide ? "bg-ink text-fog" : ""}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="order-3">
              <div className="flex flex-wrap gap-2.5">
                <button type="button" className="btn bg-tangerine text-ink" data-text="Surprise me" onClick={surprise}>
                  <span>Surprise me</span>
                </button>
                <button type="button" className="btn bg-ink text-fog" data-text="Copy link to this app" onClick={copy}>
                  <span>Copy link to this app</span>
                </button>
              </div>
              <p aria-live="polite" className="mt-3 min-h-[1.5rem] text-sm font-semibold">
                {copied}
              </p>
            </div>
          </div>

          <div
            className="order-1 min-w-0 rounded-3xl p-4 transition-colors duration-500 md:p-10 lg:col-span-7"
            style={{ background: app.accent === 1 ? "#8FC7FF" : "#0F4D3F" }}
          >
            <div
              ref={previewRef}
              className="mx-auto overflow-hidden bg-white shadow-2xl transition-[max-width] duration-500"
              style={{
                "--accent": accent.color,
                "--on-accent": accent.on,
                "--soft": `${app.corners * 0.6}px`,
                borderRadius: `${app.corners + 10}px`,
                maxWidth: app.wide ? "56rem" : "25rem",
              }}
            >
              <header className="bg-[var(--accent)] px-5 py-5 text-[color:var(--on-accent)] transition-colors duration-300">
                <h3 className="display break-words text-3xl">{app.name || "Untitled"}</h3>
              </header>
              <div className={`grid min-h-[26rem] content-start gap-3 p-3 ${app.wide ? "md:grid-cols-2" : ""}`}>
                {app.blocks.map((id, i) => {
                  const { title, Block } = BLOCKS[id];
                  return (
                    <section
                      key={id}
                      data-block={id}
                      aria-label={title}
                      className="min-w-0 bg-fog p-4"
                      style={{ borderRadius: `${app.corners}px` }}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <h4 className="text-lg font-extrabold">{title}</h4>
                        <div className="-mr-1.5 flex">
                          {[
                            [-1, "up", "M6 15l6-6 6 6", i === 0],
                            [1, "down", "M6 9l6 6 6-6", i === app.blocks.length - 1],
                          ].map(([by, way, path, disabled]) => (
                            <button
                              key={way}
                              type="button"
                              aria-label={`Move ${title} ${way}`}
                              disabled={disabled}
                              onClick={() => move(i, by)}
                              className="grid size-9 place-items-center rounded-lg hover:bg-ink/10 disabled:opacity-25"
                            >
                              <Icon path={path} className="size-5" />
                            </button>
                          ))}
                        </div>
                      </div>
                      <Block />
                    </section>
                  );
                })}
                {!app.blocks.length && (
                  <p className="px-6 py-24 text-center font-semibold">
                    An app with nothing in it. Peaceful, but add a block.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Build;
