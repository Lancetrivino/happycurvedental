import { Link, useParams } from 'react-router-dom'
import ImagePlaceholder from '../components/ImagePlaceholder'
import { ArrowRight, Calendar, Check, Phone } from '../components/Icons'
import BookCta from '../sections/BookCta'
import NotFound from './NotFound'
import { clinic } from '../data/clinic'
import { findCategory, findService, peso, servicePath, startingPrice } from '../data/services'
import { serviceDetails } from '../data/serviceDetails'

// One page per service: overview, benefits, what to expect, prices and FAQs.
// Content lives in src/data/serviceDetails.js; prices come from src/data/services.js.
export default function ServiceDetail() {
  const { slug, service: serviceSlug } = useParams()
  const category = findCategory(slug)
  const service = findService(slug, serviceSlug)
  if (!category || !service) return <NotFound />

  const details = serviceDetails[service.slug]
  const related = category.services.filter((s) => s.slug !== service.slug)
  const h2 = 'text-[30px] leading-tight tracking-tight md:text-[38px]'

  return (
    <>
      {/* key: replay the intro when moving between services */}
      <ServiceIntro key={service.slug} category={category} service={service} />

      <section key={`body-${service.slug}`} className="bg-white dark:bg-[#111F42] pb-16 pt-14 md:pb-24 md:pt-20">
        <div className="container-x grid gap-12 lg:grid-cols-[1fr_340px] lg:gap-20">
          <div className="min-w-0 space-y-20" data-reveal-children>
            {/* Overview */}
            {details && (
              <div>
                <p className="eyebrow">Overview</p>
                <p className="mt-4 font-serif text-[22px] font-light leading-[1.45] text-navy dark:text-[#F4EFE6] md:text-[26px]">{details.overview[0]}</p>
                {details.overview.slice(1).map((para) => (
                  <p key={para} className="mt-5 text-[17px] leading-relaxed text-muted dark:text-[#B4BCD0]">{para}</p>
                ))}
              </div>
            )}

            {details && (
              <>
                {/* Benefits */}
                <div>
                  <p className="eyebrow">Benefits</p>
                  <h2 className={`mt-3 ${h2}`}>
                    Why patients <em className="text-brand dark:text-sparkle">choose this</em>
                  </h2>
                  <ul className="mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2">
                    {details.benefits.map((b) => (
                      <li key={b.title} className="flex gap-4">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ice dark:bg-[#14295A] text-brand dark:text-sparkle">
                          <Check className="h-5 w-5" />
                        </span>
                        <div>
                          <h3 className="font-sans text-[17px] font-semibold text-navy dark:text-[#F4EFE6]">{b.title}</h3>
                          <p className="mt-1.5 text-[15px] leading-relaxed text-muted dark:text-[#B4BCD0]">{b.text}</p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* What to expect */}
                <div>
                  <p className="eyebrow">Your visit</p>
                  <h2 className={`mt-3 ${h2}`}>
                    What to <em className="text-brand dark:text-sparkle">expect</em>
                  </h2>
                  <ol className="mt-10 border-l border-line dark:border-[#26386A]">
                    {details.steps.map((st, i) => (
                      <li key={st.title} className="relative pb-9 pl-10 last:pb-0">
                        <span className="absolute -left-[5px] top-2.5 h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-white" aria-hidden="true" />
                        <p className="font-serif text-[18px] italic text-brand dark:text-sparkle">{String(i + 1).padStart(2, '0')}</p>
                        <h3 className="mt-1 font-sans text-[17px] font-semibold text-navy dark:text-[#F4EFE6]">{st.title}</h3>
                        <p className="mt-1.5 max-w-xl text-[15px] leading-relaxed text-muted dark:text-[#B4BCD0]">{st.text}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              </>
            )}

            {/* Prices */}
            <div id="prices">
              <p className="eyebrow">Prices</p>
              <h2 className={`mt-3 ${h2}`}>
                Clear, <em className="text-brand dark:text-sparkle">upfront</em> prices
              </h2>
              {service.prices.length === 0 ? (
                <p className="mt-8 border-y border-line py-5 text-[16px] font-medium text-ink dark:border-[#26386A] dark:text-[#F4EFE6]">
                  Ask us for pricing. We’ll give you an exact quote after your consultation.
                </p>
              ) : (
              <table className="mt-8 w-full text-left text-[16px]">
                <caption className="sr-only">{service.name} prices</caption>
                <tbody>
                  {service.prices.map((p) => (
                    <tr key={p.label} className="border-b border-line dark:border-[#26386A]">
                      <th scope="row" className="py-4 font-medium text-ink dark:text-[#F4EFE6]">{p.label}</th>
                      <td className="py-4 text-right font-semibold text-navy dark:text-[#F4EFE6]">
                        {p.from && <span className="mr-1 text-[13px] font-normal text-muted dark:text-[#B4BCD0]">starts at</span>}
                        {peso(p.amount)}
                        {service.unit && <span className="text-[13px] font-normal text-muted dark:text-[#B4BCD0]"> / {service.unit}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              )}
              <p className="mt-4 text-[13px] text-muted dark:text-[#B4BCD0]">Final cost depends on your consultation. Prices are subject to change.</p>
            </div>

            {/* FAQ */}
            {details && (
              <div>
                <p className="eyebrow">FAQ</p>
                <h2 className={`mt-3 ${h2}`}>
                  Common <em className="text-brand dark:text-sparkle">questions</em>
                </h2>
                <div className="mt-8 border-t border-line dark:border-[#26386A]">
                  {details.faqs.map((f) => (
                    <details key={f.q} className="group border-b border-line dark:border-[#26386A]">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-5 text-[17px] font-semibold text-navy dark:text-[#F4EFE6] transition-colors hover:text-brand dark:hover:text-sparkle [&::-webkit-details-marker]:hidden">
                        {f.q}
                        <span className="relative h-4 w-4 shrink-0 text-brand dark:text-sparkle" aria-hidden="true">
                          <span className="absolute left-0 top-1/2 h-px w-4 bg-current" />
                          <span className="absolute left-1/2 top-0 h-4 w-px bg-current transition-transform duration-300 ease-lux group-open:rotate-90 group-open:opacity-0" />
                        </span>
                      </summary>
                      <p className="max-w-2xl animate-drop pb-6 pr-10 text-[15.5px] leading-relaxed text-muted dark:text-[#B4BCD0]">{f.a}</p>
                    </details>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sticky booking card */}
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="rounded-[28px] bg-navy p-8 text-white">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-sparkle">{category.name}</p>
              <p className="mt-3 font-serif text-[26px] leading-tight">{service.name}</p>
              <p className="mt-4 text-[15px] text-sky">{startingPrice(service)}</p>
              <div className="mt-7 grid gap-3">
                <Link to={`/book?service=${service.slug}`} className="btn-light w-full">
                  <Calendar className="h-5 w-5" /> Book this service
                </Link>
                <a href={clinic.phoneHref} className="btn w-full border border-white/25 text-white duration-300 ease-lux hover:-translate-y-0.5 hover:bg-white/10">
                  <Phone className="h-5 w-5" /> {clinic.phone}
                </a>
              </div>
            </div>

            {related.length > 0 && (
              <div className="mt-6 rounded-[28px] border border-line dark:border-[#26386A] p-7">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted dark:text-[#B4BCD0]">Also in {category.name}</p>
                <ul className="mt-4 space-y-1">
                  {related.map((s) => (
                    <li key={s.slug}>
                      <Link
                        to={servicePath(category.slug, s.slug)}
                        className="group flex items-center justify-between gap-3 py-2 text-[15px] font-medium text-ink dark:text-[#F4EFE6] transition-colors hover:text-brand dark:hover:text-sparkle"
                      >
                        {s.name}
                        <ArrowRight className="h-4 w-4 shrink-0 text-brand dark:text-sparkle transition-transform duration-300 ease-lux group-hover:translate-x-1" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </aside>
        </div>
      </section>

      <BookCta />
    </>
  )
}

// Intro played each time a service page opens:
// a teal line draws in, the title rises word by word from behind a mask, the text
// follows, then the photo unveils from the bottom while settling from a slight zoom.
// Everything starts hidden only inside the keyframes, so with reduced motion it simply shows.
function ServiceIntro({ category, service }) {
  // "Restoration (Pasta)" → "Restoration" + teal italic "(Pasta)"
  const [, main = service.name, local] = service.name.match(/^(.*?)\s*(\(.*\))?$/) || []
  const words = [...main.split(' ').map((w) => ({ w })), ...(local ? [{ w: local, italic: true }] : [])]
  const after = 250 + words.length * 90 // when the title has finished starting

  return (
    <section className="bg-gradient-to-b from-cream dark:from-[#0A1430] from-[62%] to-white dark:to-[#111F42] to-[62%]" data-no-reveal>
      <div className="container-x pt-10 md:pt-14">
        <nav aria-label="Breadcrumb" className="animate-rise text-[13px] text-muted dark:text-[#B4BCD0]">
          <Link to="/" className="hover:text-brand dark:hover:text-sparkle">Home</Link>
          {' / '}
          <Link to={`/services/${category.slug}`} className="hover:text-brand dark:hover:text-sparkle">{category.name}</Link>
          {' / '}
          <span className="text-ink dark:text-[#F4EFE6]">{service.name}</span>
        </nav>

        <p className="eyebrow mt-8 flex items-center gap-3">
          <span className="h-px w-10 origin-left animate-line bg-brand [animation-delay:150ms]" aria-hidden="true" />
          <span className="animate-rise [animation-delay:250ms]">{category.name}</span>
        </p>

        <h1 className="mt-4 max-w-4xl text-[44px] leading-[1.05] tracking-tight md:text-[72px]" aria-label={service.name}>
          {words.map(({ w, italic }, i) => (
            <span key={`${i}-${w}`} aria-hidden="true">
              {i > 0 && ' '}
              <span className="-mb-[0.14em] inline-block overflow-hidden pb-[0.14em] pr-[0.06em] align-bottom">
                <span
                  className={`inline-block animate-unmask ${italic ? 'italic text-brand dark:text-sparkle' : ''}`}
                  style={{ animationDelay: `${250 + i * 90}ms` }}
                >
                  {w}
                </span>
              </span>
            </span>
          ))}
        </h1>

        <div className="mt-6 flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
          <p className="max-w-2xl animate-rise text-[18px] leading-relaxed text-muted dark:text-[#B4BCD0]" style={{ animationDelay: `${after}ms` }}>
            {service.description}
          </p>
          <div className="flex shrink-0 animate-rise flex-wrap items-center gap-x-5 gap-y-3" style={{ animationDelay: `${after + 120}ms` }}>
            <span className="text-[15px] font-semibold text-navy dark:text-[#F4EFE6]">{startingPrice(service)}</span>
            <Link to={`/book?service=${service.slug}`} className="btn-primary">Book this service</Link>
          </div>
        </div>

        <div className="mt-10 animate-unveil md:mt-14" style={{ animationDelay: `${after - 150}ms` }}>
          {/* TODO(client): replace with a real photo of this service */}
          <ImagePlaceholder label={`${service.name} photo`} className="aspect-[4/3] w-full rounded-[32px] md:aspect-[21/9]" />
        </div>
      </div>
    </section>
  )
}
