import { Link } from 'react-router-dom'

export default function PageHeader({ eyebrow, title, italic, children, crumbs = [] }) {
  let content = title
  if (italic && title.includes(italic)) {
    const [a, b] = title.split(italic)
    content = (
      <>
        {a}
        <em className="text-brand dark:text-sparkle">{italic}</em>
        {b}
      </>
    )
  }
  return (
    <section className="bg-cream dark:bg-[#0A1430]">
      <div className="container-x pb-14 pt-10 md:pb-20 md:pt-14">
        {crumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="mb-6 text-[13px] text-muted dark:text-[#B4BCD0]">
            <Link to="/" className="hover:text-brand dark:hover:text-sparkle">Home</Link>
            {crumbs.map((c) => (
              <span key={c.label}>
                {' / '}
                {c.to ? <Link to={c.to} className="hover:text-brand dark:hover:text-sparkle">{c.label}</Link> : <span className="text-ink dark:text-[#F4EFE6]">{c.label}</span>}
              </span>
            ))}
          </nav>
        )}
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="mt-3 max-w-3xl text-[42px] leading-[1.05] tracking-tight md:text-[64px]">{content}</h1>
        {children && <div className="mt-5 max-w-2xl text-[18px] leading-relaxed text-muted dark:text-[#B4BCD0]">{children}</div>}
      </div>
    </section>
  )
}
