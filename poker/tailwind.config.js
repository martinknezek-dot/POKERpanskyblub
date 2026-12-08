/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        casino: {
          felt: '#0d4a2e',
          dark: '#0a1628',
          darker: '#060e1a',
          gold: '#d4af37',
          'gold-light': '#f0d060',
          red: '#8b0000',
          card: '#1a2332',
        },
      },
      fontFamily: {
        display: ['Georgia', 'Cambria', 'Times New Roman', 'serif'],
      },
      keyframes: {
        'alert-pulse': {
          '0%, 100%': {
            borderColor: '#ef4444',
            boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.35)',
          },
          '50%': {
            borderColor: '#f0d060',
            boxShadow: '0 0 24px 4px rgba(240, 208, 96, 0.45)',
          },
        },
      },
      animation: {
        'alert-pulse': 'alert-pulse 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
