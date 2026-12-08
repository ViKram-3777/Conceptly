import { useSyncExternalStore } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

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

export { gsap, ScrollTrigger };
