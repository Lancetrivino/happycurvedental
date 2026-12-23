import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="bg-cream dark:bg-[#0A1430]">
      <div className="container-x py-28 text-center">
        <p className="eyebrow">Page not found</p>
        <h1 className="mt-3 text-[44px]">We couldn’t find that page.</h1>
        <Link to="/" className="btn-primary mt-8">Back to home</Link>
      </div>
    </section>
  )
}
