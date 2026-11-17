import { useEffect, useMemo, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'

/* ------------------------------------------------------------------ *
 * Marigold garland header (thoranam) – concentric half-round fans of
 * marigold / leaf garlands with hanging strands ending in gold balls.
 * Painted once on <canvas> from pre-rendered flower sprites; the strands
 * are separate canvases so they can sway gently.
 * ------------------------------------------------------------------ */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const TAU = Math.PI * 2

/** Layout shared by the painter and by the page (so content can start right under the header). */
export function headerLayout(vw) {
  const n = Math.max(3, Math.ceil(vw / 200)) // number of fans
  const aw = vw / n, R = aw / 2
  const d = clamp(R * 0.17, 9, 22) // flower diameter
  const th = d * 0.92 // ring thickness
  const rings = Math.max(5, Math.round(R / th - 0.4))
  const bandH = clamp(d * 1.25, 13, 28)
  const cy = bandH * 0.55
  const wS = d * 1.15 // strand width
  const ball = wS * 0.6
  const ENDS = [1.35, 1.6, 2.05, 1.6] // strand end, in fan radii below the top line
  const KINDS = ['green', 'orange', 'green', 'twin']
  const strands = []
  for (let a = 0; a <= n; a++) {
    for (let k = 0; k < (a === n ? 1 : 4); k++) {
      const x = a * aw + k * 0.25 * aw
      const cx = (Math.min(a, n - 1) + 0.5) * aw
      const dx = Math.min(R, Math.abs(x - cx))
      const arcY = cy + Math.sqrt(R * R - dx * dx)
      const top = Math.max(0, arcY - 10)
      const end = cy + R * ENDS[k]
      strands.push({ x, top, len: end - top, kind: KINDS[(k + (a % 2) * 2) % 4], cw: Math.ceil(wS + 14), ch: Math.ceil(end - top + ball * 2.4 + 6) })
    }
  }
  const H = Math.ceil(cy + R * 2.05 + ball * 2.4 + 6)
  return { n, aw, R, d, th, rings, bandH, cy, wS, ball, strands, H }
}
export const headerHeight = (vw) => headerLayout(vw).H

/* ------------------------------ sprites ------------------------------ */
const PAL = {
  orange: { dark: '#7c2a00', mid: '#f07a0c', light: '#ffb02e', line: 'rgba(120,45,0,.45)' },
  yellow: { dark: '#a56a00', mid: '#ffc21f', light: '#ffe766', line: 'rgba(140,90,0,.4)' },
}
const spriteCache = {}

function marigoldSprite(pal, seed, S = 96) {
  const rng = seeded(seed), c = document.createElement('canvas'); c.width = c.height = S
  const x = c.getContext('2d'), m = S / 2, R = S * 0.48
  x.fillStyle = pal.dark; x.beginPath(); x.arc(m, m, R * 0.92, 0, TAU); x.fill()
  const K = 7
  for (let k = 0; k < K; k++) {
    const f = k / (K - 1)
    const n = Math.round(17 - 9 * f), dist = R * (0.7 - 0.6 * f), ry = R * (0.31 - 0.15 * f), rx = R * (0.19 - 0.08 * f)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + k * 0.5 + (rng() - 0.5) * 0.3
      x.save(); x.translate(m, m); x.rotate(a - Math.PI / 2)
      const j = (rng() - 0.5) * 0.14 * R
      const g = x.createLinearGradient(0, dist - ry, 0, dist + ry)
      g.addColorStop(0, pal.dark); g.addColorStop(0.45, pal.mid); g.addColorStop(1, pal.light)
      x.fillStyle = g; x.strokeStyle = pal.line; x.lineWidth = S * 0.008
      x.beginPath(); x.ellipse(j * 0.4, dist + j * 0.3, rx, ry, 0, 0, TAU); x.fill(); x.stroke()
      x.restore()
    }
  }
  x.fillStyle = pal.dark; x.beginPath(); x.arc(m, m, R * 0.07, 0, TAU); x.fill()
  return c
}

