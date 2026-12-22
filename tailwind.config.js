const slpTheme = require('./src/app/shared/styles/tailwind.theme');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  theme: {
    extend: slpTheme,
  },
  plugins: [],
};
