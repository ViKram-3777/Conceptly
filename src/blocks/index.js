import Beats from "./Beats";
import Poll from "./Poll";
import Sketch from "./Sketch";
import Split from "./Split";
import Tasks from "./Tasks";
import Timer from "./Timer";

// `icon` is an SVG path drawn on a 24 x 24 grid
export const BLOCKS = {
  tasks: { title: "Tasks", short: "Tasks", Block: Tasks, icon: "M4 7l2 2 3-4M4 17l2 2 3-4M13 7h7M13 17h7" },
  timer: { title: "Timer", short: "Timer", Block: Timer, icon: "M12 8v5l3 2M9 2h6M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16" },
  poll: { title: "Poll", short: "Poll", Block: Poll, icon: "M4 5h15M4 12h9M4 19h12" },
  sketch: { title: "Sketchpad", short: "Sketch", Block: Sketch, icon: "M3 17c4-9 6-9 7-4s4 5 5 0 3-5 6-4" },
  beats: { title: "Beat maker", short: "Beats", Block: Beats, icon: "M5 20V10M10 20V4M15 20v-7M20 20V8" },
  split: { title: "Bill splitter", short: "Split", Block: Split, icon: "M12 3v18M4 8l-2 4 2 4M20 8l2 4-2 4M7 12h10" },
};

export const ACCENTS = [
  { name: "Tangerine", color: "#FF5A1F", on: "#10131A" },
  { name: "Kelp", color: "#0F4D3F", on: "#FFFFFF" },
  { name: "Sky", color: "#8FC7FF", on: "#10131A" },
  { name: "Petal", color: "#FFB3D1", on: "#10131A" },
  { name: "Ink", color: "#10131A", on: "#FFFFFF" },
];

const MAX_NAME = 18;

export const DEFAULT_APP = { name: "Weekend kit", accent: 0, corners: 16, wide: false, blocks: ["tasks"] };

// The whole app fits in the link: #app=Weekend+kit&color=0&corners=16&blocks=tasks.timer
export const toLink = (app) =>
  `#${new URLSearchParams({
    app: app.name,
    color: app.accent,
    corners: app.corners,
    ...(app.wide && { wide: 1 }),
    blocks: app.blocks.join("."),
  })}`;

export const fromLink = (hash) => {
  const params = new URLSearchParams(hash.slice(1));
  if (!params.has("app")) return null;
  // Anyone can edit a link, so keep only values that make sense
  const accent = Number(params.get("color"));
  const corners = Number(params.get("corners"));
  const blocks = (params.get("blocks") ?? "").split(".").filter((id) => Object.hasOwn(BLOCKS, id));
  return {
    name: params.get("app").slice(0, MAX_NAME),
    accent: ACCENTS[accent] ? accent : 0,
    corners: corners >= 0 && corners <= 28 ? corners : 16,
    wide: params.get("wide") === "1",
    blocks: [...new Set(blocks)],
  };
};

export { MAX_NAME };
