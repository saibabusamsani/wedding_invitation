# Wedding Invitation – React + Tailwind + Framer Motion

    npm install
    npm run dev        # http://localhost:5173
    npm run build      # production build in /dist

- **All text & image paths:** `src/data/weddingData.js`
- **Photos:** replace `public/images/groom.jpg` and `bride.jpg` (or change the paths in the data file)
- **Components:** `TempleGate` (3D doors + sparkle text) · `Decorations` (banana trees, muggu border) · `GarlandHeader` (marigold thoranam header) · `FlowerFall` + `flowers3d.js` (three.js falling flowers) · `Invitation` (page content) 

## Tuning
- **Falling flowers:** `flowers3d.js` → `FLOWERS` list (weight = how many, size = scale). Total count: `total` in `FlowerFall.jsx`.
- **Banana-leaf size / overlay:** `reach` in `BananaTrees()` (Decorations.jsx).
- **Header garlands:** `headerLayout()` in `GarlandHeader.jsx` (fans, rings, strand lengths/kinds).
