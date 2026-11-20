# Venkatesh & Naga Mounika – Premium 3D Wedding Invitation

React + React Three Fiber + Lenis. Scroll unties two 3D gold threads from the cover knot, then four invitation cards slide out from behind the cover and orbit the couple medallion.

## Run
```bash
npm install
npm run dev        # add devices on same Wi-Fi: http://YOUR_IP:5173
npm run build      # production build in /dist
```

## Edit details
Open `src/config.js` (names, date, venue, map, families, card text). Replace `public/assets/cover.jpg` to change the cover.
If you change the couple photo, regenerate `public/assets/couple.png` (circular crop of the photo ring).

## Controls
Scroll 1 = untie the threads, cards come out · Scroll 2 = rotate the card circle (auto-advances every 2s when idle) · tap any card to open it, ✕ to close · drag left/right to spin