function tuftSprite(seed, S = 96) {
  const rng = seeded(seed), c = document.createElement('canvas'); c.width = c.height = S
  const x = c.getContext('2d'), m = S / 2, R = S * 0.49
  x.fillStyle = '#0f3a12'; x.beginPath(); x.arc(m, m, R * 0.8, 0, TAU); x.fill()
  for (let ring = 0; ring < 3; ring++) {
    const n = 14 - ring * 3, len = R * (1 - ring * 0.28), wd = R * (0.2 - ring * 0.03)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.45 + (rng() - 0.5) * 0.25
      x.save(); x.translate(m, m); x.rotate(a - Math.PI / 2)
      const L = len * (0.85 + rng() * 0.15)
      const g = x.createLinearGradient(0, 0, 0, L)
      g.addColorStop(0, '#0e3b14'); g.addColorStop(0.55, ['#2f7d27', '#3d8f2f', '#27701f'][(rng() * 3) | 0]); g.addColorStop(1, '#8cca4e')
      x.fillStyle = g; x.strokeStyle = 'rgba(8,40,10,.55)'; x.lineWidth = S * 0.008
      x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(wd * 1.3, L * 0.25, wd * 1.1, L * 0.7, 0, L); x.bezierCurveTo(-wd * 1.1, L * 0.7, -wd * 1.3, L * 0.25, 0, 0)
      x.fill(); x.stroke()
      x.strokeStyle = 'rgba(206,240,150,.6)'; x.lineWidth = S * 0.01; x.beginPath(); x.moveTo(0, L * 0.12); x.lineTo(0, L * 0.9); x.stroke()
      x.restore()
    }
  }
  x.fillStyle = '#1e5a1d'; x.beginPath(); x.arc(m, m, R * 0.09, 0, TAU); x.fill()
  return c
}

function sprites() {
  if (spriteCache.ok) return spriteCache
  spriteCache.orange = [1, 2, 3].map((s) => marigoldSprite(PAL.orange, s))
  spriteCache.yellow = [4, 5, 6].map((s) => marigoldSprite(PAL.yellow, s))
  spriteCache.green = [7, 8, 9].map((s) => tuftSprite(s))
  spriteCache.ok = true
  return spriteCache
}

/* ------------------------------ painting ------------------------------ */
const stamp = (ctx, list, x, y, d, rng) => {
  const img = list[(rng() * list.length) | 0], dd = d * (0.95 + rng() * 0.14)
  ctx.save(); ctx.translate(x, y); ctx.rotate(rng() * TAU); ctx.drawImage(img, -dd / 2, -dd / 2, dd, dd); ctx.restore()
}

function paintArches(canvas, L, vw, dpr) {
  const S = sprites(), rng = seeded(42)
  canvas.width = Math.round(vw * dpr); canvas.height = Math.round(L.H * dpr)
  const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr)
  const order = ['green', 'orange', 'yellow', 'green', 'orange', 'yellow', 'orange', 'green']
  for (let a = 0; a < L.n; a++) {
    const cx = (a + 0.5) * L.aw
    // dark backing with a soft drop shadow so the fan lifts off the page
    ctx.save(); ctx.shadowColor = 'rgba(40,10,0,.45)'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 4
    ctx.fillStyle = '#2b0d00'; ctx.beginPath(); ctx.arc(cx, L.cy, L.R * 0.99, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.restore()
    for (let i = 0; i < L.rings; i++) {
      const r = L.R - L.th * (i + 0.5), kind = order[i % order.length]
      const dd = L.d * (kind === 'green' ? 1.18 : 1.08)
      const steps = Math.ceil((Math.PI * r) / (dd * 0.46))
      ctx.strokeStyle = 'rgba(25,8,0,.6)'; ctx.lineWidth = L.th * 0.95
      ctx.beginPath(); ctx.arc(cx, L.cy, r, 0, Math.PI); ctx.stroke()
      for (let s = 0; s <= steps; s++) {
        const ang = (s / steps) * Math.PI
        const jr = (rng() - 0.5) * L.th * 0.12
        stamp(ctx, S[kind], cx + (r + jr) * Math.cos(ang), L.cy + (r + jr) * Math.sin(ang), dd, rng)
      }
    }
  }
  // top rope across the whole width
  ctx.fillStyle = '#5a0b14'; ctx.fillRect(0, 0, vw, 2)
  ctx.strokeStyle = 'rgba(25,8,0,.55)'; ctx.lineWidth = L.bandH * 0.9; ctx.beginPath(); ctx.moveTo(0, L.cy); ctx.lineTo(vw, L.cy); ctx.stroke()
  const bd = L.bandH * 1.08
  for (let x = -bd / 3, i = 0; x < vw + bd; x += bd * 0.46, i++) stamp(ctx, S[i % 5 === 3 ? 'yellow' : 'orange'], x, L.cy, bd, rng)
}

