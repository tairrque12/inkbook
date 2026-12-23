import type { Config } from "tailwindcss";

/** Line-up: sky-blue ground, yellow for the loud words and the next step, black for everything read. */
const config: Config = {
  content: ["./src/components/**/*.{ts,tsx}", "./src/app/**/*.{ts,tsx}"],
  // Touch screens keep :hover after a tap, which left buttons looking pressed.
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        paper: "rgb(var(--paper) / <alpha-value>)",
        sheet: "rgb(var(--sheet) / <alpha-value>)",
        sun: "rgb(var(--sun) / <alpha-value>)",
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
        display: ["var(--font-display)", "Impact", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
