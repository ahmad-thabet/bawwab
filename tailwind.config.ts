import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Bawwab brand: deep gate green (v0.4.0 design system)
        brand: {
          50: "#f0f7f2",
          100: "#dcefe3",
          200: "#bbdfc9",
          300: "#8ec7a6",
          400: "#5ca87e",
          500: "#3a8a61",
          600: "#296e4c",
          700: "#22583e",
          800: "#1d4633",
          900: "#183a2b",
          950: "#0c2017",
        },
        // Warm neutral for surfaces and borders
        sand: {
          50: "#faf9f5",
          100: "#f3f0e8",
          200: "#e5dfd0",
          300: "#d4c9ae",
          400: "#bfae86",
          500: "#ad9568",
          600: "#8f7952",
          700: "#746143",
          800: "#5f503a",
          900: "#4f4332",
        },
        gold: {
          300: "#d8bc75",
          400: "#c9a552",
          500: "#b08d3e",
          600: "#96752f",
        700: "#7a5f25",
        },
      },
      fontFamily: {
        display: [
          "Iowan Old Style",
          "Palatino Linotype",
          "Palatino",
          "Georgia",
          "serif",
        ],
      },
      boxShadow: {
        card: "0 1px 2px rgb(28 25 23 / 0.04), 0 4px 16px rgb(28 25 23 / 0.06)",
      },
    },
  },
  plugins: [],
};

export default config;
