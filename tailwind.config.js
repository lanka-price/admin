/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        amazon: {
          navy: "#131921",
          nav: "#232F3E",
          orange: "#FF9900",
          yellow: "#F0C14B",
          blue: "#007185",
          "blue-hover": "#C7511F",
          page: "#EAEDED",
          border: "#D5D9D9",
          "border-light": "#F0F2F2",
          price: "#B12704",
          primary: "#0F1111",
          secondary: "#565959",
          muted: "#878787",
          success: "#007600",
          error: "#CC0C39",
        },
      },
      borderRadius: {
        amz: "3px",
        sm: "4px",
        md: "8px",
      },
      fontFamily: {
        sans: ["Amazon Ember", "Inter", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};
