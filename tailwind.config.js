import defaultTheme from "tailwindcss/defaultTheme.js";

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      // Scale typography, never the root rem or breakpoints used by the responsive layout.
      fontSize: Object.fromEntries(Object.entries(defaultTheme.fontSize).map(([key, [size, options]]) => [
        key, [`calc(${size} * var(--orbita-text-scale, 1))`, {
          ...options,
          lineHeight: options.lineHeight.endsWith("rem") ? `calc(${options.lineHeight} * var(--orbita-text-scale, 1))` : options.lineHeight,
        }],
      ])),
      // Explicit leading-5/6/etc must grow with text as well, otherwise paragraphs overlap.
      lineHeight: Object.fromEntries(Object.entries(defaultTheme.lineHeight)
        .filter(([, value]) => value.endsWith("rem"))
        .map(([key, value]) => [key, `calc(${value} * var(--orbita-text-scale, 1))`])),
      colors: {
        ink: "rgb(var(--ink) / <alpha-value>)",
        mist: "rgb(var(--mist) / <alpha-value>)",
        brand: "rgb(var(--brand) / <alpha-value>)",
        surface: "rgb(var(--surface) / <alpha-value>)",
      },
    },
  },
  plugins: [],
};
