import { Link } from 'react-router-dom'
import SectionHeading from '../components/SectionHeading'
import { ArrowRight } from '../components/Icons'
import Photo from '../components/Photo'
import { categories, servicePath } from '../data/services'

// TODO(client): photos for these cards (public/images/root-canal.webp, public/images/braces.webp).
const featured = [
  {
    tag: 'Our dentist’s special interest',
    title: 'Root Canal Treatment',
    text: 'Save a painful or infected tooth instead of pulling it. We clean and seal the inside of the tooth so you can keep your natural smile.',
    note: 'Endodontics',
    to: servicePath('endodontics', 'root-canal-treatment'),
    image: '/images/root-canal.webp',
    alt: 'Dentist examining a patient’s tooth',
  },
  {
    tag: 'Promo',
    title: 'Low-Downpayment Braces',
    text: 'Start your braces journey with a low downpayment. Includes a panoramic X-ray, intraoral and extraoral photos, dental impressions and monthly adjustments.',
    note: 'Orthodontics',
    to: servicePath('orthodontics', 'braces'),
    image: '/images/braces.webp',
    alt: 'Close-up of a smile with braces',
  },
]

export default function Services() {
  return (
    <section id="services" className="bg-white dark:bg-[#111F42] py-20 md:py-28">
      <div className="container-x">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading eyebrow="Services" title="Care for every smile." italic="every smile." />
          <div className="max-w-md">
            <p className="text-[17px] leading-relaxed text-muted dark:text-[#B4BCD0]">
              From check-ups and cleanings to root canals, braces and whitening, we plan every treatment with you and explain the cost before we begin.
            </p>
            <Link to="/prices" className="btn-secondary mt-5">
              View price list
            </Link>
          </div>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {featured.map((f) => (
            <Link
              key={f.title}
              to={f.to}
              className="group overflow-hidden rounded-3xl border border-line dark:border-[#26386A] bg-white dark:bg-[#111F42] transition duration-500 ease-lux hover:-translate-y-1 hover:shadow-[0_24px_48px_rgba(16,43,102,0.12)] dark:shadow-black/30"
            >
              <div className="overflow-hidden">
                {/* Slow zoom on hover; the wrapper clips it. */}
                <Photo
                  src={f.image}
                  alt={f.alt}
                  label={f.title}
                  width="610"
                  height="340"
                  loading="lazy"
                  className="aspect-[612/340] w-full transition duration-[1200ms] ease-lux group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-7 md:p-9">
                <span className="inline-block rounded-full bg-ice dark:bg-[#14295A] px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-brand dark:text-sparkle">
                  {f.tag}
                </span>
                <h3 className="mt-4 text-[30px] leading-tight md:text-[34px]">{f.title}</h3>
                <p className="mt-3 text-[16px] leading-relaxed text-muted dark:text-[#B4BCD0]">{f.text}</p>
                <div className="mt-6 flex items-end justify-between">
                  <div>
                    <p className="text-[13px] text-muted dark:text-[#B4BCD0]">{f.note}</p>
                    <p className="text-[17px] font-bold text-navy dark:text-[#F4EFE6]">Ask us for pricing</p>
                  </div>
                  <span className="flex items-center gap-1.5 text-[15px] font-semibold text-brand dark:text-sparkle">
                    Learn more <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c, i) => (
            <Link key={c.slug} to={`/services/${c.slug}`} className="group rounded-2xl bg-cream dark:bg-[#0A1430] p-7 transition duration-500 ease-lux hover:-translate-y-1 hover:bg-ice dark:hover:bg-[#14295A]">
              <p className="font-serif text-[20px] italic text-brand dark:text-sparkle">{String(i + 1).padStart(2, '0')}</p>
              <h3 className="mt-2 font-sans text-[18px] font-semibold text-navy dark:text-[#F4EFE6]">{c.name}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-muted dark:text-[#B4BCD0]">{c.blurb}</p>
              <p className="mt-4 text-[13px] font-semibold text-brand dark:text-sparkle">
                {c.services.map((s) => s.name.replace(/ \(.*\)/, '')).join(' · ')}
              </p>
            </Link>
          ))}
        </div>
      </div>
    </section>
  )
}
