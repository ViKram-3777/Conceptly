# Conceptly

A small, highly interactive site where visitors explore technology and see what it can build.
Everything on screen is drawn by the browser: there are no photos, videos or sound files.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer. There are no API keys and no database.

```sh
npm install      # once
npm run dev      # development version at http://localhost:5173
npm run build    # production version in dist/
npm run preview  # serve dist/ at http://localhost:4173
npm run lint     # check the code style
```

## What's on the page

| Section    | File                       | What it does                                                          |
| ---------- | -------------------------- | --------------------------------------------------------------------- |
| Loader     | `src/components/Loader.jsx` | Stretches the wordmark while the 3D code loads                        |
| Hero       | `src/sections/Hero.jsx`    | Four 3D scenes. The centre tile opens the next one to full screen     |
| Transition | `src/sections/Morph.jsx`   | A clipped frame grows to full width while a wireframe town turns solid |
| Explore    | `src/sections/Explore.jsx` | Five cards, each with a working demo from `src/demos/`                |
| Build it   | `src/sections/Build.jsx`   | Pick blocks from `src/blocks/` and an app assembles live              |
| Closing    | `src/sections/Closing.jsx` | Letters that widen near the cursor, then the footer                   |

Shared code lives in `src/lib/` (motion, sound, the neural network, the 3D scene loader) and
`src/three/` (the 3D scenes). Colours and fonts are set in `tailwind.config.js`.

## Built with

React 18, Vite 5, Tailwind CSS 3, GSAP (ScrollTrigger and Flip), Lenis, three.js and the Web Audio API.
The fonts are Archivo and Martian Mono, both under the SIL Open Font License.

## Good to know

- 3D code downloads only when it is needed, and scenes pause when they are off screen.
- With "reduce motion" switched on, the page stays fully usable without the moving effects.
- Without WebGL, the same 3D scenes are drawn on a 2D canvas (`src/three/painter.js` and the `flat*` files).
  If the browser drops WebGL while the page is open, the scenes restart by themselves.
- An app made in the playground is stored in its link and nowhere else.

### Add a block to the playground

1. Create a component in `src/blocks/`. Use the `app-button` and `app-field` classes so it follows the
   visitor's colour and corner choices.
2. Add it to `BLOCKS` in `src/blocks/index.js`.
