/**
 * Single source of truth for every piece of content on the invitation.
 * Replace images by dropping new files into /public/images and updating the paths below.
 */
export const weddingData = {
  images: {
    doorLeft: '/images/door-left.webp',
    doorRight: '/images/door-right.webp',
    ganesha: '/images/ganesha.png', // transparent PNG
    groom: '/images/groom.jpg', // replace with the real photo
    bride: '/images/bride.jpg', // replace with the real photo
  },

  gate: { buttonText: 'Open Here' },

  // Leave src empty to use the built-in synthesised temple music,
  // or put your own file in /public/audio and set e.g. '/audio/wedding.mp3'.
  music: { src: '', volume: 0.7 },

  blessings: ['Sri Rasthu', 'Shubhamasthu', 'Avighnamasthu'],
  heading: 'Wedding Invitation',
  taglines: [
    'With the blessings of Lord Ganesha and our elders',
    'May the Sun, the planets and the stars bless the couple whose wedding this invitation announces.',
  ],

  event: {
    dayLabel: 'Thursday, 10 December 2026',
    timeLabel: '8:34 PM',
    muhurtham:
      'in the auspicious Mula Nakshatra, Makara Rashi, Pushkaramsa Sumuhurtham',
    samvatsara: '(Margasira Shuddha Vidiya, Parabhava Nama Samvatsara)',
    countdownTarget: '2026-12-10T20:34:00+05:30',
  },

  couple: {
    groom: {
      shortName: 'Venkatesh',
      fullName: 'Samsani Venkatesh',
      relation: 'our second son',
      degree: 'CHI. · B.TECH',
    },
    bride: {
      shortName: 'Naga Mounika',
      fullName: 'Jakku Naga Mounika',
      degree: 'CHI. LA. SOW. · B.SC',
      parents: 'daughter of Sri Jakku Rambabu & Smt. Veera Venkata Satyavathi',
    },
    connector: 'will be wedded to',
  },

  invitation:
    'The elders have blessed this union. We warmly invite you and your family to join us, bless the newly-weds, and share in the wedding feast and tambulam.',
  withBlessingsOf: {
    label: 'WITH BLESSINGS OF',
    names: 'Sri Asuboyina Annavaram Garu & Smt. Satyavathi Garu',
  },

  venue: {
    title: 'WEDDING VENUE',
    address:
      'Groom’s residence, 1-64A, Pallapu Veedhi, near Vinayaka Temple, Guddigudem, Gopalapuram Mandal, East Godavari District – 534316',
    buttonText: 'GET DIRECTIONS',
    // Used on iPhone/iPad (opens Apple Maps). Change this text to change the place searched there.
    mapsQuery: 'Guddigudem, Gopalapuram, East Godavari District',
    // Used on Android / desktop (Google Maps).
    mapsUrl:
      'https://www.google.com/maps/search/?api=1&query=Guddigudem%2C%20Gopalapuram%2C%20East%20Godavari%20District',
  },
  feast: {
    title: 'WEDDING FEAST',
    day: 'Thursday,',
    date: '10 December 2026',
    time: '11:00 AM',
  },

  invitedBy: {
    label: 'INVITING YOU',
    names: ['Smt. Samsani Venkata Lakshmi', '& Sri Samsani Satyanarayana'],
    note: 'Your presence is a blessing to our family.',
  },
}
