/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        dhaba: {
          bg: 'hsl(var(--dhaba-bg) / <alpha-value>)',
          surface: 'hsl(var(--dhaba-surface) / <alpha-value>)',
          'surface-hover': 'hsl(var(--dhaba-surface-hover) / <alpha-value>)',
          card: 'hsl(var(--dhaba-card) / <alpha-value>)',
          border: 'hsl(var(--dhaba-border) / <alpha-value>)',
          text: 'hsl(var(--dhaba-text) / <alpha-value>)',
          muted: 'hsl(var(--dhaba-muted) / <alpha-value>)',
          accent: 'hsl(var(--dhaba-accent) / <alpha-value>)',
          'accent-hover': 'hsl(var(--dhaba-accent-hover) / <alpha-value>)',
          'accent-glow': 'hsl(var(--dhaba-accent-glow) / <alpha-value>)',
          orange: 'hsl(var(--dhaba-orange) / <alpha-value>)',
          success: 'hsl(var(--dhaba-success) / <alpha-value>)',
          danger: 'hsl(var(--dhaba-danger) / <alpha-value>)',
          'danger-text': 'hsl(var(--dhaba-danger-text) / <alpha-value>)',
          warning: 'hsl(var(--dhaba-warning) / <alpha-value>)',
          info: 'hsl(var(--dhaba-info) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['Montserrat', 'serif'],
        body: ['DM Sans', 'sans-serif'],
      },
      boxShadow: {
        'glow': '0 0 20px -5px hsl(var(--dhaba-accent) / 0.4)',
        'glow-lg': '0 0 40px -10px hsl(var(--dhaba-accent) / 0.3)',
        'card': '0 4px 24px -4px hsl(0 0% 0% / 0.5)',
        'elevated': '0 8px 32px -8px hsl(0 0% 0% / 0.6)',
      },
      backgroundImage: {
        'gradient-warm': 'linear-gradient(135deg, hsl(var(--dhaba-accent)), hsl(var(--dhaba-orange)))',
        'gradient-dark': 'linear-gradient(180deg, hsl(var(--dhaba-bg)), hsl(var(--dhaba-surface)))',
        'gradient-card': 'linear-gradient(145deg, hsl(var(--dhaba-surface)), hsl(var(--dhaba-card)))',
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      transitionProperty: {
        'card': 'transform, box-shadow, border-color, background-color, opacity, color',
      },
    },
  },
  plugins: [
    import('tailwind-scrollbar-hide'),
  ],
}
