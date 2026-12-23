import PageHeader from '../components/PageHeader'
import { clinic } from '../data/clinic'

// DRAFT privacy notice. TODO(client): have the clinic (and ideally their lawyer/DPO) review before launch.
export default function Privacy() {
  const h = 'mt-10 font-sans text-[18px] font-bold text-navy dark:text-[#F4EFE6]'
  const p = 'mt-3 text-[16px] leading-relaxed text-muted dark:text-[#B4BCD0]'
  return (
    <>
      <PageHeader eyebrow="Privacy" title="Privacy policy" crumbs={[{ label: 'Privacy policy' }]}>
        How {clinic.name} collects, uses and protects your personal information under the Data Privacy Act of 2012
        (Republic Act No. 10173).
      </PageHeader>
      <section className="bg-white dark:bg-[#111F42] py-14">
        <div className="container-x max-w-3xl">
          <p className="rounded-2xl bg-ice dark:bg-[#14295A] p-4 text-[14px] text-navy dark:text-[#F4EFE6]">
            Draft for the clinic’s review. Last updated: to be set on launch.
          </p>
          <h2 className={h}>What we collect</h2>
          <p className={p}>
            When you book online we collect your name, mobile number, email address, the service you choose, your
            preferred date and time, whether it’s the patient’s first visit, your HMO (if you add one), and any notes you
            add. Please don’t include detailed medical history in the notes
            field; we’ll ask for it privately at the clinic.
          </p>
          <p className={p}>
            If you book for someone else, such as your child or an elderly relative, we also collect the patient’s name
            and your relationship to them, and we contact you to confirm. By booking, you confirm that you are
            authorised to share the patient’s details with us.
          </p>
          <h2 className={h}>Why we collect it</h2>
          <p className={p}>
            Only to schedule and confirm your appointment, remind you about it, and contact you about your visit. We
            don’t sell your information or use it for unrelated marketing.
          </p>
          <h2 className={h}>Who can see it</h2>
          <p className={p}>
            Only authorized clinic staff, who sign in to a protected booking system. Our service providers (website
            hosting, database and email) process the data only to run these services for us.
          </p>
          <h2 className={h}>How long we keep it</h2>
          <p className={p}>
            Booking records are kept only as long as needed for scheduling and the clinic’s legal and record-keeping
            obligations, then deleted.
          </p>
          <h2 className={h}>Your rights</h2>
          <p className={p}>
            You can ask to see, correct or delete your personal information, or withdraw your consent, by emailing{' '}
            <a className="font-semibold text-navy dark:text-[#F4EFE6]" href={`mailto:${clinic.email}`}>{clinic.email}</a> or calling{' '}
            {clinic.phone}. You may also file a complaint with the National Privacy Commission.
          </p>
        </div>
      </section>
    </>
  )
}
