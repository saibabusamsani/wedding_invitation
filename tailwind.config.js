/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        maroon: { DEFAULT: '#6d0f1c', dark: '#3a0a12' },
        gold: { DEFAULT: '#c9962b', light: '#f1cf6e' },
        cream: { DEFAULT: '#fff4d6', deep: '#f6e0a2' },
      },
      fontFamily: {
        cinzel: ['Cinzel', 'serif'],
        garamond: ['"Cormorant Garamond"', 'serif'],
        script: ['"Great Vibes"', 'cursive'],
      },
      keyframes: {
        shine: { to: { backgroundPosition: '-250% 0' } },
        glint: { '0%,60%': { backgroundPosition: '120% 0' }, '100%': { backgroundPosition: '-60% 0' } },
        spinSlow: { to: { transform: 'rotate(360deg)' } },
        floaty: { '50%': { transform: 'translateY(-6px)' } },
      },
      animation: {
        shine: 'shine 5s linear infinite',
        glint: 'glint 6s ease-in-out infinite',
        'spin-slow': 'spinSlow 24s linear infinite',
        floaty: 'floaty 5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
