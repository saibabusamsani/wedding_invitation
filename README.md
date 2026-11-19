# Venkatesh & Naga Mounika – Wedding Invitation

## Run locally

```bash
npm install
npm run dev
```

## Editable details

Edit `public/wedding-config.js` to change the couple names, date, venue, map search, and family names.

Replace `public/assets/cover.jpg` with your replacement invitation-cover image (keep the same filename and dimensions/aspect ratio for easiest replacement).

## Interaction

- Pull both tassels or swipe/scroll down to release the threads and open the original 3D invitation.
- The “Enter the celebration” button has been removed.
- Once the card is fully open, swipe/scroll down again to transition smoothly into the details page.
- Wedding details reveal as the visitor scrolls; Google Maps is embedded at the end of the page.

The 3D invitation is kept in `public/invitation.html`; its Three.js/GSAP libraries load from their public CDN URLs.

## Background music

The supplied WhatsApp audio is included at `public/assets/music/wedding.mp3`.
The invitation shows a **♫ Play music** control in the top-right corner. Browsers block
automatic audio playback until the visitor interacts with the page, so music starts
after the first tap/click/scroll/key interaction. Visitors can pause or resume it
using the music control. Replace that file to use a different track (keep the same path).
