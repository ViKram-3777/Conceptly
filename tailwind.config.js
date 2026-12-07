/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#10131A",
        fog: "#E4E9EE",
        tangerine: "#FF5A1F",
        kelp: "#0F4D3F",
        sky: "#8FC7FF",
        petal: "#FFB3D1",
      },
      fontFamily: {
        sans: ["Archivo Variable", "Archivo", "Arial", "sans-serif"],
        mono: ["Martian Mono Variable", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
