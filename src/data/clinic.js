// Clinic details shown across the site. Edit here, not in the components.

export const clinic = {
  name: 'The Happy Curve Dental Clinic',
  shortName: 'Happy Curve',
  tagline: 'Healthier, happier smiles in Mendez',
  description:
    'Gentle, honest dental care in Mendez, Cavite, from check-ups and cleanings to root canal treatment, braces and cosmetic dentistry.',
  address: {
    line1: 'Unit 1A, CDA Building, 16 J.P. Rizal St.',
    line2: 'Galicia III, Mendez, Cavite 4121',
  },
  phone: '0945 839 0927',
  phoneHref: 'tel:+639458390927',
  email: 'thehappycurve.dc@gmail.com',
  // TODO(client): replace with the clinic's exact Google Maps link once they share it.
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=CDA+Building+16+J.P.+Rizal+St+Galicia+III+Mendez+Cavite',
  mapEmbedUrl: 'https://www.google.com/maps?q=CDA+Building+J.P.+Rizal+St+Galicia+III+Mendez+Cavite&output=embed',
  social: {
    facebook: 'https://www.facebook.com/profile.php?id=61593037293975',
    instagram: 'https://www.instagram.com/happycurvedental/',
  },
  socialHandle: '@happycurvedental',
  hoursLabel: 'Monday – Saturday: 9:00 AM – 6:00 PM\nSunday: 11:00 AM – 6:00 PM (by appointment)',
  payments: ['Debit and credit cards', 'GCash and Maya', 'QR Ph', 'Apple Pay and Google Pay'],
}

// Booking rules. Hours are per day of the week (0 = Sunday ... 6 = Saturday); a day missing here is closed.
// TODO(client): confirm slot length, patients per slot, and whether Sundays can be booked online.
export const bookingConfig = {
  hours: {
    0: { open: '11:00', close: '18:00' }, // Sunday, by appointment
    1: { open: '09:00', close: '18:00' },
    2: { open: '09:00', close: '18:00' },
    3: { open: '09:00', close: '18:00' },
    4: { open: '09:00', close: '18:00' },
    5: { open: '09:00', close: '18:00' },
    6: { open: '09:00', close: '18:00' },
  },
  slotMinutes: 60,
  patientsPerSlot: 1, // one dentist (Dr. Olivar)
  daysAhead: 30, // how far ahead patients can book
}
