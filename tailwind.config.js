/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        bolo: {
          yellow: '#FFD400',
          ink: '#0A0A0A',
          red: '#E4002B',
          paper: '#FFFFFF',
          muted: '#A3A3A3',
          green: '#00A651',
        },
        navy: {
          950: '#060a12',
          900: '#0b1120',
          850: '#0f172a',
          800: '#15203b',
          700: '#1e293b',
          600: '#334155',
        },
        saffron: {
          400: '#fbbf24',
          500: '#f59e0b',
          600: '#d97706',
        },
        emerald: {
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
        }
      },
      fontFamily: {
        sans: ['Archivo', 'Noto Sans Telugu', 'Noto Sans Devanagari', 'Noto Sans Tamil', 'Noto Sans Kannada', 'Noto Sans Bengali', 'sans-serif'],
        anton: ['Anton', 'Impact', 'sans-serif'],
        archivo: ['Archivo Black', 'Archivo', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'brutal-sm': '5px 5px 0 #000',
        'brutal-lg': '10px 10px 0 #000',
        'brutal-chip': '3px 3px 0 #E4002B',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'ping-slow': 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite',
        'wave': 'wave 1.2s ease-in-out infinite',
      },
      keyframes: {
        wave: {
          '0%, 100%': { transform: 'scaleY(0.4)' },
          '50%': { transform: 'scaleY(1.0)' },
        }
      }
    },
  },
  plugins: [],
}
