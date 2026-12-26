import { Link } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { getPriceBoard, peso } from '../data/services'
import { clinic } from '../data/clinic'

export default function PriceList() {
  const priceBoard = getPriceBoard()
  return (
    <>
      <PageHeader eyebrow="Price list" title="Clear prices, upfront." italic="upfront." crumbs={[{ label: 'Price list' }]}>
        Our current prices at {clinic.name}. Your dentist will confirm the final cost after your consultation.
      </PageHeader>
      <section className="bg-white dark:bg-[#111F42] py-16 md:py-20">
        {priceBoard.length === 0 && (
          <div className="container-x">
            <div className="rounded-3xl border border-line p-7 dark:border-[#26386A] md:p-9">
              <h2 className="text-[28px]">Our price list is coming soon.</h2>
              <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-muted dark:text-[#B4BCD0]">
                For now, message us on Facebook or Instagram, or call {clinic.phone}, and we’ll tell you the price of
                any treatment. Every treatment starts with a consultation so we can give you an exact quote.
              </p>
            </div>
          </div>
        )}
        <div className="container-x grid gap-6 md:grid-cols-2">
          {priceBoard.map((g) => (
            <div key={g.title} className="rounded-3xl border border-line dark:border-[#26386A] p-7 md:p-9">
              <h2 className="text-[28px]">{g.title}</h2>
              <table className="mt-5 w-full text-left text-[15px]">
                <caption className="sr-only">{g.title} prices</caption>
                <tbody>
                  {g.items.map(([name, amount, unit, from]) => (
                    <tr key={name} className="border-t border-line dark:border-[#26386A]">
                      <th scope="row" className="py-3 pr-4 font-medium text-ink dark:text-[#F4EFE6]">{name}</th>
                      <td className="whitespace-nowrap py-3 text-right font-semibold text-navy dark:text-[#F4EFE6]">
                        {from && <span className="mr-1 text-[13px] font-normal text-muted dark:text-[#B4BCD0]">starts at</span>}
                        {peso(amount)}
                        {unit && (
                          <span className="text-[13px] font-normal text-muted dark:text-[#B4BCD0]"> / {unit}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
        <div className="container-x mt-10 flex flex-col items-start justify-between gap-5 rounded-3xl bg-ice dark:bg-[#14295A] p-7 md:flex-row md:items-center md:p-9">
          <p className="max-w-xl text-[15px] leading-relaxed text-muted dark:text-[#B4BCD0]">
            Prices are subject to change. Questions about a treatment? Call us at{' '}
            <a href={clinic.phoneHref} className="font-semibold text-navy dark:text-[#F4EFE6]">{clinic.phone}</a>.
          </p>
          <Link to="/book" className="btn-primary">Book an appointment</Link>
        </div>
      </section>
    </>
  )
}
