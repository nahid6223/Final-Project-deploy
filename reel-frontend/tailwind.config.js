/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Single accent — red. Precise use only: CTAs, highlights, active states, glows.
        reel: {
          red: '#ef233c',
          'red-soft': '#ff4d63',
          'red-deep': '#b3122e',
        },
        // near-black scale for layering surfaces above pure-black base
        noir: {
          0: '#000000',
          50: '#050505',
          100: '#0a0a0b',
          200: '#111113',
          300: '#18181b',
          400: '#232327',
          500: '#2e2e34',
        },
        // dark-red ambient wash
        ember: {
          900: '#1a0505',
          800: '#2a0808',
        },
      },
      fontFamily: {
        display: ['Manrope', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      letterSpacing: {
        tightest: '-0.045em',
      },
      boxShadow: {
        glow: '0 0 24px rgba(239, 35, 60, 0.5)',
        'glow-lg': '0 0 60px rgba(239, 35, 60, 0.45)',
        'glow-sm': '0 0 12px rgba(239, 35, 60, 0.45)',
        'inset-hair': 'inset 0 0 0 1px rgba(255,255,255,0.06)',
      },
      backgroundImage: {
        'ember-wash': 'linear-gradient(to bottom, #1a0505 0%, #000000 60%)',
        'red-sheen': 'linear-gradient(135deg, #ef233c 0%, #b3122e 100%)',
      },
      keyframes: {
        'spin-slow': { to: { transform: 'rotate(360deg)' } },
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(18px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '100%': { transform: 'translateX(100%)' },
        },
        'pulse-glow': {
          '0%, 100%': { boxShadow: '0 0 18px rgba(239,35,60,0.35)' },
          '50%': { boxShadow: '0 0 34px rgba(239,35,60,0.65)' },
        },
        twinkle: {
          '0%, 100%': { opacity: '0.15' },
          '50%': { opacity: '0.7' },
        },
        // Very slow, barely-perceptible zoom/pan so the cinema background photo isn't frozen.
        kenburns: {
          '0%, 100%': { transform: 'scale(1.04) translate(0, 0)' },
          '50%': { transform: 'scale(1.08) translate(-1.2%, -0.8%)' },
        },
        // Soft light flicker from the "playing" screen (glow overlay).
        'screen-flicker': {
          '0%, 100%': { opacity: '0.45', transform: 'scale(1)' },
          '50%': { opacity: '0.8', transform: 'scale(1.05)' },
        },
      },
      animation: {
        'spin-slow': 'spin-slow 4s linear infinite',
        'fade-up': 'fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) both',
        shimmer: 'shimmer 1.6s infinite',
        'pulse-glow': 'pulse-glow 2.6s ease-in-out infinite',
        kenburns: 'kenburns 38s ease-in-out infinite',
        'screen-flicker': 'screen-flicker 5s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
