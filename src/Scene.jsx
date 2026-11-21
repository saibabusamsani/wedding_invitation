import { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture, Environment, Lightformer, Sparkles, RoundedBox } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { S, N, T, STEP } from './store';
import { getHand, poseHand, tipPosition } from './hand';
import { CARDS, MAP_URL } from './config';

const { damp, clamp, lerp, smoothstep: ss } = THREE.MathUtils;
const CW = 1.9, CH = 2.49, CVW = 6, CVH = 4;
const SIDE_A = .22; // opacity of the cards that are not in front (0 = invisible, 1 = solid)
const CARD_S = [1, 1, 1, .76]; // per-card size: the 4th card (Find the Venue) is smaller so it stays clear of Vinayaka
if (typeof window !== 'undefined') setTimeout(() => { try { getHand(); } catch (e) { /* hint is optional */ } }, 1500); // pre-build the hand mesh while the visitor looks at the cover
const HINT_MS = 9200; // the hand shows tap -> swipe -> scroll once (~9 s) unless the visitor touches the screen first
const LIFT = .45, CARD_K = .88, VY = 2.3; // LIFT raises the card circle, CARD_K shrinks the cards, VY = height of Vinayaka
const srgb = (t) => ((t.colorSpace = THREE.SRGBColorSpace), (t.anisotropy = 16), t);
const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return srgb(new THREE.CanvasTexture(c)); };
const radial = (a, b) => canvasTex(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });

