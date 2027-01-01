import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        canvas: "#FAF7F2",
        surface: "#FFFFFF",
        sand: "#F3EDE4",
        ink: {
          DEFAULT: "#1C1917",
          muted: "#57534E",
          subtle: "#8C857B",
        },
        line: {
          DEFAULT: "#E7DFD3",
          strong: "#D4C9BA",
        },
        brand: {
          DEFAULT: "#E24B0C",
          hover: "#C23D06",
          soft: "#FFF3EC",
          border: "#F9B899",
          dark: "#9A2F04",
        },
        veg: "#15803D",
        nonveg: "#B91C1C",
        egg: "#B45309",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "ui-sans-serif", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(28, 25, 23, 0.04), 0 1px 4px rgba(28, 25, 23, 0.04)",
        card: "0 6px 24px -6px rgba(28, 25, 23, 0.08), 0 2px 6px rgba(28, 25, 23, 0.04)",
        elevated: "0 18px 44px -12px rgba(28, 25, 23, 0.14), 0 4px 12px rgba(28, 25, 23, 0.05)",
      },
    },
  },
  plugins: [],
};

export default config;
