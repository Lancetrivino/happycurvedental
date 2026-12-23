// Eyebrow + serif title, with one phrase in teal italics (like the Figma design).
export default function SectionHeading({ eyebrow, title, italic, align = 'left', dark = false, as: Tag = 'h2', children }) {
  let content = title
  if (italic && title.includes(italic)) {
    const [before, after] = title.split(italic)
    content = (
      <>
        {before}
        <em className={dark ? 'text-sky' : 'text-brand dark:text-sparkle'}>{italic}</em>
        {after}
      </>
    )
  }
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && <p className={`eyebrow ${dark ? '!text-sparkle' : ''}`}>{eyebrow}</p>}
      <Tag
        className={`mt-3 text-[38px] leading-[1.08] tracking-tight md:text-[52px] ${dark ? '!text-white' : ''}`}
      >
        {content}
      </Tag>
      {children && <div className={`mt-4 text-[17px] leading-relaxed ${dark ? 'text-sky' : 'text-muted dark:text-[#B4BCD0]'}`}>{children}</div>}
    </div>
  )
}
