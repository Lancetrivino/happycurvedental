// Patient reviews. Copy REAL reviews from the clinic's Facebook or Google page.
// Use first name or first name + last initial only. Don't invent reviews.
// Set sample: true for placeholders; they always show a "Sample" tag.

// Samples are visible while developing (npm run dev) but hidden on the live site.
// TODO(client): replace the samples with real reviews (with permission), then delete the samples.
export const showSamplesOnLive = false

export const reviews = [
  { name: 'Patient name', service: 'Cleaning', source: 'Facebook', rating: 5, quote: 'Sample review. Replace with a real review from the clinic’s Facebook page.', sample: true },
  { name: 'Patient name', service: 'Root Canal Treatment', source: 'Facebook', rating: 5, quote: 'Sample review. Replace with a real review from the clinic’s Facebook page.', sample: true },
]