function paintStrand(canvas, s, L, dpr, seed) {
  const S = sprites(), rng = seeded(seed * 97 + 3)
  canvas.width = Math.round(s.cw * dpr); canvas.height = Math.round(s.ch * dpr)
  const ctx = canvas.getContext('2d'); ctx.scale(dpr, dpr)
  const cx = s.cw / 2, d = L.wS
  // dark core so gaps between blossoms read as depth
  ctx.save(); ctx.shadowColor = 'rgba(40,10,0,.4)'; ctx.shadowBlur = 5; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 3
  ctx.strokeStyle = '#2b0d00'; ctx.lineWidth = d * 0.85; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(cx, 2); ctx.lineTo(cx, s.len); ctx.stroke(); ctx.restore()
  if (s.kind === 'green') {
    for (let y = 4; y <= s.len; y += d * 0.4) stamp(ctx, S.green, cx + (rng() - 0.5) * d * 0.14, y, d * 1.1, rng)
  } else if (s.kind === 'orange') {
    for (let y = 4, i = 0; y <= s.len; y += d * 0.5, i++) stamp(ctx, S[i % 6 === 5 ? 'yellow' : 'orange'], cx + (rng() - 0.5) * d * 0.1, y, d, rng)
  } else { // twin: two columns, orange & yellow alternating
    for (let y = 4, i = 0; y <= s.len; y += d * 0.36, i++) {
      const sw = i % 2
      stamp(ctx, S[sw ? 'yellow' : 'orange'], cx - d * 0.27, y, d * 0.72, rng)
      stamp(ctx, S[sw ? 'orange' : 'yellow'], cx + d * 0.27, y + d * 0.1, d * 0.72, rng)
    }
  }
  // gold ball on a short thread
  const by = s.len + L.ball * 1.2
  ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx, s.len - 2); ctx.lineTo(cx, by - L.ball); ctx.stroke()
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2
  const g = ctx.createRadialGradient(cx - L.ball * 0.35, by - L.ball * 0.4, L.ball * 0.1, cx, by, L.ball)
  g.addColorStop(0, '#fff6c4'); g.addColorStop(0.35, '#e8b83a'); g.addColorStop(0.8, '#a87414'); g.addColorStop(1, '#5e3a05')
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, by, L.ball, 0, TAU); ctx.fill(); ctx.restore()
}

/* ------------------------------ component ------------------------------ */
export default function GarlandHeader({ width: vw }) {
  const L = useMemo(() => headerLayout(vw), [vw])
  const archRef = useRef(null)
  const strandRefs = useRef([])
  const reduce = useReducedMotion()

  useEffect(() => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    paintArches(archRef.current, L, vw, dpr)
    L.strands.forEach((s, i) => strandRefs.current[i] && paintStrand(strandRefs.current[i], s, L, dpr, i + 1))
  }, [L, vw])

  return (
    <div className="absolute left-0 top-0" style={{ width: vw, height: L.H }}>
      {L.strands.map((s, i) => (
        <canvas
          key={i}
          ref={(el) => { strandRefs.current[i] = el }}
          className={reduce ? '' : 'strand-sway'}
          style={{ position: 'absolute', left: s.x - s.cw / 2, top: s.top, width: s.cw, height: s.ch, animationDelay: `${-i * 0.63}s`, animationDuration: `${4.4 + (i % 3) * 0.9}s` }}
        />
      ))}
      <canvas ref={archRef} style={{ position: 'absolute', left: 0, top: 0, width: vw, height: L.H }} />
    </div>
  )
}