/* ---------- real 3D braided gold rope: horizontal rope, tied bow knot and two vertical threads ---------- */
const TH = { open: 0, px: 0, py: 0, pw: 0 }; // shared: untie progress + pointer (cover space)
const SEG = 64, RAD = 10, KY = -.93, DISC_Y = .121, DISC_R = .92; // KY = height of rope + knot, DISC = couple frame (vertical threads pass behind it)
const COS = Array.from({ length: RAD + 1 }, (_, j) => Math.cos((j / RAD) * 6.2832)), SIN = Array.from({ length: RAD + 1 }, (_, j) => Math.sin((j / RAD) * 6.2832));
const ropeTex = () => { const t = canvasTex(64, 128, (x) => { x.fillStyle = '#5e3f08'; x.fillRect(0, 0, 64, 128); x.lineCap = 'round'; for (let y = -48; y < 176; y += 16) [['#7a520c', 15, 3], ['#d9a93f', 11, 0], ['#fbe9a8', 3.5, -2]].forEach(([c, w, o]) => { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); x.moveTo(-8, y + o); x.lineTo(72, y + o + 40); x.stroke(); }); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

// one braided tube following build(t) -> (s, out) => out = [x, y, z, textureShift]; returns null when hidden
function Strand({ L, rad = .05, ro = 2, build, mat, sh }) {
  const me = useRef(), shd = useRef(), P = useMemo(() => new Float32Array((SEG + 1) * 3), []), U = useMemo(() => new Float32Array(SEG + 1), []), out = useMemo(() => [0, 0, 0, 0], []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(), n = (SEG + 1) * (RAD + 1), ix = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (let i = 0; i < SEG; i++) for (let j = 0; j < RAD; j++) { const a = i * (RAD + 1) + j, b = a + RAD + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    g.setIndex(ix); return g;
  }, []);
  useFrame((st) => {
    const f = build(st.clock.elapsedTime); me.current.visible = shd.current.visible = !!f; if (!f) return;
    for (let i = 0; i <= SEG; i++) { f(i / SEG, out); P[i * 3] = out[0]; P[i * 3 + 1] = out[1]; P[i * 3 + 2] = out[2]; U[i] = out[3]; }
    const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, uk = 5 * (.05 / rad);
    for (let i = 0; i <= SEG; i++) {
      const p0 = Math.max(i - 1, 0) * 3, p1 = Math.min(i + 1, SEG) * 3; let tx = P[p1] - P[p0], ty = P[p1 + 1] - P[p0 + 1]; const tl = Math.hypot(tx, ty, P[p1 + 2] - P[p0 + 2]) || 1; tx /= tl; ty /= tl;
      let nx = ty, ny = -tx; const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
      const a = (i / SEG) * L, r = rad * Math.min(1, Math.sqrt(a / .05), Math.sqrt((L - a) / .05)), v = (a + U[i]) * uk; // round tips; braid texture travels with the rope
      for (let j = 0; j <= RAD; j++) { const q = i * (RAD + 1) + j, c = COS[j], s = SIN[j]; pos.setXYZ(q, P[i * 3] + r * c * nx, P[i * 3 + 1] + r * c * ny, P[i * 3 + 2] + r * s); nor.setXYZ(q, c * nx, c * ny, s); uv.setXY(q, (j / RAD) * 2, v); }
    }
    pos.needsUpdate = nor.needsUpdate = uv.needsUpdate = true; geo.computeBoundingSphere();
    const loose = ss(TH.open, 0, .3); shd.current.position.set(.025 + loose * .08, -.025 - loose * .08, .036); // soft shadow on the paper, drifts away as the rope lifts
  });
  return <>
    <mesh ref={shd} geometry={geo} material={sh} scale={[1, 1, .02]} renderOrder={ro} frustumCulled={false} />
    <mesh ref={me} geometry={geo} material={mat} renderOrder={ro} frustumCulled={false} />
  </>;
}

// rope halves (left/right of the knot, up/down from the knot): sway, loosen, then slide off with slack
const half = (ax, dir, L, k) => (t) => {
  const o = TH.open; if (o > .999) return null;
  const loose = ss(o, 0, .3), sd = ss(o, .26, 1), sl = sd * (L + .35), slack = Math.sin(Math.PI * sd) * .6;
  return (s, out) => {
    const d = s * L + sl, w = Math.min(1, d / .45); // w pins the rope at the knot until it slips free
    const q = (Math.sin(t * 1.5 + d * 2.3 + k) + .5 * Math.sin(t * 2.6 + d * 4.1 + k)) * (.007 + .028 * loose) * w + Math.sin(d * 4.5 - sd * 16 + k) * slack * .13 * w;
    let z = .056 + (.5 + .5 * Math.sin(t * 1.1 + d * 1.9 + k)) * .012 + loose * .06 * w + slack * .1 * Math.sin(d * 3 - sd * 10 + k) * w, x = ax ? dir * d : q, y = ax ? KY + q : KY + dir * d;
    const dx = x - TH.px, dy = y - TH.py, g = Math.exp(-(dx * dx + dy * dy) * 5) * TH.pw * w; if (ax) y += Math.sign(dy || 1) * g * .09; else x += Math.sign(dx || 1) * g * .09; z += g * .05; // gently pushed by cursor / finger
    out[0] = x; out[1] = y; out[2] = Math.min(z, .5); out[3] = sl;
  };
};
// bow knot: two loops, two tails and a wrap. It swells as it loosens, then twists and pulls through itself
const knotState = (t) => { const o = TH.open, loose = ss(o, 0, .3), pull = ss(o, .22, .55), sc = (1 + .35 * loose) * (1 - pull); return sc < .02 ? null : { t, loose, sc, rot: pull * 1.3 + Math.sin(t * 1.3) * .03 }; };
const place = (K, x, y, z, out) => { const c = Math.cos(K.rot), n = Math.sin(K.rot); out[0] = (x * c - y * n) * K.sc; out[1] = KY + (x * n + y * c) * K.sc; out[2] = z; out[3] = 0; };
const loopB = (sg) => (t) => { const K = knotState(t); if (!K) return null; return (s, out) => { const th = s * 6.2832, a = .24, b = .17, ang = sg * (.32 + .12 * K.loose + Math.sin(t * 1.2 + sg) * .03), px = sg * a * (1 - Math.cos(th)), py = b * Math.sin(th), c = Math.cos(ang), n = Math.sin(ang); place(K, px * c - py * n, px * n + py * c, .11 + .03 * Math.sin(th) + K.loose * .02, out); }; };
const tailB = (sg, k) => (t) => { const K = knotState(t); if (!K) return null; return (s, out) => place(K, sg * (.02 + .3 * s + .02 * Math.sin(s * 5) + .08 * K.loose * s) + Math.sin(t * 1.7 + s * 2.5 + k) * .025 * s * s, -.42 * s, .09 + .02 * (1 - s), out); };
const wrapB = (t) => { const K = knotState(t); if (!K) return null; return (s, out) => place(K, (.5 - s) * .06, .11 - .22 * s, .115, out); };
const B = { hl: half(1, -1, 3.1, .7), hr: half(1, 1, 3.1, 1.9), vu: half(0, 1, 2.99, 0), vd: half(0, -1, 1.13, 2.1), loopL: loopB(-1), loopR: loopB(1), tailL: tailB(-1, .5), tailR: tailB(1, 2.3), wrap: wrapB };

/* ---------- invitation card textures: ivory paper, gold foil, mandala, corner ornaments ---------- */
const W = 1024, H = 1340;
const rr = (x, X, Y, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); };
function lotus(x, cx, cy, r, n, f, s) { x.save(); x.translate(cx, cy); for (let k = 0; k < n; k++) { x.save(); x.rotate(k * 2 * Math.PI / n); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(r * .35, -r * .3, r * .3, -r * .8, 0, -r); x.bezierCurveTo(-r * .3, -r * .8, -r * .35, -r * .3, 0, 0); x.fillStyle = f; x.fill(); x.strokeStyle = s; x.lineWidth = 2; x.stroke(); x.restore(); } x.restore(); }
function wrap(x, t, y, maxW, lh) {
  const put = (s, yy) => { x.save(); x.lineJoin = 'round'; x.lineWidth = 10; x.strokeStyle = '#fffaf0'; x.strokeText(s, W / 2, yy); x.restore(); x.fillText(s, W / 2, yy); }; // cream halo behind every letter = highlighted, crisp text
  let r = ''; for (const s of t.split(' ')) { const n = r ? r + ' ' + s : s; if (x.measureText(n).width > maxW) { put(r, y); y += lh; r = s; } else r = n; } put(r, y); return y + lh;
}
function drawMap(x, G) {
  const X = 120, Y = 470, w = 784, h = 520; let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  x.save(); rr(x, X, Y, w, h, 30); x.clip(); x.fillStyle = '#efe7cf'; x.fillRect(X, Y, w, h);
  for (let i = 0; i < 30; i++) { x.fillStyle = i % 3 ? '#e4dcc0' : '#d5e2ba'; x.fillRect(X + r() * w, Y + r() * h, 50 + r() * 110, 40 + r() * 90); }
  x.strokeStyle = 'rgba(150,120,60,.16)'; x.lineWidth = 2; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(X + i * 88, Y); x.lineTo(X + i * 88, Y + h); x.moveTo(X, Y + i * 58); x.lineTo(X + w, Y + i * 58); x.stroke(); }
  x.lineCap = 'round'; x.beginPath(); x.moveTo(X - 20, Y + 130); x.bezierCurveTo(X + 260, Y + 20, X + 380, Y + 340, X + w + 20, Y + 240); x.strokeStyle = '#a3ced8'; x.lineWidth = 58; x.stroke(); x.strokeStyle = '#c9e5ec'; x.lineWidth = 32; x.stroke();
  const roads = [[[X, Y + 430], [X + 260, Y + 360], [X + 430, Y + 480], [X + w, Y + 390]], [[X + 130, Y + h], [X + 230, Y + 300], [X + 480, Y + 250], [X + 660, Y]], [[X + 60, Y + 10], [X + 300, Y + 200], [X + 520, Y + 320], [X + w, Y + h]]];
  [[1, '#b99b5a', 26, 20], [0, '', 0, 0]].slice(0, 1);
  roads.forEach((p, i) => { x.beginPath(); x.moveTo(...p[0]); x.bezierCurveTo(...p[1], ...p[2], ...p[3]); x.strokeStyle = '#b99b5a'; x.lineWidth = i ? 22 : 28; x.stroke(); x.strokeStyle = i ? '#fffaf0' : '#f2cf72'; x.lineWidth = i ? 14 : 20; x.stroke(); });
  const px = X + 410, py = Y + 300; [95, 62, 34].forEach((q, i) => { x.beginPath(); x.arc(px, py + 38, q, 0, 7); x.fillStyle = `rgba(138,26,46,${.07 + i * .07})`; x.fill(); });
  x.fillStyle = '#8a1a2e'; x.strokeStyle = '#f3d98b'; x.lineWidth = 7; x.beginPath(); x.moveTo(px, py + 40); x.bezierCurveTo(px - 74, py - 30, px - 54, py - 104, px, py - 104); x.bezierCurveTo(px + 54, py - 104, px + 74, py - 30, px, py + 40); x.fill(); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.arc(px, py - 54, 18, 0, 7); x.fill();
  x.fillStyle = '#6b0f1f'; x.beginPath(); const cx = X + w - 78, cy = Y + 78; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, l = k % 2 ? 16 : 42; x.lineTo(cx + Math.sin(a) * l, cy - Math.cos(a) * l); x.lineTo(cx + Math.sin(a + Math.PI / 8) * 9, cy - Math.cos(a + Math.PI / 8) * 9); } x.fill();
  x.font = '700 24px "Cormorant Garamond"'; x.fillStyle = '#6b0f1f'; x.textAlign = 'center'; x.fillText('N', cx, cy - 52);
  x.restore(); x.strokeStyle = G; x.lineWidth = 8; rr(x, X, Y, w, h, 30); x.stroke();
  x.fillStyle = '#6b0f1f'; x.font = 'italic 500 46px "Cormorant Garamond"'; x.fillText('Guddigudem · Gopalapuram', W / 2, 1062);
  rr(x, 250, 1100, 524, 90, 45); x.fillStyle = '#8a1a2e'; x.fill(); x.strokeStyle = G; x.lineWidth = 4; x.stroke();
  x.fillStyle = '#f6e2a8'; x.font = '700 38px "Cormorant Garamond"'; x.fillText('TAP FOR GOOGLE MAPS', W / 2, 1157);
}
const SC = 1.5; // card texture is painted at 1.5x (1536 x 2010) so the text stays sharp on retina / phone screens
function drawCard(d) {
  return canvasTex(W * SC, H * SC, (x) => {
    x.scale(SC, SC);
    const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#fffaf0'); g.addColorStop(.5, '#f6e9cd'); g.addColorStop(1, '#e8d2a3'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(120,90,40,${r() * .05})`; x.fillRect(r() * W, r() * H, 2, 2); }
    const G = x.createLinearGradient(0, 0, W, H); ['#8a6418', '#f3d98b', '#b8892b', '#fbe9a8', '#8a6418'].forEach((c, i) => G.addColorStop(i / 4, c));
    x.globalAlpha = .07; lotus(x, W / 2, H / 2 + 40, 430, 16, '#b8892b', '#8a1a2e'); lotus(x, W / 2, H / 2 + 40, 290, 12, '#b8892b', '#8a1a2e'); x.globalAlpha = 1;
    x.strokeStyle = G; x.lineWidth = 14; x.strokeRect(30, 30, W - 60, H - 60); x.lineWidth = 3; x.strokeRect(62, 62, W - 124, H - 124); x.setLineDash([2, 12]); x.lineWidth = 5; x.lineCap = 'round'; x.strokeRect(80, 80, W - 160, H - 160); x.setLineDash([]);
    const corner = (cx, cy, sx, sy) => { x.save(); x.translate(cx, cy); x.scale(sx, sy); x.strokeStyle = G; x.lineWidth = 5; x.beginPath(); x.moveTo(0, 150); x.bezierCurveTo(0, 70, 70, 0, 150, 0); x.stroke(); x.beginPath(); x.moveTo(0, 100); x.bezierCurveTo(10, 40, 40, 10, 100, 0); x.stroke(); lotus(x, 50, 50, 36, 8, '#e6c36f', '#8a6418'); x.restore(); };
    corner(70, 70, 1, 1); corner(W - 70, 70, -1, 1); corner(70, H - 70, 1, -1); corner(W - 70, H - 70, -1, -1);
    lotus(x, W / 2, 175, 70, 10, '#8a1a2e', G); x.fillStyle = G; x.beginPath(); x.arc(W / 2, 175, 12, 0, 7); x.fill();
    x.textAlign = 'center'; x.fillStyle = '#8a1a2e'; x.font = 'italic 500 46px "Cormorant Garamond"'; x.fillText(d.eyebrow, W / 2, 280);
    x.shadowColor = 'rgba(184,137,43,.7)'; x.shadowBlur = 16; x.fillStyle = '#6b0f1f'; x.font = '400 112px "Great Vibes"'; x.fillText(d.title, W / 2, 405); x.shadowBlur = 0;
    x.strokeStyle = G; x.lineWidth = 3; x.beginPath(); x.moveTo(220, 455); x.lineTo(W / 2 - 30, 455); x.moveTo(W / 2 + 30, 455); x.lineTo(W - 220, 455); x.stroke(); x.fillStyle = G; x.beginPath(); x.moveTo(W / 2, 438); x.lineTo(W / 2 + 16, 455); x.lineTo(W / 2, 472); x.lineTo(W / 2 - 16, 455); x.fill();
    if (d.map) drawMap(x, G);
    else {
      x.save(); rr(x, 110, 505, W - 220, 565, 34); x.fillStyle = 'rgba(255,252,240,.8)'; x.fill(); x.strokeStyle = G; x.lineWidth = 4; x.stroke(); x.restore(); // plaque so the text stands out from the mandala
      let y = 590; d.lines.forEach((l) => { const sm = l.length < 4; x.font = sm ? '400 92px "Great Vibes"' : '700 62px "Cormorant Garamond"'; x.fillStyle = sm ? '#8a1a2e' : '#3a0812'; y = wrap(x, l, y, 800, 72) + (sm ? 6 : 22); });
      x.fillStyle = '#8a1a2e'; x.font = '400 78px "Great Vibes"'; x.fillText('With love & blessings', W / 2, H - 150);
    }
  });
}
function useCards() {
  const [t, set] = useState(null);
  useEffect(() => {
    let ok = true;
    Promise.all(['500 40px "Cormorant Garamond"', 'italic 500 40px "Cormorant Garamond"', '700 40px "Cormorant Garamond"', '400 40px "Great Vibes"'].map((f) => document.fonts.load(f)))
      .catch(() => {}).then(() => ok && (set(CARDS.map(drawCard)), (S.ready = true)));
    return () => { ok = false; };
  }, []);
  return t;
}

