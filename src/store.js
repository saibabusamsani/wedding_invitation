// Shared scroll/interaction state (read every frame by the 3D scene, no React re-renders)
export const N = 4, STEP = (Math.PI * 2) / N;
export const T = { open: [0.015, 0.2], bloom: [0.18, 0.34], orbit: [0.36, 0.9], fade: [2, 3] };
export const S = { p: 0, last: 0, user: 0, advAt: 0, autoUntil: 0, holding: false, drag: 0, active: 0, sel: -1, goTo: () => {}, openCard: () => {}, ready: false, hintOn: false, hintPress: 0 };
