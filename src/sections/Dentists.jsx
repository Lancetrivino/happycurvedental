import SectionHeading from '../components/SectionHeading'
import Photo from '../components/Photo'

// From the clinic's "Meet the Dentist" post (Nov 2026).
// TODO(client): save Dr. Olivar's portrait as public/images/dr-olivar.webp, and confirm she approves this text.
const dentist = {
  name: 'Dr. Louisse Marielle P. Olivar',
  title: 'Dentist · General Dentistry & Endodontics',
  photo: '/images/dr-olivar.webp',
  bio: [
    'Dr. Marielle earned her Doctor of Dental Medicine degree from Centro Escolar University – Makati in 2022. She is a general dentist with a special interest in endodontics, and has pursued further training in endodontics, cosmetic dentistry and orthodontics.',
    'She is also a faculty member and clinical instructor at CEU Makati, where she helps train future dentists.',
    'She believes in making every patient feel comfortable, heard and properly cared for, with treatment that is thoughtful, honest and tailored to each patient’s needs.',
  ],
  highlights: ['DMD, CEU Makati (2022)', 'Special interest in endodontics', 'Clinical instructor, CEU Makati'],
}

export default function Dentists() {
  return (
    <section id="dentists" className="bg-cream py-20 dark:bg-[#0A1430] md:py-28">
      <div className="container-x grid items-center gap-12 lg:grid-cols-[minmax(0,440px)_1fr] lg:gap-20">
        <Photo
          src={dentist.photo}
          alt={`Portrait of ${dentist.name}`}
          label="Portrait of Dr. Olivar"
          width="440"
          height="520"
          loading="lazy"
          className="aspect-[440/520] w-full rounded-[32px]"
        />
        <div>
          <SectionHeading eyebrow="Meet your dentist" title="The dentist behind the happy curve." italic="happy curve." />
          <p className="mt-6 font-display text-[24px] font-extrabold text-navy dark:text-[#F4EFE6]">{dentist.name}</p>
          <p className="mt-1 text-[15px] font-semibold text-brand dark:text-sparkle">{dentist.title}</p>
          <div className="mt-5 space-y-4 text-[16px] leading-relaxed text-muted dark:text-[#B4BCD0]">
            {dentist.bio.map((p) => (
              <p key={p.slice(0, 20)}>{p}</p>
            ))}
          </div>
          <ul className="mt-7 flex flex-wrap gap-2.5">
            {dentist.highlights.map((h) => (
              <li key={h} className="rounded-full bg-ice px-4 py-2 text-[13px] font-semibold text-navy dark:bg-[#14295A] dark:text-[#F4EFE6]">
                {h}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
