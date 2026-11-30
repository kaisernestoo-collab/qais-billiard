import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: { 950: "#08080a", 900: "#0e0e11", 800: "#16161a", 700: "#202026", 600: "#2c2c34", 500: "#3d3d47" },
        ash: { 400: "#9a9aa6", 300: "#b9b9c3", 200: "#d8d8de" },
        gold: { 300: "#f3d98b", 400: "#e6c25c", 500: "#d4a937", 600: "#a98322" },
      },
      fontFamily: {
        display: ['ui-serif', '"Iowan Old Style"', '"Palatino Linotype"', 'Georgia', 'serif'],
        sans: ['ui-sans-serif', 'system-ui', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;