/* ---------- blessed turmeric rice (akshintalu) falling top to bottom ---------- */
function Rice({ lite }) {
  const n = lite ? 110 : 240, ref = useRef(), prev = useRef(0), boost = useRef(1), dm = useMemo(() => new THREE.Object3D(), []);
  const d = useMemo(() => { const pal = ['#f2b21c', '#e8a317', '#ffd45a', '#fff1c9']; return Array.from({ length: n }, () => ({ x: (Math.random() - .5) * 13, y: Math.random() * 13 - 6, z: Math.random() * 9 - 4, v: .45 + Math.random() * .8, sw: Math.random() * 6.28, sa: .15 + Math.random() * .3, s: .7 + Math.random() * .7, r: [Math.random() * 6, Math.random() * 6], sp: [Math.random() * 2 - 1, Math.random() * 2 - 1], c: pal[(Math.random() * 4) | 0] })); }, [n]);
  useEffect(() => { const c = new THREE.Color(); d.forEach((g, i) => ref.current.setColorAt(i, c.set(g.c))); ref.current.instanceColor.needsUpdate = true; }, [d]);
  useFrame((st, dt) => {
    dt = Math.min(dt, .05); const t = st.clock.elapsedTime, p = S.p, vel = Math.abs(p - prev.current) / Math.max(dt, .001); prev.current = p;
    boost.current = damp(boost.current, 1 + Math.min(vel * 25, 2.5), 3, dt); // falls faster while scrolling
    const m = ref.current.material; m.opacity = ss(p, .3, .4); ref.current.visible = m.opacity > .01;
    d.forEach((g, i) => {
      g.y -= g.v * dt * boost.current; if (g.y < -6) { g.y = 7; g.x = (Math.random() - .5) * 13; }
      dm.position.set(g.x + Math.sin(t * .8 + g.sw) * g.sa, g.y, g.z); dm.rotation.set(g.r[0] + t * g.sp[0], 0, g.r[1] + t * g.sp[1]);
      dm.scale.set(.035 * g.s, .09 * g.s, .035 * g.s); dm.updateMatrix(); ref.current.setMatrixAt(i, dm.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[null, null, n]} frustumCulled={false}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial transparent roughness={.55} emissive="#b86e00" emissiveIntensity={.35} /></instancedMesh>;
}

/* ---------- hint: a realistic 3D hand shows the 3 gestures in turn: 1) TAP a card to open it, 2) SWIPE sideways to spin the cards, 3) SWIPE UP to scroll ---------- */
const G = 2.7, LEAD = .5, HAND_S = 1.2; // seconds per gesture, intro, hand size
const kf = (u, k) => { if (u <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (u <= k[i][0]) { const t = (u - k[i - 1][0]) / (k[i][0] - k[i - 1][0]); return lerp(k[i - 1][1], k[i][1], t * t * (3 - 2 * t)); } return k[k.length - 1][1]; };
const REST = [0, -.3, .6]; // where the hand waits between gestures (x, y, height above the card)
const GEST = [
  { x: [[0, 0], [1, 0]], y: [[0, REST[1]], [.3, 0], [.7, 0], [1, REST[1]]], z: [[0, REST[2]], [.3, .28], [.42, 0], [.58, 0], [.7, .28], [.8, .28], [1, REST[2]]], roll: .2 },                       // tap
  { x: [[0, 0], [.22, .62], [.34, .62], [.72, -.62], [.86, -.62], [1, 0]], y: [[0, REST[1]], [.22, 0], [.8, 0], [1, REST[1]]], z: [[0, REST[2]], [.2, .25], [.32, 0], [.74, 0], [.84, .3], [1, REST[2]]], roll: .34, x0: .62 },   // swipe sideways
  { x: [[0, 0], [1, 0]], y: [[0, REST[1]], [.2, -.55], [.34, -.55], [.72, .5], [.86, .5], [1, REST[1]]], z: [[0, REST[2]], [.2, .25], [.32, 0], [.74, 0], [.84, .3], [1, REST[2]]], roll: .16, y0: -.55 },              // swipe up
];
function TapHint() {
  const g = useRef(), wrap = useRef(), arc = useRef(), shadow = useRef(), glow = useRef(), trail = useRef(), rings = useRef([]), bubs = useRef([]), t0 = useRef(performance.now());
  const st = useRef({ roll: .2, tilt: .75, prevC: 0, ev: { t: -9, x: 0, y: 0, big: false } }), rig = useMemo(() => getHand(), []);
  const PX = 0, PY = .12, PZ = .095; // resting touch point on the card face
  const tex = useMemo(() => ({
    ring: canvasTex(256, 256, (x) => { const q = x.createRadialGradient(128, 128, 60, 128, 128, 126); q.addColorStop(0, 'rgba(255,225,150,0)'); q.addColorStop(.62, 'rgba(255,215,120,.35)'); q.addColorStop(.86, 'rgba(214,160,52,.95)'); q.addColorStop(.93, 'rgba(255,250,232,.95)'); q.addColorStop(1, 'rgba(255,230,160,0)'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); }),
    bub: canvasTex(128, 128, (x) => { const q = x.createRadialGradient(64, 64, 8, 64, 64, 60); q.addColorStop(0, 'rgba(255,255,255,.05)'); q.addColorStop(.72, 'rgba(255,255,255,.3)'); q.addColorStop(.9, 'rgba(214,160,52,.9)'); q.addColorStop(.96, 'rgba(255,250,232,.9)'); q.addColorStop(1, 'rgba(255,230,160,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(42, 40, 15, 8, -.7, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(90, 92, 6, 0, 7); x.fill(); }),
    glow: radial('rgba(255,205,110,.75)', 'rgba(255,205,110,0)'),
    shadow: radial('rgba(40,10,0,.55)', 'rgba(40,10,0,0)'),
    trail: canvasTex(256, 64, (x) => { const h = x.createLinearGradient(0, 0, 256, 0); h.addColorStop(0, 'rgba(255,214,120,0)'); h.addColorStop(.75, 'rgba(255,214,120,.55)'); h.addColorStop(1, 'rgba(255,246,214,1)'); x.fillStyle = h; x.fillRect(0, 0, 256, 64); x.globalCompositeOperation = 'destination-in'; const v = x.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(.5, 'rgba(0,0,0,1)'); v.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = v; x.fillRect(0, 0, 256, 64); }),
  }), []);
  const arcMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#f1c24f', transparent: true, depthWrite: false, toneMapped: false }), []);
  const bd = useMemo(() => Array.from({ length: 7 }, (_, i) => ({ dx: (i - 3) * .16 + (i % 2 ? .05 : -.05), up: .55 + (i % 3) * .22, s: .13 + (i % 4) * .045, de: i * .09, ph: i * 1.7 })), []);
  useEffect(() => {
    g.current.traverse((o) => { o.raycast = () => {}; }); // the hint never blocks the tap
    return () => { S.hintPress = 0; Object.values(tex).forEach((t) => t.dispose()); arcMat.dispose(); }; // the hand itself is cached and reused, not disposed
  }, [tex, arcMat]);

  useFrame((_, dt) => {
    dt = Math.min(dt, .05); const s = st.current, a = (performance.now() - t0.current) / 1000, intro = ss(a, 0, .5), outro = 1 - ss(a, HINT_MS / 1000 - .4, HINT_MS / 1000), vis = Math.min(intro, outro);
    const a2 = Math.max(0, a - LEAD), k = Math.min(2, Math.floor(a2 / G)), u = clamp((a2 - k * G) / G, 0, 1), gs = GEST[k];
    const x = kf(u, gs.x), y = kf(u, gs.y), z = kf(u, gs.z), c = 1 - ss(z, 0, .1); // c = 1 while the fingertip is on the card
    // finger pose: index points (and flexes a touch when it presses), the other fingers are curled, thumb tucked
    poseHand(rig, { index: .1 + .16 * c * (k === 0 ? 1 : .3) + .1 * (1 - c), middle: .96, ring: 1, pinky: 1, thumb: .82, wx: .1 - .2 * c, wz: (k === 1 ? -.05 : 0) * c });
    s.roll = damp(s.roll, gs.roll, 6, dt); s.tilt = damp(s.tilt, .6 + .2 * (1 - c), 8, dt);
    const tp = tipPosition(rig); rig.holder.position.set(-tp.x, -tp.y, -tp.z); // fingertip sits exactly on the touch point
    const tx = PX + x, ty = PY + y, tz = PZ + z;
    wrap.current.position.set(tx, ty, tz); wrap.current.rotation.set(-s.tilt, 0, s.roll, 'ZXY'); wrap.current.scale.setScalar(Math.max(.001, vis) * HAND_S);
    // contact: a ripple starts the moment the fingertip lands
    if (c > .5 && s.prevC <= .5) s.ev = { t: a, x: tx, y: ty, big: k === 0 };
    s.prevC = c; const ev = s.ev; S.hintPress = k === 0 ? c * vis : 0;
    // tap arc (tap gesture only)
    const ak = k === 0 ? ss(u, .12, .26) * (1 - ss(u, .76, .9)) : 0, press = k === 0 ? c : 0;
    arc.current.position.set(tx, ty + .02, PZ + .03); arc.current.scale.setScalar(.85 + .3 * press + .06 * Math.sin(a * 6)); arc.current.material.opacity = (.5 + .5 * press) * ak * vis;
    // soft shadow of the hand on the card: tighter and darker when close
    const dir = [-Math.sin(s.roll), Math.cos(s.roll)], hh = 1 + z * 1.6;
    shadow.current.position.set(tx - dir[0] * .5 + .07 * hh, ty - dir[1] * .5 - .05 * hh, PZ - .017); shadow.current.rotation.z = s.roll; shadow.current.scale.set(.6 * hh, 1.15 * hh, 1);
    shadow.current.material.opacity = .42 * (1 - ss(z, 0, .6)) * vis;
    glow.current.position.set(tx, ty, PZ - .01); glow.current.material.opacity = (.1 * (1 - ss(z, .1, .4)) + .7 * c) * vis; glow.current.scale.setScalar(.9 + .5 * c);
    // swipe trail: a golden streak from where the finger landed to where it is now
    const swipe = k > 0, tr = swipe ? ss(u, gs.x0 ? .26 : .22, .36) * (1 - ss(u, .74, .92)) : 0, horiz = k === 1;
    const len = horiz ? Math.abs(x - gs.x0) : Math.abs(y - gs.y0), mid = horiz ? [(x + gs.x0) / 2, y] : [x, (y + gs.y0) / 2];
    trail.current.visible = tr > .01 && len > .02; trail.current.position.set(PX + mid[0], PY + mid[1], PZ - .012); trail.current.rotation.z = horiz ? Math.PI : Math.PI / 2; trail.current.scale.set(Math.max(.001, len), .2, 1); trail.current.material.opacity = tr * vis;
    rings.current.forEach((r, i) => { const age = a - ev.t - .02 - i * .24, ph = ((age % 9) + 9) % 9, life = 1.35, on = age >= 0 && ph < life && vis > .05 && (ev.big || i === 0); r.visible = on; if (!on) return; const w = ph / life; r.position.set(ev.x, ev.y, PZ - .005); r.scale.setScalar((.2 + 1.6 * (1 - (1 - w) ** 2)) * (ev.big ? 1 : .55)); r.material.opacity = (1 - w) ** 1.5 * .95; });
    bubs.current.forEach((b, i) => { const d = bd[i], age = a - ev.t - .02 - d.de, life = 1.5, on = ev.big && age >= 0 && age < life && vis > .05; b.visible = on; if (!on) return; const ph = age; b.position.set(ev.x + d.dx * ph * 1.4 + Math.sin(ph * 5 + d.ph) * .04, ev.y + d.up * ph * .75 + .12 * ph * ph, PZ + .03); b.scale.setScalar(d.s * ss(ph, 0, .22) * (1 + .1 * Math.sin(ph * 9 + d.ph))); b.material.opacity = (1 - ss(ph, .85, life)) * vis; });
  });

  return (
    <group ref={g}>
      <group ref={wrap}><primitive object={rig.holder} dispose={null} /></group>
      <mesh ref={arc} rotation-z={-.13} material={arcMat} renderOrder={12}><torusGeometry args={[.27, .024, 12, 48, 3.4]} /></mesh>
      <mesh ref={shadow} renderOrder={9}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex.shadow} transparent depthWrite={false} toneMapped={false} /></mesh>
      <mesh ref={glow} renderOrder={10}><planeGeometry args={[1.3, 1.3]} /><meshBasicMaterial map={tex.glow} transparent depthWrite={false} toneMapped={false} /></mesh>
      <mesh ref={trail} renderOrder={10} visible={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex.trail} transparent depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} /></mesh>
      {[0, 1].map((i) => <mesh key={i} ref={(m) => (rings.current[i] = m)} renderOrder={11} visible={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={tex.ring} transparent depthWrite={false} toneMapped={false} /></mesh>)}
      {bd.map((d, i) => <sprite key={i} ref={(m) => (bubs.current[i] = m)} renderOrder={12} visible={false}><spriteMaterial map={tex.bub} transparent depthWrite={false} toneMapped={false} /></sprite>)}
    </group>
  );
}

/* ---------- 3D world ---------- */
function World({ lite }) {
  const cover = useTexture('/assets/cover.jpg'), couple = useTexture('/assets/couple.png'), vina = useTexture('/assets/vinayaka.png');
  [cover, couple, vina].forEach(srgb);
  const VW = .92, VH = VW * (vina.image.height / vina.image.width);
  const cards = useCards();
  const { gl } = useThree();
  const r = useRef({}), cardRefs = useRef([]), ang = useRef(0), P = useRef(0), ot = useRef(0);
  const [hint, setHint] = useState(false), hintSt = useRef('wait'), hintRef = useRef(), hintTm = useRef(), hintT0 = useRef(0); // 'wait' -> 'on' (max 4 s) -> 'done' (never shown again)
  const endHint = () => { clearTimeout(hintTm.current); if (hintSt.current !== 'on') return; hintSt.current = 'done'; S.hintOn = false; S.hintPress = 0; setHint(false); }; // unmounts the hand completely
  useEffect(() => () => { clearTimeout(hintTm.current); S.hintOn = false; S.hintPress = 0; }, []);
  const frame = useMemo(() => { const w = CW + .16, h = CH + .16, q = .12, s = new THREE.Shape(); s.moveTo(-w / 2 + q, -h / 2); s.lineTo(w / 2 - q, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + q); s.lineTo(w / 2, h / 2 - q); s.quadraticCurveTo(w / 2, h / 2, w / 2 - q, h / 2); s.lineTo(-w / 2 + q, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - q); s.lineTo(-w / 2, -h / 2 + q); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + q, -h / 2); const g = new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -.04); return g; }, []);

  const m = useMemo(() => {
    const inner = canvasTex(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#7a1224'); g.addColorStop(1, '#3a0812'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#d9ac4a'; x.lineWidth = 6; x.strokeRect(12, 12, 232, 232); });
    const back = new THREE.MeshStandardMaterial({ map: inner, roughness: .6, transparent: true });
    const edge = new THREE.MeshStandardMaterial({ color: '#d9ac4a', metalness: .8, roughness: .35, transparent: true });
    const rt = ropeTex(), C = new THREE.MeshBasicMaterial({ map: cover, transparent: true, toneMapped: false }); // unlit + no tone mapping: the photo is shown exactly as in the file
    const rope = new THREE.MeshStandardMaterial({ map: rt, bumpMap: rt, bumpScale: 3, metalness: .45, roughness: .4, emissive: '#ffffff', emissiveMap: rt, emissiveIntensity: .28, transparent: true, side: THREE.DoubleSide });
    const sh = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .3, depthWrite: false });
    const disc = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true });
    return { C, rope, sh, disc, back, edge, glow: radial('rgba(255,200,110,.55)', 'rgba(255,200,110,0)'), bg: radial('#5a0d1d', '#14030a') };
  }, [cover]);

  useEffect(() => { // horizontal drag rotates the orbit; holding pauses auto-advance
    const el = gl.domElement; el.style.touchAction = 'pan-y'; let x0 = null;
    const dn = (e) => { x0 = e.clientX; S.holding = true; S.user = S.last = performance.now(); };
    const up = () => { if (x0 != null) S.drag = Math.round(S.drag / STEP) * STEP; x0 = null; S.holding = false; S.user = performance.now(); };
    const mv = (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = e.clientX; if (S.p > T.orbit[0] - .02 && S.p < T.fade[0] && S.sel < 0) { S.drag -= dx * .006; S.user = S.last = performance.now(); } };
    el.addEventListener('pointerdown', dn); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    return () => { el.removeEventListener('pointerdown', dn); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
  }, [gl]);

  useFrame((st, dt) => {
    dt = Math.min(dt, .05); const t = st.clock.elapsedTime, cam = st.camera, ref = r.current;
    P.current = damp(P.current, S.p, 5, dt); const p = P.current;
    const open = ss(p, ...T.open), bloom = ss(p, ...T.bloom), fade = 1 - ss(p, .22, .34);
    cam.fov = lerp(36, 42, bloom); cam.updateProjectionMatrix();
    const tz = lerp(9.6, 9, bloom), asp = st.size.width / st.size.height, k = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * asp, R = lerp(2.5, 3.1, ss(asp, .6, 1.2));
    cam.position.x = damp(cam.position.x, st.pointer.x * .35, 3, dt); cam.position.y = damp(cam.position.y, lerp(0, 5.2, bloom) + st.pointer.y * .15, 3, dt); cam.position.z = tz; cam.lookAt(0, lerp(0, .3, bloom), 0);

    const cv = ref.cover, fit = Math.min(1.1, (k * tz * .88) / CVW);
    cv.visible = fade > .01; cv.scale.setScalar(fit); cv.position.y = Math.sin(t * .8) * .06; cv.position.z = -.6 * ss(p, .2, .34); cv.rotation.y = (Math.sin(t * .5) * .05 + st.pointer.x * .08) * (1 - bloom); // the cover is never cut: it just settles back as the cards come out
    [m.C, m.back, m.edge].forEach((x) => (x.opacity = fade));
    TH.open = open; m.rope.opacity = 1 - ss(open, .9, 1); m.sh.opacity = .3 * (1 - .6 * ss(open, 0, .3)) * (1 - ss(open, .9, 1)); ref.disc.visible = open < .995;
    const hw = (k * tz) / 2 / fit, hh = (Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * tz) / fit; // pointer in cover space, for the thread touch response
    TH.pw = damp(TH.pw, st.pointer.lengthSq() > 0 ? 1 : 0, 3, dt); TH.px = damp(TH.px, st.pointer.x * hw, 8, dt); TH.py = damp(TH.py, st.pointer.y * hh, 8, dt);

    // Vinayaka blessing at the top of the circle: fades/rises in with the cards, always faces the camera
    const vn = ref.vina, ve = ss(p, .26, .4); vn.visible = ve > .01; vn.quaternion.copy(cam.quaternion); vn.position.set(0, VY + (1 - ve) * -.5, -R * .6); vn.scale.setScalar(.6 + .4 * ve + Math.sin(t * .9) * .008); vn.children[1].material.opacity = ve; vn.children[0].material.opacity = ve * .9;
    // couple medallion: centre of the circle (and centre of a mobile screen)
    const md = ref.med; md.visible = bloom > .01; md.position.set(0, lerp(0, .5 + LIFT, bloom), lerp(-.3, 0, bloom)); md.scale.setScalar(Math.max(.001, bloom * .88));
    md.rotation.y = t * .55 + ang.current * .5; md.rotation.x = Math.sin(t * .6) * .08;

    // orbit angle: scroll + drag/auto offset, soft magnet to nearest card when idle
    const oT = clamp((S.p - T.orbit[0]) / (T.orbit[1] - T.orbit[0]), 0, 1);
    const raw = oT * (N - 1) * STEP + S.drag, idle = (performance.now() - S.last) / 1000, near = Math.round(raw / STEP) * STEP, mg = ss(idle, .18, .7);
    const hold = S.hintOn ? Math.round(ang.current / (Math.PI * 2)) * Math.PI * 2 : null; // while the hand is showing, card 1 is held in front so the hint is always seen
    ang.current = damp(ang.current, hold ?? raw + (near - raw) * mg, 4.5, dt); S.active = ((Math.round(ang.current / STEP) % N) + N) % N;
    const cs = Math.min(1, (k * (tz - R) * .85) / CW);
    ref.ring.position.y = LIFT; ref.ring.visible = bloom > .01; ot.current = damp(ot.current, S.sel >= 0 ? 1 : 0, 4, dt); ref.ring.scale.setScalar(lerp(1, .8, ot.current));
    // phones are narrow: pull the side cards in so they peek out faintly at the screen edges instead of sitting off-screen
    const xk = Math.min(1, (.76 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * asp * tz * 1.13) / R);
    // the hand starts as soon as the cards are out, whatever the scroll did meanwhile
    if (hintSt.current === 'wait' && cards && S.ready && S.sel < 0 && S.p > T.orbit[0] - .005) { hintSt.current = 'on'; hintT0.current = performance.now(); S.hintOn = true; setHint(true); hintTm.current = setTimeout(endHint, HINT_MS); }
    if (hintSt.current === 'on' && S.holding && S.user > hintT0.current + 50) endHint();
    cardRefs.current.forEach((g, i) => {
      const a = i * STEP - ang.current, f = (Math.cos(a) + 1) / 2, e = ss(p, T.bloom[0] + i * .02, T.bloom[1]), rr = R * e, side = 1 - f; // each card slides out from behind the cover, one after another
      // the card in front is unchanged; the others turn a little towards the viewer, rise slightly above the couple medallion and are drawn very light
      g.position.set(Math.sin(a) * rr * xk, Math.sin(t * .9 + i * 1.3) * .05 + .75 * side * side * e, Math.cos(a) * rr - .5 * (1 - e));
      g.rotation.set(-.42 * e, Math.sin(a) * .85, 0, 'YXZ'); g.scale.setScalar(Math.max(.001, (.5 + .5 * f ** 3) * e * cs * CARD_K * CARD_S[i] * (i === 0 ? 1 - .03 * S.hintPress : 1)));
      const op = lerp(SIDE_A, 1, ss(f, .8, .99)), full = op > .995;
      if (!g.userData.m) { g.userData.m = []; g.traverse((o) => o.isMesh && g.userData.m.push(o.material)); }
      g.userData.m.forEach((mt) => { mt.opacity = op; mt.transparent = !full; mt.depthWrite = full; });
      if (i === 0 && hintRef.current) { const h = hintRef.current; h.position.copy(g.position); h.rotation.copy(g.rotation); h.scale.copy(g.scale); h.visible = f > .6; } // the hand rides on the first card
    });
  });

  const tap = (i) => (e) => { e.stopPropagation(); if (e.delta > 6) return; endHint(); S.openCard(i); };
  const gold = <meshPhysicalMaterial color="#e2b650" emissive="#4a3208" emissiveIntensity={.7} metalness={1} roughness={.22} clearcoat={.6} />;
  const face = (tx) => <meshBasicMaterial map={tx} toneMapped={false} />; // no bump / glow / clearcoat on the text
  return (
    <>
      <mesh position={[0, 0, -14]}><planeGeometry args={[80, 50]} /><meshBasicMaterial map={m.bg} toneMapped={false} /></mesh>
      <Rice lite={lite} />
      <Sparkles count={lite ? 30 : 70} scale={[16, 9, 10]} size={4} speed={.35} opacity={.8} color="#ffd88a" />
      <group ref={(g) => (r.current.cover = g)}>
        <mesh renderOrder={0} material={[m.edge, m.edge, m.edge, m.edge, m.C, m.back]}><boxGeometry args={[CVW, CVH, .06]} /></mesh>
        <mesh ref={(g) => (r.current.disc = g)} renderOrder={1} position={[0, DISC_Y, .6]} material={m.disc}><circleGeometry args={[DISC_R, 48]} /></mesh>
        <Strand L={3.1} rad={.065} ro={.4} build={B.hl} mat={m.rope} sh={m.sh} />
        <Strand L={3.1} rad={.065} ro={.4} build={B.hr} mat={m.rope} sh={m.sh} />
        <Strand L={1.32} rad={.05} ro={.5} build={B.loopL} mat={m.rope} sh={m.sh} />
        <Strand L={1.32} rad={.05} ro={.5} build={B.loopR} mat={m.rope} sh={m.sh} />
        <Strand L={.55} rad={.048} ro={.5} build={B.tailL} mat={m.rope} sh={m.sh} />
        <Strand L={.55} rad={.048} ro={.5} build={B.tailR} mat={m.rope} sh={m.sh} />
        <Strand L={.24} rad={.07} ro={.6} build={B.wrap} mat={m.rope} sh={m.sh} />
        <Strand L={2.99} rad={.06} ro={2} build={B.vu} mat={m.rope} sh={m.sh} />
        <Strand L={1.13} rad={.06} ro={2} build={B.vd} mat={m.rope} sh={m.sh} />
      </group>
      <group ref={(g) => (r.current.vina = g)}>
        <mesh position={[0, 0, -.05]}><planeGeometry args={[VW * 2.1, VW * 2.1]} /><meshBasicMaterial map={m.glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
        <mesh><planeGeometry args={[VW, VH]} /><meshBasicMaterial map={vina} transparent alphaTest={.04} depthWrite={false} toneMapped={false} /></mesh>
      </group>
      <group ref={(g) => (r.current.med = g)}>
        <mesh position={[0, 0, -.5]}><planeGeometry args={[6, 6]} /><meshBasicMaterial map={m.glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
        <mesh><torusGeometry args={[1, .09, 24, 96]} />{gold}</mesh>
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[.98, .98, .07, 64]} />{gold}</mesh>
        <mesh position-z={.04}><circleGeometry args={[.97, 64]} /><meshBasicMaterial map={couple} toneMapped={false} /></mesh>
        <mesh position-z={-.04} rotation-y={Math.PI}><circleGeometry args={[.97, 64]} /><meshBasicMaterial map={couple} toneMapped={false} /></mesh>
      </group>
      <group ref={(g) => (r.current.ring = g)}>
        {cards && CARDS.map((d, i) => (
          <group key={i} ref={(g) => (cardRefs.current[i] = g)} onClick={tap(i)} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
            <mesh geometry={frame}>{gold}</mesh>
            <mesh position-z={.078}><planeGeometry args={[CW, CH]} />{face(cards[i])}</mesh>
            <mesh position-z={-.078} rotation-y={Math.PI}><planeGeometry args={[CW, CH]} />{face(cards[i])}</mesh>
          </group>
        ))}
        {hint && <group ref={hintRef}><TapHint /></group>}
      </group>
    </>
  );
}

export default function Scene({ lite }) {
  return (
    <>
      <ambientLight intensity={.55} /><directionalLight position={[3, 6, 8]} intensity={1.3} color="#fff0d0" />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={4} color="#ffe2a8" position={[0, 5, 5]} scale={[10, 3, 1]} />
        <Lightformer form="rect" intensity={2.5} color="#ffb070" position={[-6, 0, 3]} scale={[3, 8, 1]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[5, 2, -4]} scale={4} />
      </Environment>
      <World lite={lite} />
      {!lite && (<EffectComposer multisampling={4}><Bloom mipmapBlur luminanceThreshold={.95} intensity={.35} /><Vignette offset={.3} darkness={.7} /></EffectComposer>)}
    </>
  );
}
