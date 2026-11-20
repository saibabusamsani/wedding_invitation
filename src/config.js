// ✏️ Edit your wedding details here.
export const C = {
  groom: 'Venkatesh',
  bride: 'Naga Mounika',
  date: '2026-12-10T20:34:00+05:30',
  dateText: 'Thursday, 10 December 2026',
  time: 'Suhurtham · 8:34 PM',
  venue: "Bridegroom's Residence, Guddigudem, Gopalapuram",
  venueFull: "Bridegroom's Residence, Guddigudem, Gopalapuram, Near Rajahmundry, East Godavari Dist.",
  mapQuery: "Bridegroom's Residence, Guddigudem, Gopalapuram, Andhra Pradesh",
  fam1: 'Samsani Satyanarayana & Venkat Lakshmi',
  fam2: 'Jakku Rambabu & Veera Venkata Satyavathi',
  compliments: ['Samsani Naresh (B.Tech) & Samsani Anjili (D.Ed, B.Sc)', 'Samsani Sai Babu (B.Tech)'],
};
const q = encodeURIComponent(C.mapQuery);
export const MAP_URL = 'https://www.google.com/maps/search/?api=1&query=' + q;
export const MAP_EMBED = 'https://www.google.com/maps?q=' + q + '&output=embed';
export const CARDS = [
  { title: 'The Wedding', eyebrow: 'A sacred celebration', lines: [C.groom, '&', C.bride, C.dateText, C.time] },
  { title: 'Celebrations', eyebrow: 'Join us for', lines: ['Vindu · Lunch', '10 December 2026', '11:00 AM', 'Suhurtham', '8:34 PM'] },
  { title: 'Blessings', eyebrow: 'A prayer for two hearts', lines: ['May love, harmony and joy', 'guide this beautiful journey', 'and may your blessings make', 'our celebration complete.'] },
  { title: 'Our Families', eyebrow: 'Together with our loved ones', lines: [C.fam1, 'and', C.fam2, 'warmly invite you'] },
  { title: 'Find the Venue', eyebrow: 'Celebrate with us', lines: [], map: true },
];
