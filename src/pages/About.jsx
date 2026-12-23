import PageHeader from '../components/PageHeader'
import AboutSection from '../sections/AboutSection'
import Dentists from '../sections/Dentists'
import Reviews from '../sections/Reviews'
import BookCta from '../sections/BookCta'

export default function About() {
  return (
    <>
      <PageHeader eyebrow="About us" title="A friendly clinic in Mendez." italic="in Mendez." crumbs={[{ label: 'About us' }]}>
        Get to know The Happy Curve Dental Clinic: our story, our dentist and how we care for your smile.
      </PageHeader>
      <AboutSection showLink={false} />
      <Dentists />
      <Reviews />
      <BookCta />
    </>
  )
}
