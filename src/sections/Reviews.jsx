import { useEffect, useRef, useState } from 'react'
import SectionHeading from '../components/SectionHeading'
import { reviews, showSamplesOnLive } from '../data/reviews'

// Sample reviews are placeholders: always tagged "Sample"; hidden on the live site unless showSamplesOnLive.
const visibleReviews = import.meta.env.PROD && !showSamplesOnLive ? reviews.filter((r) => !r.sample) : reviews

// Stars fill in one by one, left to right, the first time the card scrolls into view.
// Then a soft light passes over them once, and again whenever the card is hovered.
const reduceMotion =
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Stars({ rating }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(reduceMotion)
  const [glint, setGlint] = useState(false)

  // One shine right after the last star lands.
  useEffect(() => {
    if (!shown || reduceMotion) return
    const start = setTimeout(() => setGlint(true), 1500)
    const end = setTimeout(() => setGlint(false), 2900)
    return () => {
      clearTimeout(start)
      clearTimeout(end)
    }
  }, [shown])

  useEffect(() => {
    if (shown || !ref.current) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true)
          io.disconnect()
        }
      },
      { threshold: 0.6 },
    )
    io.observe(ref.current)
    return () => io.disconnect()
  }, [shown])

  return (
    <div ref={ref} className="relative flex shrink-0 gap-0.5 overflow-hidden" role="img" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <svg
          key={i}
          viewBox="0 0 20 20"
          className={`h-4 w-4 transition-all duration-700 ease-lux ${i < rating ? 'fill-[#C9A24A]' : 'fill-line dark:fill-[#26386A]'} ${
            shown ? 'scale-100 opacity-100' : 'scale-50 opacity-0'
          }`}
          style={{ transitionDelay: shown && !reduceMotion ? `${300 + i * 120}ms` : '0ms' }}
          aria-hidden="true"
        >
          <path d="M10 1.5l2.6 5.3 5.9.9-4.25 4.1 1 5.8L10 14.8l-5.25 2.8 1-5.8L1.5 7.7l5.9-.9L10 1.5z" />
        </svg>
      ))}
      {/* The shine: a faint white band that sweeps left to right; snaps back without animating. */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 dark:via-[#111F42]/70 to-transparent motion-reduce:hidden ${
          glint
            ? 'translate-x-[250%] transition-transform duration-[1400ms] ease-lux'
            : '-translate-x-full transition-none group-hover:translate-x-[250%] group-hover:transition-transform group-hover:duration-[1400ms] group-hover:ease-lux'
        }`}
      />
    </div>
  )
}

function ReviewCard({ name, service, source, rating, quote, sample }) {
  return (
    <figure className="group relative flex h-full flex-col rounded-[32px] border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] p-8 transition-all duration-700 ease-lux hover:-translate-y-1 hover:border-brand/40 hover:shadow-[0_24px_48px_-28px_rgba(16,43,102,0.25)] dark:shadow-black/30 md:p-10">
      {sample && (
        <span className="absolute right-6 top-6 rounded-full bg-ice dark:bg-[#14295A] px-2.5 py-1 text-[11px] font-medium text-muted dark:text-[#B4BCD0]">
          Sample
        </span>
      )}
      <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-brand dark:text-sparkle">{service}</p>
      <blockquote className="mb-8 mt-5 font-serif text-[19px] leading-relaxed text-ink dark:text-[#F4EFE6] md:text-[20px]">
        &ldquo;{quote}&rdquo;
      </blockquote>
      <figcaption className="mt-auto flex items-center gap-4 border-t border-line dark:border-[#26386A] pt-6">
        <span
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-navy font-serif text-[20px] font-semibold text-white ring-2 ring-sparkle ring-offset-2 ring-offset-white dark:ring-offset-[#111F42]"
          aria-hidden="true"
        >
          {name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-navy dark:text-[#F4EFE6]">{name}</p>
          <p className="text-[13px] text-muted dark:text-[#B4BCD0]">{source} review</p>
        </div>
        <Stars rating={rating} />
      </figcaption>
    </figure>
  )
}

export default function Reviews() {
  if (visibleReviews.length === 0) return null
  return (
    <section id="reviews" className="bg-cream dark:bg-[#0A1430] py-20 md:py-28">
      <div className="container-x">
        <SectionHeading eyebrow="Reviews" title="What our patients say." italic="patients say." />
        <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleReviews.map((r, i) => (
            <ReviewCard key={`${r.name}-${i}`} {...r} />
          ))}
        </div>
      </div>
    </section>
  )
}
