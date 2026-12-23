import { useRef, useState } from 'react'
import SectionHeading from '../components/SectionHeading'
import { ChevronLeft, ChevronRight, Close } from '../components/Icons'
import { clinic } from '../data/clinic'
import { results } from '../data/results'

export default function Results() {
  const [index, setIndex] = useState(0)
  const dialogRef = useRef(null)
  const cardRefs = useRef([])
  const openerRef = useRef(null)

  const open = (i) => {
    setIndex(i)
    openerRef.current = cardRefs.current[i]
    dialogRef.current?.showModal()
  }
  const close = () => dialogRef.current?.close()
  const step = (d) => setIndex((i) => (i + d + results.length) % results.length)

  // Runs for every way of closing (button, Escape, backdrop click).
  const onClose = () => openerRef.current?.focus()

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); step(1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
  }

  const current = results[index]
  const navBtn =
    'flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/25 transition duration-300 ease-lux hover:bg-white dark:hover:bg-[#111F42] hover:text-navy dark:hover:text-[#F4EFE6] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky'

  if (results.length === 0) return null

  return (
    <section id="results" className="bg-ice dark:bg-[#14295A] py-20 md:py-28">
      <div className="container-x">
        <SectionHeading eyebrow="Real results" title="Smiles we’ve made." italic="made." align="center">
          Before-and-after photos shared with our patients’ permission.
        </SectionHeading>

        {/* Phones: swipe row (bleeds to the screen edge). sm: 2 columns. lg: 3 columns, last row centred. */}
        <ul className="-mx-5 mt-12 flex snap-x snap-mandatory scroll-pl-5 gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:flex-wrap sm:justify-center sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0">
          {results.map((r, i) => (
            <li key={r.image} className="w-[80%] shrink-0 snap-start sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)]">
              <button
                ref={(el) => (cardRefs.current[i] = el)}
                type="button"
                onClick={() => open(i)}
                aria-label={`View larger: ${r.alt}`}
                className="group block w-full overflow-hidden rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-ice"
              >
                <img
                  src={r.image}
                  alt={r.alt}
                  width="900"
                  height="1200"
                  loading="lazy"
                  className="aspect-[3/4] w-full rounded-2xl bg-white dark:bg-[#111F42] object-cover transition duration-[1200ms] ease-lux group-hover:scale-[1.03]"
                />
              </button>
              <span className="mt-4 inline-block rounded-full bg-white dark:bg-[#111F42] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-brand dark:text-sparkle">
                {r.service}
              </span>
              <p className="mt-2 text-[14px] text-muted dark:text-[#B4BCD0]">{r.detail}</p>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-center">
          <a href={clinic.social.instagram} target="_blank" rel="noreferrer" className="font-semibold text-brand dark:text-sparkle hover:underline">
            See more on Instagram →
          </a>
        </p>
      </div>

      {/* Lightbox. Outside .container-x so the scroll reveal leaves it alone.
          The dialog fills the screen, so a click on it (not on the poster or buttons) is a backdrop click. */}
      <dialog
        ref={dialogRef}
        onClose={onClose}
        onKeyDown={onKeyDown}
        onClick={(e) => (e.target === e.currentTarget || e.target.dataset.backdrop !== undefined) && close()}
        aria-label="Before and after photo"
        className="m-0 h-full max-h-none w-full max-w-none bg-navy/80 p-0 text-white backdrop:bg-transparent"
      >
        <div data-backdrop className="flex h-full items-center justify-center gap-3 px-3 py-6 md:gap-6 md:px-8">
          <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={`${navBtn} hidden sm:flex`}>
            <ChevronLeft className="h-5 w-5" />
          </button>

          <figure className="flex min-w-0 flex-col items-center">
            <img
              key={current.image}
              src={current.image}
              alt={current.alt}
              className="max-h-[80vh] w-auto max-w-full animate-rise rounded-2xl object-contain shadow-[0_30px_80px_rgba(0,0,0,0.35)] dark:shadow-black/30 sm:max-h-[90vh]"
            />
            <figcaption className="mt-3 text-center text-[14px] text-sky">
              {current.service} · {index + 1} of {results.length}
            </figcaption>
            {/* Phones: arrows under the poster so it can use the full width */}
            <div className="mt-3 flex gap-3 sm:hidden">
              <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={navBtn}>
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button type="button" onClick={() => step(1)} aria-label="Next photo" className={navBtn}>
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          </figure>

          <button type="button" onClick={() => step(1)} aria-label="Next photo" className={`${navBtn} hidden sm:flex`}>
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <button type="button" onClick={close} aria-label="Close" className={`${navBtn} absolute right-4 top-4 md:right-6 md:top-6`}>
          <Close className="h-5 w-5" />
        </button>
      </dialog>
    </section>
  )
}
