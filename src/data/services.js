// Services offered by The Happy Curve Dental Clinic (from the clinic's Facebook page, Dec 2026).
// One source of truth: the nav menus, service pages, price list and booking form all read from here.
//
// TODO(client): PRICES. Fill each service's `prices` with the clinic's price list, e.g.
//   prices: [{ label: 'Per tooth', amount: 1500, from: true }]
// "from: true" means "starts at". While a service has no prices, the site shows
// "Ask us for pricing" instead of a number, and the price list page explains that.
// TODO(client): confirm this list of services.

export const categories = [
  {
    slug: 'general-dentistry',
    name: 'General Dentistry',
    blurb: 'Everyday care to keep your teeth healthy and small problems small.',
    services: [
      {
        slug: 'oral-prophylaxis',
        name: 'Oral Prophylaxis (Cleaning)',
        description: 'Professional cleaning that removes plaque and tartar, plus a check of your teeth and gums.',
        prices: [],
      },
      {
        slug: 'restoration',
        name: 'Restoration (Pasta)',
        description: 'Tooth-coloured fillings that repair cavities and small chips.',
        prices: [],
      },
      {
        slug: 'extraction',
        name: 'Extraction (Bunot)',
        description: 'Careful, comfortable removal of a tooth that can’t be saved.',
        prices: [],
      },
    ],
  },
  {
    slug: 'endodontics',
    name: 'Endodontics',
    blurb: 'Saving infected or badly damaged teeth, a special interest of our dentist.',
    services: [
      {
        slug: 'root-canal-treatment',
        name: 'Root Canal Treatment',
        description: 'Removes infection from inside the tooth so you can keep your natural tooth.',
        prices: [],
      },
    ],
  },
  {
    slug: 'cosmetic-dentistry',
    name: 'Cosmetic Dentistry',
    blurb: 'Brighter, more even smiles with whitening, veneers and crowns.',
    services: [
      {
        slug: 'tooth-whitening',
        name: 'Teeth Whitening',
        description: 'In-clinic whitening that lifts stains for a brighter smile.',
        prices: [],
      },
      {
        slug: 'veneers',
        name: 'Veneers',
        description: 'Thin shells bonded to the front of your teeth to fix chips, gaps and stains.',
        prices: [],
      },
      {
        slug: 'crowns',
        name: 'Crowns',
        description: 'Tooth-coloured caps that protect and restore a weak or broken tooth.',
        prices: [],
      },
    ],
  },
  {
    slug: 'orthodontics',
    name: 'Orthodontics',
    blurb: 'Straighter teeth and a better bite, with a low-downpayment braces package.',
    services: [
      {
        slug: 'braces',
        name: 'Braces',
        description:
          'Gradually move teeth into place for a straighter smile and a healthier bite. Our package includes a panoramic X-ray, photos, impressions and monthly adjustments.',
        prices: [],
      },
    ],
  },
  {
    slug: 'oral-surgery',
    name: 'Oral Surgery',
    blurb: 'Surgical care, done gently.',
    services: [
      {
        slug: 'wisdom-tooth-surgery',
        name: 'Wisdom Tooth Surgery',
        description: 'Removal of impacted or problem wisdom teeth.',
        prices: [],
      },
    ],
  },
]

// The price list page groups prices like this. Built from `categories`, so you only type prices once.
export const getPriceBoard = () => categories
  .map((c) => ({
    title: c.name,
    items: c.services.flatMap((s) =>
      s.prices.map((p) => [s.prices.length > 1 ? `${s.name}: ${p.label}` : s.name, p.amount, s.unit, p.from])
    ),
  }))
  .filter((g) => g.items.length > 0)

export const hasPrices = (service) => Array.isArray(service.prices) && service.prices.length > 0

export const peso = (n) => `₱${n.toLocaleString('en-PH')}`

export const priceText = (p, unit) =>
  `${p.from ? 'Starts at ' : ''}${peso(p.amount)}${unit ? ` / ${unit}` : ''}`

export const startingPrice = (service) => {
  if (!hasPrices(service)) return 'Ask us for pricing'
  const min = Math.min(...service.prices.map((p) => p.amount))
  return `Starts at ${peso(min)}${service.unit ? ` / ${service.unit}` : ''}`
}

// Flat list for the booking form's service picker.
export const bookableServices = [
  { slug: 'consultation', name: 'Consultation / Check-up', category: 'General' },
  ...categories.flatMap((c) =>
    c.services.map((s) => ({ slug: s.slug, name: s.name, category: c.name }))
  ),
]

export const findCategory = (slug) => categories.find((c) => c.slug === slug)

// Each service has its own page: /services/<category>/<service>
export const servicePath = (categorySlug, serviceSlug) => `/services/${categorySlug}/${serviceSlug}`

export const findService = (categorySlug, serviceSlug) =>
  findCategory(categorySlug)?.services.find((s) => s.slug === serviceSlug)
