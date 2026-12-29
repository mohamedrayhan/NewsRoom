/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        broadcast: {
          bg: '#080B12',
          secondary: '#101722',
          panel: '#151E2B',
          text: '#F5F7FA',
          muted: '#9AA7B8',
          red: '#E32936',
          blue: '#168BFF',
          green: '#18C987',
          divider: '#263244',
        },
      },
      fontFamily: {
        sans: ['Inter', '"Noto Sans Tamil"', 'system-ui', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', '"Noto Sans Tamil"', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
