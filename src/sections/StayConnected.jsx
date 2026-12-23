import { clinic } from '../data/clinic'
import { Facebook, Instagram } from '../components/Icons'
import { LogoMark } from '../components/Logo'

// "Stay Connected!" promo: why to follow the clinic's pages, plus a simple phone mockup.
// Sits right above the Book CTA on the home page.

const iconLink =
  'flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-sky transition-colors duration-300 ease-lux hover:bg-white/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky'

export default function StayConnected() {
  return (
    <section id="stay-connected" className="overflow-hidden bg-white dark:bg-[#111F42] py-20 md:py-28">
      <div className="container-x">
        <div className="grid items-center gap-14 md:grid-cols-2 md:gap-10">
          {/* Left: message and social pill */}
          <div className="max-w-xl">
            <p className="eyebrow">Follow us</p>
            <h2 className="mt-3 text-[38px] leading-[1.08] tracking-tight text-brand dark:text-sparkle md:text-[52px]">
              Stay <em>Connected!</em>
            </h2>
            <p className="mt-5 text-[17px] leading-relaxed text-muted dark:text-[#B4BCD0]">
              Never miss an update! Follow us on our social media pages for real-time clinic schedules, holiday closure
              advisories, special date announcements, exclusive promotions and the latest clinic news.
            </p>
            <ul className="mt-6 grid gap-2.5 text-[15px] text-ink dark:text-[#F4EFE6] sm:grid-cols-2">
              {['Clinic schedules', 'Holiday closures', 'Date announcements', 'Promos, and news'].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-sparkle" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>

            <div className="mt-8 inline-flex max-w-full items-center gap-1.5 rounded-full bg-navy dark:bg-brand py-1.5 pl-1.5 pr-5 shadow-lg dark:shadow-black/30 shadow-navy/10">
              <a href={clinic.social.instagram} target="_blank" rel="noreferrer" aria-label="Happy Curve on Instagram" className={iconLink}>
                <Instagram className="h-[18px] w-[18px]" />
              </a>
              <a href={clinic.social.facebook} target="_blank" rel="noreferrer" aria-label="Happy Curve on Facebook" className={iconLink}>
                <Facebook className="h-[18px] w-[18px]" />
              </a>
              <a
                href={clinic.social.instagram}
                target="_blank"
                rel="noreferrer"
                className="ml-1.5 min-w-0 truncate text-[14px] font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky sm:text-[15px]"
              >
                {clinic.socialHandle}
              </a>
            </div>
          </div>

          {/* Right: a drawn Instagram-style profile card, one soft circle and one fine ring behind it. */}
          <div className="relative mx-auto flex w-full max-w-[420px] justify-center py-8">
            <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 sm:h-[380px] sm:w-[380px]">
              <span className="block h-full w-full animate-float-slower rounded-full bg-ice will-change-transform motion-reduce:animate-none dark:bg-[#14295A]" />
            </span>
            <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 h-[340px] w-[340px] -translate-x-[42%] -translate-y-[54%] sm:h-[420px] sm:w-[420px]">
              <span className="block h-full w-full animate-float-drift rounded-full border border-sky will-change-transform motion-reduce:animate-none dark:border-[#26386A]" style={{ animationDelay: '-9s' }} />
            </span>

            {/* A simple drawn profile card (no screenshot), so it always matches the theme. */}
            <a
              href={clinic.social.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Visit The Happy Curve Dental Clinic on Instagram"
              className="relative block w-full max-w-[300px] overflow-hidden rounded-[2rem] border border-line bg-white p-5 shadow-xl transition-transform duration-300 ease-lux hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 dark:border-[#26386A] dark:bg-[#111F42] dark:shadow-black/30 md:max-w-[340px]"
            >
              <p className="text-center text-[15px] font-bold text-ink dark:text-[#F4EFE6]">{clinic.socialHandle.replace('@', '')}</p>
              <div className="mt-4 flex items-center gap-4">
                <LogoMark className="h-16 w-16 shrink-0" />
                <div>
                  <p className="text-[15px] font-bold text-ink dark:text-[#F4EFE6]">Happy Curve</p>
                  <p className="mt-0.5 text-[12px] leading-snug text-muted dark:text-[#B4BCD0]">General Dentistry | Endodontics</p>
                  <p className="text-[12px] leading-snug text-muted dark:text-[#B4BCD0]">Galicia III, Mendez, Cavite</p>
                </div>
              </div>
              <span className="mt-4 block rounded-lg bg-brand py-2 text-center text-[13px] font-semibold text-white">Follow</span>
              <ul className="mt-4 grid grid-cols-3 gap-1" aria-hidden="true">
                {[
                  ['bg-navy text-sky', 'Book now'],
                  ['bg-sparkle text-navy', 'Braces promo'],
                  ['bg-ice text-navy dark:bg-[#14295A] dark:text-[#F4EFE6]', 'Meet the dentist'],
                  ['bg-ice text-navy dark:bg-[#14295A] dark:text-[#F4EFE6]', 'Holiday hours'],
                  ['bg-brand text-white', 'We accept cards'],
                  ['bg-navy text-sky', 'Clinic tour'],
                ].map(([tone, text]) => (
                  <li key={text} className={`flex aspect-square items-center justify-center rounded-md p-1.5 text-center text-[10px] font-bold leading-tight ${tone}`}>
                    {text}
                  </li>
                ))}
              </ul>
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
