import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

// Fades page content up softly as it scrolls into view, on every page, without
// editing each section. It reveals each block inside a section's .container-x, and
// the cards of a grid one by one. Items that appear together are staggered.
// Opt a section out with data-no-reveal (the hero has its own entrance).
// Mark a tall column with data-reveal-children to reveal its children one by one instead.
const TARGETS = [
  'main section:not([data-no-reveal]) .container-x > :not(.grid):not([data-reveal-children])',
  'main section:not([data-no-reveal]) .container-x > .grid > :not([data-reveal-children])',
  'main section:not([data-no-reveal]) [data-reveal-children] > *',
].join(', ')

const STAGGER_MS = 110
const MAX_STAGGER = 5

export default function ScrollReveal() {
  const { pathname } = useLocation()

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const main = document.querySelector('main')
    if (!main || !('IntersectionObserver' in window)) return

    const timers = new Set()

    const io = new IntersectionObserver(
      (entries) => {
        entries
          .filter((e) => e.isIntersecting)
          .forEach((e, i) => {
            const el = e.target
            io.unobserve(el)
            const delay = Math.min(i, MAX_STAGGER) * STAGGER_MS
            el.style.setProperty('--reveal-delay', `${delay}ms`)
            el.classList.add('is-visible')
            // Once it has settled, hand the element back to its normal styles (hover effects etc.).
            const t = setTimeout(() => {
              el.classList.remove('reveal', 'is-visible')
              el.style.removeProperty('--reveal-delay')
              timers.delete(t)
            }, 1200 + delay)
            timers.add(t)
          })
      },
      // threshold 0: very tall blocks (taller than the screen) must still trigger
      { rootMargin: '0px 0px -8% 0px', threshold: 0 }
    )

    const seen = new WeakSet()
    const scan = () => {
      main.querySelectorAll(TARGETS).forEach((el) => {
        if (seen.has(el)) return
        seen.add(el)
        el.classList.add('reveal')
        io.observe(el)
      })
    }

    scan()
    // Content that renders later (e.g. the booking confirmation) gets revealed too.
    const mo = new MutationObserver(scan)
    mo.observe(main, { childList: true, subtree: true })

    return () => {
      io.disconnect()
      mo.disconnect()
      timers.forEach(clearTimeout)
      main.querySelectorAll('.reveal').forEach((el) => el.classList.remove('reveal', 'is-visible'))
    }
  }, [pathname])

  return null
}
