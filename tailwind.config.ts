import type { Config } from "tailwindcss";

/** Blackwork: black on white, square corners. Skin is the only colour; red is for errors. */
const config: Config = {
  content: ["./src/components/**/*.{ts,tsx}", "./src/app/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--paper) / <alpha-value>)",
        sheet: "rgb(var(--sheet) / <alpha-value>)",
        ink: "rgb(var(--ink) / <alpha-value>)",
        graphite: "rgb(var(--graphite) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        stencil: {
          DEFAULT: "rgb(var(--stencil) / <alpha-value>)",
          deep: "rgb(var(--stencil-deep) / <alpha-value>)",
        },
        open: "rgb(var(--open) / <alpha-value>)",
        alarm: "rgb(var(--alarm) / <alpha-value>)",
      },
      borderRadius: { md: "0", sm: "0" },
      fontFamily: {
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        display: ["var(--font-body)", "Arial Black", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
