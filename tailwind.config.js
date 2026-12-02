/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
        display: ['Geist', 'Inter', 'sans-serif'],
      },
      colors: {
        neutral: {
          850: '#1c1c1f',
          900: '#141417',
          950: '#0b0b0e',
        }
      }
    },
  },
  plugins: [],
}
