import Hero from '../sections/Hero'
import TrustBar from '../sections/TrustBar'
import Services from '../sections/Services'
import Results from '../sections/Results'
import Reviews from '../sections/Reviews'
import AboutSection from '../sections/AboutSection'
import Dentists from '../sections/Dentists'
import StayConnected from '../sections/StayConnected'
import BookCta from '../sections/BookCta'
import Location from '../sections/Location'

export default function Home() {
  return (
    <>
      <Hero />
      <TrustBar />
      <Services />
      <Results />
      <Reviews />
      <Dentists />
      <AboutSection />
      <StayConnected />
      <BookCta />
      <Location />
    </>
  )
}
