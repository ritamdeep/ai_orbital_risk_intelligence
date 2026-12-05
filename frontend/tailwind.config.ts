import type { Config } from 'tailwindcss';

export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: 'var(--bg)',
        parchment: {
          DEFAULT: 'var(--text)',
          secondary: 'var(--text-2)',
          tertiary: 'var(--text-3)',
        },
        gold: {
          DEFAULT: 'var(--gold)',
          soft: 'var(--gold-soft)',
        },
        risk: {
          urgent: 'var(--risk-urgent)',
          elevated: 'var(--risk-elevated)',
          routine: 'var(--risk-routine)',
        },
      },
      fontFamily: {
        heading: ['"Michroma"', 'sans-serif'],
        display: ['"Michroma"', 'sans-serif'],
        body: ['"Exo 2"', 'sans-serif'],
        sans: ['"Exo 2"', 'sans-serif'],
        serif: ['"Exo 2"', 'sans-serif'],
        mono: ['"Exo 2"', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
