/* Google links for the New Delhi office: "Students Choice Consultancy Pvt Ltd",
   WZ-113/4, Subhash Nagar, New Delhi 110018 (Place ID checked on 24 Dec 2026).
   Used until the API sends its own links. You can swap `write` for the "Ask for reviews" link
   from your Google Business Profile. */
export const GOOGLE_PLACE_ID = 'ChIJN01EnOHjDDkRyTEbf3wC3t8';

export const googleReviewLinks = {
  readAll: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Students Choice Consultancy Pvt Ltd')}&query_place_id=${GOOGLE_PLACE_ID}`,
  write: `https://search.google.com/local/writereview?placeid=${GOOGLE_PLACE_ID}`,
};

/* Lender logos already on the website, used when a review has loan details (see review-extras.data.ts). */
export const lenders: Record<string, { name: string; logo: string }> = {
  auxilo: { name: 'Auxilo', logo: '/assets/images/Auxilo.svg' },
  avanse: { name: 'Avanse', logo: '/assets/images/Avanse.svg' },
  axis: { name: 'Axis Bank', logo: '/assets/images/Axis.svg' },
  credila: { name: 'Credila', logo: '/assets/images/Credila.svg' },
  icici: { name: 'ICICI Bank', logo: '/assets/images/Icici.svg' },
  idfc: { name: 'IDFC FIRST Bank', logo: '/assets/images/Idfc.svg' },
  incred: { name: 'InCred', logo: '/assets/images/banks/Incred.png' },
  poonawalla: { name: 'Poonawalla Fincorp', logo: '/assets/images/Poonawalla.svg' },
  prodigy: { name: 'Prodigy Finance', logo: '/assets/images/Prodigy.svg' },
  tata: { name: 'Tata Capital', logo: '/assets/images/Tata.svg' },
  union: { name: 'Union Bank of India', logo: '/assets/images/Union.svg' },
};
