import { Link } from 'react-router-dom'
import { clinic } from '../data/clinic'

export default function BookCta() {
  return (
    <section className="bg-cream dark:bg-[#0A1430] py-20 md:py-24">
      <div className="container-x">
        <div className="flex flex-col items-start justify-between gap-8 rounded-[40px] bg-ice dark:bg-[#14295A] p-8 md:flex-row md:items-center md:p-16">
          <div className="max-w-xl">
            <p className="eyebrow">Book online</p>
            <h2 className="mt-3 text-[38px] leading-[1.08] tracking-tight md:text-[52px]">
              Ready for your <em className="text-brand dark:text-sparkle">new smile?</em>
            </h2>
            <p className="mt-4 text-[17px] leading-relaxed text-muted dark:text-[#B4BCD0]">
              Choose a service and a time that works for you. We’ll confirm your appointment.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row md:flex-col">
            <Link to="/book" className="btn-primary">
              Book an appointment
            </Link>
            <a href={clinic.social.facebook} target="_blank" rel="noreferrer" className="btn-secondary">
              Message us on Messenger
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
