import type { Config } from "tailwindcss";

/** Stencil: thermal-paper ground, violet transfer ink, green-soap accent. */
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
      fontFamily: {
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
export default config;
