/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        industrial: {
          bg: '#0a0d10',
          card: 'rgba(20, 26, 33, 0.7)',
          border: 'rgba(56, 189, 248, 0.15)',
          text: '#f8fafc',
          textMuted: '#94a3b8',
          accent: '#06b6d4',      // Neon Cyan
          safe: '#10b981',        // Green
          caution: '#f59e0b',     // Amber
          warning: '#ea580c',     // Orange
          danger: '#ef4444',      // Red
          critical: '#991b1b',    // Dark Red
        }
      },
      animation: {
        'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'pulse-glow-red': 'glow-red 2s infinite',
        'pulse-glow-orange': 'glow-orange 2s infinite',
      },
      keyframes: {
        'glow-red': {
          '0%, 100%': { boxShadow: '0 0 5px rgba(239, 68, 68, 0.2), inset 0 0 5px rgba(239, 68, 68, 0.1)' },
          '50%': { boxShadow: '0 0 20px rgba(239, 68, 68, 0.6), inset 0 0 10px rgba(239, 68, 68, 0.3)' },
        },
        'glow-orange': {
          '0%, 100%': { boxShadow: '0 0 5px rgba(234, 88, 12, 0.2), inset 0 0 5px rgba(234, 88, 12, 0.1)' },
          '50%': { boxShadow: '0 0 15px rgba(234, 88, 12, 0.5), inset 0 0 8px rgba(234, 88, 12, 0.25)' },
        }
      }
    },
  },
  plugins: [],
}
