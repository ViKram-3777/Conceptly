import { useEffect, useState } from "react";
import { scrollToId } from "../lib/motion";
import Logo from "./Logo";
import SoundToggle from "./SoundToggle";

const LINKS = [
  { id: "explore", label: "Explore" },
  { id: "build", label: "Build it" },
];

const Navbar = () => {
  const [hidden, setHidden] = useState(false);
  const [floating, setFloating] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setFloating(y > 40);
      if (Math.abs(y - last) < 6) return; // ignore jitter
      setHidden(y > last && y > 120);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const go = (id) => (event) => {
    event.preventDefault();
    scrollToId(id);
  };

  return (
    <header
      className={`fixed inset-x-3 top-3 z-50 transition-transform duration-500 focus-within:translate-y-0 md:inset-x-6 md:top-5 ${
        hidden ? "-translate-y-[160%]" : ""
      }`}
    >
      <nav
        aria-label="Main"
        className={`flex items-center justify-between rounded-2xl py-1.5 pl-3 pr-1.5 transition-colors duration-500 md:pl-4 ${
          floating ? "bg-white text-ink" : "text-[color:var(--scene-ink)]"
        }`}
      >
        <a href="#top" onClick={go("top")} aria-label="Conceptly, back to top">
          <Logo />
        </a>
        <div className="flex items-center font-semibold">
          {LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              onClick={go(link.id)}
              className="whitespace-nowrap px-2.5 py-3 text-[0.95rem] max-[359px]:px-1.5 max-[359px]:text-sm underline-offset-4 hover:underline md:px-4"
            >
              {link.label}
            </a>
          ))}
          <SoundToggle />
        </div>
      </nav>
    </header>
  );
};

export default Navbar;
