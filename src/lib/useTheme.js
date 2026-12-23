import { useCallback, useEffect, useState } from 'react'

// Light/dark theme. The inline script in index.html sets the "dark" class before first paint
// (no flash); this hook keeps React in step with it.
// A saved choice (localStorage 'theme') wins; until the user picks one, we follow the system setting.

const KEY = 'theme'
const media = () => window.matchMedia('(prefers-color-scheme: dark)')

function readSaved() {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

const current = () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light')

// The <html> class is the single source of truth; every toggle on the page (desktop + mobile)
// listens for the 'themechange' event so they all show the right icon.
function applyThemeClass(next) {
  document.documentElement.classList.toggle('dark', next === 'dark')
  window.dispatchEvent(new Event('themechange'))
}

// Instant switch, used when following the system setting.
function apply(theme) {
  applyThemeClass(theme)
}

// Animated switch for the toggle button: a circle reveal from the button (View Transitions API), or a
// 400ms colour fade where that isn't supported or the user prefers reduced motion.
// First page load never animates: the inline script in index.html sets the class directly.
export function switchTheme(next, buttonEl) {
  const root = document.documentElement
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Fallback: fade all colors for 400ms
  if (!document.startViewTransition || reduce) {
    root.classList.add('theme-transition')
    applyThemeClass(next)
    window.setTimeout(() => root.classList.remove('theme-transition'), 450)
    return
  }

  // Circular reveal from the toggle button
  const rect = buttonEl?.getBoundingClientRect()
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2
  const y = rect ? rect.top + rect.height / 2 : 0
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))

  const transition = document.startViewTransition(() => applyThemeClass(next))
  transition.ready.then(() => {
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
    )
  })
}

export default function useTheme() {
  const [theme, setTheme] = useState(current)

  useEffect(() => {
    const sync = () => setTheme(current())
    // Follow the system setting only while the user hasn't chosen.
    const mq = media()
    const onSystem = (e) => {
      if (!readSaved()) apply(e.matches ? 'dark' : 'light')
    }
    window.addEventListener('themechange', sync)
    mq.addEventListener('change', onSystem)
    sync()
    return () => {
      window.removeEventListener('themechange', sync)
      mq.removeEventListener('change', onSystem)
    }
  }, [])

  // Pass the clicked button so the reveal starts from it.
  const toggleTheme = useCallback((buttonEl) => {
    const next = current() === 'dark' ? 'light' : 'dark'
    switchTheme(next, buttonEl)
    setTheme(next)
    try {
      localStorage.setItem(KEY, next)
    } catch {
      // Private mode or storage blocked: the switch still works for this visit.
    }
  }, [])

  return { theme, toggleTheme }
}
