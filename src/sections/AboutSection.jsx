import { Link } from 'react-router-dom'
import SectionHeading from '../components/SectionHeading'
import { Heart, Receipt, Tooth, Calendar } from '../components/Icons'
import Photo from '../components/Photo'
import { clinic } from '../data/clinic'

const reasons = [
  { icon: Heart, title: 'Gentle, honest care', text: 'We listen, explain every step and plan treatment around your needs.' },
  { icon: Tooth, title: 'Modern equipment', text: 'Including an in-clinic panoramic X-ray, so planning starts on your first visit.' },
  { icon: Receipt, title: 'Easy payments', text: 'Cards, GCash, Maya, QR Ph, Apple Pay and Google Pay.' },
  { icon: Calendar, title: 'Open 7 days', text: 'Monday to Saturday, plus Sundays by appointment.' },
]

export default function AboutSection({ showLink = true }) {
  return (
    <section id="about" className="bg-navy py-20 md:py-28">
      <div className="container-x grid items-center gap-12 lg:grid-cols-[minmax(0,560px)_1fr] lg:gap-20">
        {/* TODO(client): clinic photo. Save the treatment room photo as public/images/treatment-room.webp */}
        <Photo
          src="/images/treatment-room.webp"
          alt="The treatment room at The Happy Curve Dental Clinic"
          label="Clinic photo: treatment room"
          width="600"
          height="560"
          loading="lazy"
          className="aspect-[600/560] w-full rounded-[32px]"
        />

        <div>
          <SectionHeading eyebrow="About us" title="Bringing quality care closer to home." italic="closer to home." dark>
            {/* TODO(client): short clinic story — when they opened and who founded it */}
            The Happy Curve Dental Clinic is a new, modern clinic in Galicia III, Mendez, Cavite. Our goal is simple: to
            bring quality dental care closer to the community and help every patient leave with a healthier, happier
            smile.
          </SectionHeading>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            {/* TODO(client): mission and vision wording */}
            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-sparkle">Our mission</p>
              <p className="mt-2 text-[15px] leading-relaxed text-white/90">
                To give every patient thoughtful, honest care that fits their needs, in a place where they feel comfortable and heard.
              </p>
            </div>
            <div className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-sparkle">Our vision</p>
              <p className="mt-2 text-[15px] leading-relaxed text-white/90">
                A healthy, happy smile for every family in Mendez and nearby towns.
              </p>
            </div>
          </div>

          <h3 className="mt-10 font-sans text-[15px] font-bold text-white">Why choose {clinic.shortName}</h3>
          <ul className="mt-4 grid gap-5 sm:grid-cols-2">
            {reasons.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sparkle">
                  <Icon className="h-5 w-5" />
                </span>
                <span>
                  <span className="block text-[16px] font-semibold text-white">{title}</span>
                  <span className="mt-1 block text-[14px] leading-relaxed text-sky">{text}</span>
                </span>
              </li>
            ))}
          </ul>

          {showLink && (
            <div className="mt-9 flex flex-wrap gap-3">
              <Link to="/about" className="btn-light">
                More about us
              </Link>
              <Link to="/about#dentists" className="btn border-[1.5px] border-white/40 text-white hover:bg-white/10">
                Meet our dentist
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
