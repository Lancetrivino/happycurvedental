import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Sparkle } from '../components/Icons'
import RotatingWord from '../components/RotatingWord'
import Photo from '../components/Photo'
import { clinic } from '../data/clinic'

// The entrance plays once per page load, not every time you navigate back to Home.
let heroIntroPlayed = false
function useIntroOnce() {
  const [intro] = useState(() => !heroIntroPlayed)
  useEffect(() => {
    heroIntroPlayed = true
  }, [])
  return intro
}

// Entrance (once per page load): headline, subtext, buttons fade up in turn, the photo
// settles in, then the badge floats gently. Off under reduced motion (global rule in index.css).
export default function Hero() {
  const intro = useIntroOnce()
  const enter = (delay) => (intro ? { className: 'animate-enter', style: { animationDelay: `${delay}ms` } } : { className: '', style: undefined })
  const e = [0, 150, 300, 450, 600].map(enter)

  return (
    <section className="overflow-x-clip bg-cream dark:bg-[#0A1430]" data-no-reveal>
      <div className="container-x grid items-center gap-12 pb-20 pt-10 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-16 lg:pb-24 lg:pt-14">
        <div>
          <p className={`eyebrow flex items-center gap-2 ${e[0].className}`} style={e[0].style}>
            <Sparkle className="h-3 w-3 text-sparkle" /> Mendez, Cavite · Open 7 days
          </p>
          {/* Same 48px / 72px heading, but it shrinks a little on narrow phones and in the 1024–1200px range
              (where the photo leaves a narrow text column) so "smile starts here" always stays on one line. */}
          <h1
            className={`mt-6 text-[clamp(2.25rem,11.5vw,3rem)] leading-[1.02] tracking-tight md:text-[72px] lg:text-[clamp(2.75rem,calc(14vw-98px),4.5rem)] ${e[0].className}`}
            style={e[0].style}
          >
            Your <RotatingWord className="font-serif italic font-light text-brand dark:text-sparkle" />
            <br />
            smile starts here.
          </h1>
          <p className={`mt-6 max-w-xl text-[18px] leading-relaxed text-muted dark:text-[#B4BCD0] ${e[2].className}`} style={e[2].style}>{clinic.description}</p>
          <div className={`mt-8 flex flex-wrap gap-3 ${e[3].className}`} style={e[3].style}>
            <Link to="/book" className="btn-primary">
              Book an appointment
            </Link>
            <Link to="/about#dentists" className="btn-secondary">
              Meet your dentist
            </Link>
          </div>
          <dl style={e[4].style} className={`mt-10 grid max-w-md ${e[4].className} grid-cols-2 divide-x divide-line dark:divide-[#26386A] border-t border-line dark:border-[#26386A] pt-7`}>
            {[
              ['Braces', 'straighter smiles, easy monthly plans'],
              ['Root canals', 'save your natural tooth, gently done'],
            ].map(([n, l]) => (
              <div key={l} className="pr-6 [&+&]:pl-6 md:[&+&]:pl-8">
                <dt className="sr-only">{l}</dt>
                <dd className="font-serif text-[26px] leading-tight text-navy dark:text-[#F4EFE6] md:text-[30px]">{n}</dd>
                <dd className="mt-1.5 text-[13px] leading-snug text-muted dark:text-[#B4BCD0]">{l}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative">
          <div className="pointer-events-none absolute -right-6 -top-8 hidden h-52 w-52 animate-float-slow rounded-full bg-sky/40 will-change-transform motion-reduce:animate-none lg:block" aria-hidden="true" />
          {/* TODO(client): clinic photo. Save the reception photo as public/images/reception.webp */}
          <Photo
            src="/images/reception.webp"
            alt="The reception area of The Happy Curve Dental Clinic"
            label="Clinic photo: reception with the Happy Curve logo"
            width="600"
            height="660"
            fetchpriority="high"
            className="relative aspect-[600/660] w-full animate-settle rounded-[32px] [animation-delay:150ms]"
          />
          <div className="hero-badge absolute -left-4 bottom-8 flex items-center gap-3.5 rounded-2xl bg-white dark:bg-[#111F42] px-5 py-4 shadow-[0_16px_40px_rgba(16,43,102,0.14)] dark:shadow-black/30 md:-left-12">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-ice dark:bg-[#14295A] text-brand dark:text-sparkle">
              <Check />
            </span>
            <span>
              <span className="block text-[15px] font-bold text-navy dark:text-[#F4EFE6]">Book online, any time</span>
              <span className="block text-[13px] text-muted dark:text-[#B4BCD0]">Pick a service, date and time</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
