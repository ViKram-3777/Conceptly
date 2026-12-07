import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // three.js is ~500 kB on its own, but it loads separately from the page
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: { three: ["three"], motion: ["gsap", "gsap/ScrollTrigger", "lenis"] },
      },
    },
  },
});
