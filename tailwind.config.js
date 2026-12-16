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
          navy: "#173C2B",
          nav: "#244734",
          orange: "#377450",
          yellow: "#D1E2C7",
          blue: "#286645",
          "blue-hover": "#204D36",
          page: "#F5F6F0",
          border: "#DFE5D9",
          "border-light": "#EDF1E8",
          price: "#255B3D",
          primary: "#172B22",
          secondary: "#5E6B61",
          muted: "#6F7E72",
          success: "#246342",
          error: "#953B2E",
        },
      },
      borderRadius: {
        amz: "9px",
        sm: "4px",
        md: "8px",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "Arial", "sans-serif"],
      },
    },
  },
  plugins: [],
};
