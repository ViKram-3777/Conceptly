import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

gsap.registerPlugin(ScrollTrigger);

const mediaStore = (query) => {
  const list = window.matchMedia(query);
  return {
    get: () => list.matches,
    subscribe: (notify) => {
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
  };
};

const reducedStore = mediaStore("(prefers-reduced-motion: reduce)");
const fineStore = mediaStore("(hover: hover) and (pointer: fine)");

export const prefersReducedMotion = reducedStore.get;
export const useReducedMotion = () =>
  useSyncExternalStore(reducedStore.subscribe, reducedStore.get);
export const useFinePointer = () => useSyncExternalStore(fineStore.subscribe, fineStore.get);

let lenis = null;

// Smooth scrolling, driven by GSAP's clock so scroll effects never drift from it.
export const useSmoothScroll = (locked) => {
  const reduced = useReducedMotion();

  useEffect(() => {
    if (reduced) return;
    lenis = new Lenis({ lerp: 0.12 });
    const raf = (time) => lenis?.raf(time * 1000);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenis = null;
    };
  }, [reduced]);

  useEffect(() => {
    document.documentElement.style.overflow = locked ? "hidden" : "";
    if (locked) lenis?.stop();
    else lenis?.start();
  }, [locked, reduced]);
};

// The page grows and shrinks as blocks are added, so scroll effects must measure again
export const useScrollRefresh = () => {
  useEffect(() => {
    let timer;
    let height = document.body.offsetHeight;
    const observer = new ResizeObserver(() => {
      if (document.body.offsetHeight === height) return;
      height = document.body.offsetHeight;
      clearTimeout(timer);
      timer = setTimeout(() => ScrollTrigger.refresh(true), 250);
    });
    observer.observe(document.body);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, []);
};

export const scrollToId = (id) => {
  const target = document.getElementById(id);
  if (!target) return;
  if (lenis) lenis.scrollTo(target, { duration: 1.4 });
  else target.scrollIntoView();
  // Move keyboard focus with the view, as a normal anchor link would
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
};

// True while the element is near the screen. Used to load and to pause heavy parts.
export const useInView = (margin = "0px") => {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      rootMargin: margin,
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [margin]);

  return [ref, inView];
};

export { gsap, ScrollTrigger };
