import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#FAF8F5",
        surface: "#FFFFFF",
        ink: {
          DEFAULT: "#1F1D1A",
          muted: "#6B655D",
          subtle: "#9A9389",
        },
        line: {
          DEFAULT: "#E8E2D9",
          strong: "#D4CCC0",
        },
        brand: {
          DEFAULT: "#EA580C",
          hover: "#C2410C",
          soft: "#FFF4ED",
          border: "#FDBA74",
        },
        veg: "#15803D",
        nonveg: "#B91C1C",
        egg: "#B45309",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 3px rgba(31, 29, 26, 0.05), 0 1px 2px rgba(31, 29, 26, 0.03)",
        card: "0 4px 16px rgba(31, 29, 26, 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
