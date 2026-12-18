/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          navy: 'var(--color-navy)',
          blue: 'var(--color-blue)',
          teal: 'var(--color-teal)',
        },
        surface: {
          bg: 'var(--color-bg)',
          card: 'var(--color-card)',
          muted: 'var(--color-muted-bg)',
        },
        ink: {
          main: 'var(--color-text)',
          secondary: 'var(--color-text-secondary)',
        },
        status: {
          success: 'var(--color-success)',
          warning: 'var(--color-warning)',
          error: 'var(--color-error)',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'Noto Sans Telugu',
          'Noto Sans Devanagari',
          'system-ui',
          '-apple-system',
          'Segoe UI',
          'Roboto',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
