/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
    "./screens/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#2bee7c",
        "background-light": "#f6f8f7",
        "background-dark": "#102218",
      },
      fontFamily: {
        display: ["SpaceGrotesk", "sans-serif"],
      },
    },
  },
  plugins: [],
};
