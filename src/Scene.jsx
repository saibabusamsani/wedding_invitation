import { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture, Environment, Lightformer, Sparkles } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { S, N, T, STEP } from './store';
import { CARDS, MAP_URL } from './config';

const { damp, clamp, lerp, smoothstep: ss } = THREE.MathUtils;
const CW = 1.9, CH = 2.49, CVW = 6, CVH = 4;
const srgb = (t) => ((t.colorSpace = THREE.SRGBColorSpace), (t.anisotropy = 8), t);
const canvasTex = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return srgb(new THREE.CanvasTexture(c)); };
const radial = (a, b) => canvasTex(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 256, 256); });

/* ---------- invitation card textures: ivory paper, gold foil, mandala, corner ornaments ---------- */
const W = 1024, H = 1340;
const rr = (x, X, Y, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); };
function lotus(x, cx, cy, r, n, f, s) { x.save(); x.translate(cx, cy); for (let k = 0; k < n; k++) { x.save(); x.rotate(k * 2 * Math.PI / n); x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(r * .35, -r * .3, r * .3, -r * .8, 0, -r); x.bezierCurveTo(-r * .3, -r * .8, -r * .35, -r * .3, 0, 0); x.fillStyle = f; x.fill(); x.strokeStyle = s; x.lineWidth = 2; x.stroke(); x.restore(); } x.restore(); }
function wrap(x, t, y, maxW, lh) { let r = ''; for (const s of t.split(' ')) { const n = r ? r + ' ' + s : s; if (x.measureText(n).width > maxW) { x.fillText(r, W / 2, y); y += lh; r = s; } else r = n; } x.fillText(r, W / 2, y); return y + lh; }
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
function drawCard(d) {
  return canvasTex(W, H, (x) => {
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
      let y = 585; d.lines.forEach((l) => { const sm = l.length < 4; x.font = sm ? '400 84px "Great Vibes"' : '700 50px "Cormorant Garamond"'; x.fillStyle = sm ? '#b8892b' : '#4a2a1a'; y = wrap(x, l, y, 780, 62) + (sm ? 6 : 30); });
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

/* ---------- 3D world ---------- */
function World({ lite }) {
  const cover = useTexture('/assets/cover.jpg'), couple = useTexture('/assets/couple.png');
  [cover, couple].forEach(srgb);
  const cards = useCards();
  const { gl } = useThree();
  const r = useRef({}), cardRefs = useRef([]), ang = useRef(0), P = useRef(0), ot = useRef(0);
  const frame = useMemo(() => { const w = CW + .16, h = CH + .16, q = .12, s = new THREE.Shape(); s.moveTo(-w / 2 + q, -h / 2); s.lineTo(w / 2 - q, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + q); s.lineTo(w / 2, h / 2 - q); s.quadraticCurveTo(w / 2, h / 2, w / 2 - q, h / 2); s.lineTo(-w / 2 + q, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - q); s.lineTo(-w / 2, -h / 2 + q); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + q, -h / 2); const g = new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -.04); return g; }, []);

  const m = useMemo(() => {
    const half = (o) => { const t = srgb(cover.clone()); t.repeat.set(.5, 1); t.offset.set(o, 0); t.needsUpdate = true; return new THREE.MeshStandardMaterial({ map: t, roughness: .5, transparent: true }); };
    const inner = canvasTex(256, 256, (x) => { const g = x.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#7a1224'); g.addColorStop(1, '#3a0812'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#d9ac4a'; x.lineWidth = 6; x.strokeRect(12, 12, 232, 232); });
    const back = new THREE.MeshStandardMaterial({ map: inner, roughness: .6, transparent: true });
    const edge = new THREE.MeshStandardMaterial({ color: '#d9ac4a', metalness: .8, roughness: .35, transparent: true });
    return { L: half(0), Rt: half(.5), back, edge, glow: radial('rgba(255,200,110,.55)', 'rgba(255,200,110,0)'), bg: radial('#5a0d1d', '#14030a') };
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
    const open = ss(p, ...T.open), bloom = ss(p, ...T.bloom), fade = 1 - ss(p, .26, .36);
    cam.fov = lerp(36, 42, bloom); cam.updateProjectionMatrix();
    const tz = lerp(9.6, 9, bloom), asp = st.size.width / st.size.height, k = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * asp, R = lerp(2.5, 3.1, ss(asp, .6, 1.2));
    cam.position.x = damp(cam.position.x, st.pointer.x * .35, 3, dt); cam.position.y = damp(cam.position.y, lerp(0, 5.2, bloom) + st.pointer.y * .15, 3, dt); cam.position.z = tz; cam.lookAt(0, lerp(0, .3, bloom), 0);

    const cv = ref.cover, fit = Math.min(1.1, (k * tz * .88) / CVW), th = open * 1.85;
    cv.visible = fade > .01; cv.scale.setScalar(fit); cv.position.y = Math.sin(t * .8) * .06; cv.rotation.y = (Math.sin(t * .5) * .05 + st.pointer.x * .08) * (1 - open);
    ref.dl.rotation.y = th; ref.dr.rotation.y = -th; [m.L, m.Rt, m.back, m.edge].forEach((x) => (x.opacity = fade));

    // couple medallion: centre of the circle (and centre of a mobile screen)
    const md = ref.med; md.visible = bloom > .01; md.position.set(0, lerp(0, .5, bloom), lerp(-.3, 0, bloom)); md.scale.setScalar(Math.max(.001, bloom * .88));
    md.rotation.y = t * .55 + ang.current * .5; md.rotation.x = Math.sin(t * .6) * .08;

    // orbit angle: scroll + drag/auto offset, soft magnet to nearest card when idle
    const oT = clamp((S.p - T.orbit[0]) / (T.orbit[1] - T.orbit[0]), 0, 1);
    const raw = oT * (N - 1) * STEP + S.drag, idle = (performance.now() - S.last) / 1000, near = Math.round(raw / STEP) * STEP, mg = ss(idle, .18, .7);
    ang.current = damp(ang.current, raw + (near - raw) * mg, 4.5, dt); S.active = ((Math.round(ang.current / STEP) % N) + N) % N;
    const cs = Math.min(1, (k * (tz - R) * .85) / CW);
    ref.ring.position.y = 0; ref.ring.visible = bloom > .01; ot.current = damp(ot.current, S.sel >= 0 ? 1 : 0, 4, dt); ref.ring.scale.setScalar(lerp(1, .8, ot.current));
    cardRefs.current.forEach((g, i) => {
      const a = i * STEP - ang.current, f = (Math.cos(a) + 1) / 2, rr = R * bloom;
      g.position.set(Math.sin(a) * rr, Math.sin(t * .9 + i * 1.3) * .05, Math.cos(a) * rr); g.rotation.set(-.42 * bloom, a, 0, 'YXZ'); g.scale.setScalar(Math.max(.001, (.5 + .5 * f ** 3) * bloom * cs));
    });
  });

  const tap = (i) => (e) => { e.stopPropagation(); if (e.delta > 6) return; S.openCard(i); };
  const gold = <meshPhysicalMaterial color="#e2b650" emissive="#4a3208" emissiveIntensity={.7} metalness={1} roughness={.22} clearcoat={.6} />;
  const face = (tx) => <meshPhysicalMaterial map={tx} bumpMap={tx} bumpScale={1.5} emissiveMap={tx} emissive="#ffffff" emissiveIntensity={.4} roughness={.5} clearcoat={.5} clearcoatRoughness={.35} />;
  return (
    <>
      <mesh position={[0, 0, -14]}><planeGeometry args={[80, 50]} /><meshBasicMaterial map={m.bg} toneMapped={false} /></mesh>
      <Rice lite={lite} />
      <Sparkles count={lite ? 30 : 70} scale={[16, 9, 10]} size={4} speed={.35} opacity={.8} color="#ffd88a" />
      <group ref={(g) => (r.current.cover = g)}>
        <group ref={(g) => (r.current.dl = g)} position={[-CVW / 2, 0, 0]}><mesh position={[CVW / 4, 0, 0]} material={[m.edge, m.edge, m.edge, m.edge, m.L, m.back]}><boxGeometry args={[CVW / 2, CVH, .06]} /></mesh></group>
        <group ref={(g) => (r.current.dr = g)} position={[CVW / 2, 0, 0]}><mesh position={[-CVW / 4, 0, 0]} material={[m.edge, m.edge, m.edge, m.edge, m.Rt, m.back]}><boxGeometry args={[CVW / 2, CVH, .06]} /></mesh></group>
      </group>
      <group ref={(g) => (r.current.med = g)}>
        <mesh position={[0, 0, -.5]}><planeGeometry args={[6, 6]} /><meshBasicMaterial map={m.glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></mesh>
        <mesh><torusGeometry args={[1, .09, 24, 96]} />{gold}</mesh>
        <mesh rotation-x={Math.PI / 2}><cylinderGeometry args={[.98, .98, .07, 64]} />{gold}</mesh>
        <mesh position-z={.04}><circleGeometry args={[.97, 64]} /><meshStandardMaterial map={couple} roughness={.4} /></mesh>
        <mesh position-z={-.04} rotation-y={Math.PI}><circleGeometry args={[.97, 64]} /><meshStandardMaterial map={couple} roughness={.4} /></mesh>
      </group>
      <group ref={(g) => (r.current.ring = g)}>
        {cards && CARDS.map((d, i) => (
          <group key={i} ref={(g) => (cardRefs.current[i] = g)} onClick={tap(i)} onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
            <mesh geometry={frame}>{gold}</mesh>
            <mesh position-z={.078}><planeGeometry args={[CW, CH]} />{face(cards[i])}</mesh>
            <mesh position-z={-.078} rotation-y={Math.PI}><planeGeometry args={[CW, CH]} />{face(cards[i])}</mesh>
          </group>
        ))}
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
      {!lite && (<EffectComposer multisampling={0}><Bloom mipmapBlur luminanceThreshold={.95} intensity={.35} /><Vignette offset={.3} darkness={.7} /></EffectComposer>)}
    </>
  );
}
