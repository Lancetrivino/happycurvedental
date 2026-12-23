import { useEffect, useRef, useState } from 'react'
import useTheme from '../lib/useTheme'

// Same stroke style as components/Icons.jsx (Heroicons outline).
const outline = {
  fill: 'none',
  viewBox: '0 0 24 24',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
}

const Sun = () => (
  <svg className="h-3 w-3" {...outline}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.75v1.5M12 19.75v1.5M4.75 12h-1.5M20.75 12h-1.5M6.87 6.87 5.81 5.81M18.19 18.19l-1.06-1.06M6.87 17.13l-1.06 1.06M18.19 5.81l-1.06 1.06" />
  </svg>
)

const Moon = () => (
  <svg className="h-3 w-3" {...outline}>
    <path d="M21.75 15.002A9.718 9.718 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9-5.998Z" />
  </svg>
)

export default function ThemeToggle({ className = '' }) {
  const { theme, toggleTheme } = useTheme()
  const dark = theme === 'dark'
  const buttonRef = useRef(null)

  // Spin the icon in only when the theme changes, not on first render.
  const [changed, setChanged] = useState(false)
  const firstTheme = useRef(theme)
  useEffect(() => {
    if (theme !== firstTheme.current) setChanged(true)
  }, [theme])

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={() => toggleTheme(buttonRef.current)}
      aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line text-navy transition-colors duration-300 ease-lux hover:bg-ice focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 dark:border-[#26386A] dark:text-[#F4EFE6] dark:ring-offset-[#0A1430] dark:hover:bg-[#111F42] ${className}`}
    >
      {/* Keyed by theme so the new icon remounts and plays the spin-in (transform + opacity, 300ms). */}
      <span key={theme} className={`flex ${changed ? 'animate-icon-in' : ''}`}>
        {dark ? <Sun /> : <Moon />}
      </span>
    </button>
  )
}
