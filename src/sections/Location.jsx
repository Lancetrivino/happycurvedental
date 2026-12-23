import SectionHeading from '../components/SectionHeading'
import { clinic } from '../data/clinic'

export default function Location() {
  const rows = [
    ['Address', `${clinic.address.line1}\n${clinic.address.line2}`],
    ['Clinic hours', clinic.hoursLabel],
    ['Contact', `${clinic.phone} · ${clinic.email}`],
  ]
  return (
    <section id="location" className="bg-cream dark:bg-[#0A1430] pb-20 md:pb-28">
      <div className="container-x grid items-center gap-12 lg:grid-cols-[minmax(0,700px)_1fr] lg:gap-16">
        <div className="overflow-hidden rounded-[32px] border border-line dark:border-[#26386A] bg-ice dark:bg-[#14295A]">
          <iframe
            title="Map to The Happy Curve Dental Clinic"
            src={clinic.mapEmbedUrl}
            className="aspect-[700/460] w-full"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
        <div>
          <SectionHeading eyebrow="Visit us" title="Find us in Mendez." italic="Mendez." />
          <dl className="mt-8 space-y-5">
            {rows.map(([k, v]) => (
              <div key={k} className="border-b border-line dark:border-[#26386A] pb-5">
                <dt className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted dark:text-[#B4BCD0]">{k}</dt>
                <dd className="mt-1.5 whitespace-pre-line text-[17px] font-medium leading-relaxed text-ink dark:text-[#F4EFE6]">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-7 flex flex-wrap gap-3">
            <a href={clinic.mapsUrl} target="_blank" rel="noreferrer" className="btn-primary">
              Get directions
            </a>
            <a href={clinic.phoneHref} className="btn-secondary">
              Call the clinic
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
