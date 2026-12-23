/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Happy Curve palette, taken from the clinic's logo (navy badge, gold smile) and its blue-and-cream interior.
        navy: '#102B66', // logo navy: buttons, dark sections, headings
        brand: '#1F4AA8', // royal blue: links, accents, italic words
        sky: '#EBCB8B', // light gold: highlights on navy
        ice: '#F2EDE3', // warm cream: section backgrounds
        cream: '#FAF8F3', // off-white page background
        line: '#E5DED0', // borders and dividers
        ink: '#121C33', // body text
        muted: '#5B6479', // secondary text
        sparkle: '#D4A04E', // gold smile: small accents
      },
      fontFamily: {
        serif: ['Fraunces', 'Georgia', 'serif'], // italic accent words, like the clinic's posters
        display: ['Nunito', 'system-ui', 'sans-serif'], // headings: rounded, like the logo
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      maxWidth: {
        content: '1248px',
      },
      // Motion: slow, soft ease-out ("luxury" feel). Respects reduced motion in index.css.
      transitionTimingFunction: {
        lux: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
      keyframes: {
        rise: {
          from: { opacity: '0', transform: 'translateY(24px)' },
          to: { opacity: '1', transform: 'none' },
        },
        settle: {
          from: { opacity: '0', transform: 'scale(1.04)' },
          to: { opacity: '1', transform: 'none' },
        },
        // Decorative background circles drift slowly (transform only). Each circle uses a different one.
        // Hero entrance (runs once per page load): small fade-up, staggered with delays in Hero.jsx.
        // Theme toggle icon: rotates 90° and scales in.
        iconIn: {
          from: { opacity: '0', transform: 'rotate(-90deg) scale(0.5)' },
          to: { opacity: '1', transform: 'none' },
        },
        enter: {
          from: { opacity: '0', transform: 'translateY(12px)' },
          to: { opacity: '1', transform: 'none' },
        },
        float1: {
          '0%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(30px, -40px) scale(1.08)' },
          '66%': { transform: 'translate(-20px, 20px) scale(0.95)' },
          '100%': { transform: 'translate(0, 0) scale(1)' },
        },
        float2: {
          '0%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(-40px, 30px) scale(1.1)' },
          '100%': { transform: 'translate(0, 0) scale(1)' },
        },
        float3: {
          '0%': { transform: 'translate(0, 0) rotate(0deg)' },
          '50%': { transform: 'translate(25px, 25px) rotate(8deg)' },
          '100%': { transform: 'translate(0, 0) rotate(0deg)' },
        },
        drop: {
          from: { opacity: '0', transform: 'translateY(-6px)' },
          to: { opacity: '1', transform: 'none' },
        },
        // Service page intro
        unmask: {
          from: { transform: 'translateY(110%)' },
          to: { transform: 'none' },
        },
        line: {
          from: { transform: 'scaleX(0)' },
          to: { transform: 'scaleX(1)' },
        },
        unveil: {
          from: { clipPath: 'inset(100% 0 0 0 round 32px)', transform: 'scale(1.08)' },
          to: { clipPath: 'inset(0 0 0 0 round 32px)', transform: 'none' },
        },
        slide: {
          from: { opacity: '0', transform: 'translateY(-12px)' },
          to: { opacity: '1', transform: 'none' },
        },
      },
      animation: {
        rise: 'rise 1s cubic-bezier(0.22, 1, 0.36, 1) both',
        settle: 'settle 1.4s cubic-bezier(0.22, 1, 0.36, 1) both',
        enter: 'enter 600ms ease-out both',
        'icon-in': 'iconIn 300ms cubic-bezier(0.22, 1, 0.36, 1) both',
        'float-slow': 'float1 18s ease-in-out infinite',
        'float-slower': 'float2 24s ease-in-out infinite',
        'float-drift': 'float3 30s ease-in-out infinite',
        drop: 'drop 0.28s cubic-bezier(0.22, 1, 0.36, 1) both',
        unmask: 'unmask 1.1s cubic-bezier(0.22, 1, 0.36, 1) both',
        line: 'line 0.9s cubic-bezier(0.22, 1, 0.36, 1) both',
        unveil: 'unveil 1.6s cubic-bezier(0.65, 0, 0.35, 1) both',
        slide: 'slide 0.4s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
}
