import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Option A — Obsidian Gallery
        canvas: "#0A0A0B",
        elevated: "#141416",
        bone: "#F5F2EC",
        stone: "#B0AAA0",
        champagne: {
          DEFAULT: "#D4AF6A",
          hover: "#E0BE7D",
        },
        hairline: "#232327",
        // Back-compat aliases used across existing routes
        cream: "#F5F2EC",
        gold: {
          DEFAULT: "#D4AF6A",
          hover: "#E0BE7D",
        },
        card: "#141416",
        border: "#232327",
        muted: "#B0AAA0",
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        serif: ["var(--font-playfair)", "Georgia", "serif"],
        display: ["var(--font-playfair)", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
export default config;
