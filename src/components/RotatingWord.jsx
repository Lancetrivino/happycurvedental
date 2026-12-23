import { useEffect, useState } from 'react'

// Words shown in the hero headline. Edit freely.
export const HERO_WORDS = ['confident', 'perfect', 'natural', 'brightest']

const OUT_MS = 450 // how long the old word takes to lift away

/**
 * One word at a time: the current word lifts up, blurs and fades out,
 * then the next word rises from below and comes into focus.
 */
export default function RotatingWord({ words = HERO_WORDS, interval = 3200, className = '' }) {
  const [index, setIndex] = useState(0)
  const [phase, setPhase] = useState('in') // 'in' = entering/showing, 'out' = leaving

  useEffect(() => {
    let nextTimer
    let swapTimer

    const tick = () => {
      if (!document.hidden) {
        setPhase('out')
        swapTimer = setTimeout(() => {
          setIndex((i) => (i + 1) % words.length)
          setPhase('in')
        }, OUT_MS)
      }
      nextTimer = setTimeout(tick, interval)
    }

    nextTimer = setTimeout(tick, interval)
    return () => {
      clearTimeout(nextTimer)
      clearTimeout(swapTimer)
    }
  }, [words.length, interval])

  // Reserve the width of the longest word so the line never jumps.
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a), '')

  return (
    <span className={`relative inline-grid align-baseline ${className}`}>
      <span className="sr-only">{words[0]}</span>
      <span aria-hidden="true" className="invisible col-start-1 row-start-1">
        {longest}
      </span>
      <span
        aria-hidden="true"
        key={`${index}-${phase}`}
        className={`col-start-1 row-start-1 ${phase === 'in' ? 'word-in' : 'word-out'}`}
      >
        {words[index]}
      </span>
    </span>
  )
}
