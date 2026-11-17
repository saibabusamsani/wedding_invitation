import { useEffect, useMemo, useState } from 'react'
import GarlandHeader from './GarlandHeader'

const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))

/** Width (px) of the banana-tree columns. Keep in sync with --tree-w in index.css. */
export const treeWidth = (vw) => Math.min(120, Math.max(44, vw * 0.11))

export function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight })
  const [v, setV] = useState(() => (typeof window === 'undefined' ? { w: 390, h: 800 } : read()))
  useEffect(() => {
    let t
    const on = () => { clearTimeout(t); t = setTimeout(() => setV(read()), 120) }
    window.addEventListener('resize', on)
    return () => { window.removeEventListener('resize', on); clearTimeout(t) }
  }, [])
  return v
}

/* ------------------------------------------------------------------ *
 * Shared SVG symbols: marigold, jasmine, rose, mango leaf + gradients.
 * Render <FlowerDefs /> once; reuse anywhere with <use href="#mg" />.
 * ------------------------------------------------------------------ */
export function FlowerDefs() {
  const marigold = [[16, -34, 9, 17, 0, 'url(#o1)'], [12, -24, 8, 14, 15, '#ffb52e'], [8, -14, 6, 10, 0, '#f08a00']]
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <radialGradient id="o1" cx=".5" cy=".2"><stop offset="0" stopColor="#ffc83d" /><stop offset="1" stopColor="#e86f00" /></radialGradient>
        <linearGradient id="bn" x1="0" x2="1"><stop offset="0" stopColor="#1c5220" /><stop offset=".45" stopColor="#63ad42" /><stop offset="1" stopColor="#245f26" /></linearGradient>
        <linearGradient id="trk" x1="0" x2="1"><stop offset="0" stopColor="#3f6a22" /><stop offset=".32" stopColor="#d3e69a" /><stop offset=".65" stopColor="#8fb85a" /><stop offset="1" stopColor="#3a5f1f" /></linearGradient>
        <symbol id="mg" viewBox="-50 -50 100 100">
          {marigold.map(([n, y, rx, ry, o, f], k) => (
            <g key={k}>{ring(n, (i) => <ellipse key={i} cy={y} rx={rx} ry={ry} transform={`rotate(${(i * 360) / n + o})`} fill={f} stroke="#b85a00" strokeWidth=".6" strokeOpacity=".5" />)}</g>
          ))}
          <circle r="6" fill="#9a4d00" />
        </symbol>
        <symbol id="js" viewBox="-50 -50 100 100">
          {ring(6, (i) => <ellipse key={i} cy="-26" rx="11" ry="22" transform={`rotate(${i * 60})`} fill="#fffdf4" stroke="#e3d6a8" />)}
          <circle r="7" fill="#f1cf6e" />
        </symbol>
        <symbol id="ml" viewBox="-15 -50 30 100">{/* slim mango leaf */}
          <path d="M0-48C15-24 15 24 0 48C-15 24-15-24 0-48Z" fill="url(#bn)" stroke="#1f4a1c" />
          <path d="M0-46V46" stroke="#cdeb9d" strokeWidth="1.6" opacity=".8" />
        </symbol>
      </defs>
    </svg>
  )
}

/* ------------------------------ Banana trees ------------------------------ */
const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/** One leaf blade (outline, side veins, midrib) as SVG path data. Blade points along +y, rotated by `ang`. */
function buildBlade(len, w, bend, ang, rn) {
  const N = 36, mid = [], L = [], R = []
  for (let i = 0; i <= N; i++) {
    const t = i / N, x = bend * t * t, y = t * len
    const wd = w * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, 0.02 + t * 0.97), 0.85)), 0.75)
    const tear = i > 4 && i < N - 3 && i % 6 === 0 // torn edges like a real banana leaf
    mid.push([x, y])
    L.push([x - wd * (tear ? 0.58 : 0.88 + rn() * 0.12), y])
    R.push([x + wd * (tear ? 0.62 : 0.88 + rn() * 0.12), y])
  }
  const f = (a) => a.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L')
  let veins = ''
  for (let i = 1; i < N - 2; i++) {
    const m = `${mid[i][0].toFixed(1)} ${mid[i][1].toFixed(1)}`
    veins += `M${m}L${R[i + 2][0].toFixed(1)} ${R[i + 2][1].toFixed(1)}M${m}L${L[i + 2][0].toFixed(1)} ${L[i + 2][1].toFixed(1)}`
  }
  return { ang, outline: `M${f(R)}L${f([...L].reverse())}Z`, veins, midrib: `M${f(mid)}` }
}

// [angle°, length, half-width, bend] – lengths/widths are multiples of `reach` (px the leaves may reach into the page).
// Negative bend droops the tip, so every blade arches out of the crown and hangs down like a real banana leaf.
const CROWN_SPEC = [[14, 1.5, 0.15, 0.1], [-6, 2.3, 0.16, -0.08], [-14, 2.0, 0.16, -0.14], [-24, 1.7, 0.17, -0.24], [-40, 1.25, 0.16, -0.3], [-58, 0.95, 0.14, -0.26], [-74, 0.7, 0.12, -0.18]]
const SIDE_SPEC = [[-34, 0.8, 0.1, -0.2], [-44, 0.66, 0.1, -0.18], [-28, 0.86, 0.1, -0.2]]

const Blade = ({ b, x, y }) => (
  <g transform={`translate(${x} ${y}) rotate(${b.ang})`}>
    <path d={b.outline} fill="url(#bn)" stroke="#143d16" strokeWidth="1.3" strokeLinejoin="round" />
    <path d={b.veins} stroke="#d4f0a8" strokeWidth=".9" opacity=".5" fill="none" />
    <path d={b.midrib} stroke="#b6dc84" strokeWidth="2.4" fill="none" opacity=".85" />
  </g>
)

/**
 * One banana tree. The SVG is NOT clipped (overflow visible), so the large crown leaves
 * arch out over the page as an overlay instead of being cut off at the tree column.
 * 1 SVG unit = 1 px.
 */
function BananaTree({ w, h, reach }) {
  const { crown, side } = useMemo(() => {
    const rn = seeded(11)
    const mk = (spec) => spec.map(([a, l, wd, b]) => buildBlade(l * reach, wd * reach, b * reach, a, rn))
    return { crown: mk(CROWN_SPEC), side: mk(SIDE_SPEC) }
  }, [reach])
  const tw = clamp(w * 0.38, 16, 40) // trunk width
  const TX = w * 0.46 // trunk centre
  const crownY = 12
  const step = Math.max(40, tw * 2.6)
  const rings = Math.floor(h / step)
  const bunchY = h * 0.55, sb = tw / 24 // bunch scale
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="block overflow-visible" aria-hidden="true">
      <rect x={TX - tw / 2} y="0" width={tw} height={h} fill="url(#trk)" />
      {ring(rings, (i) => <path key={i} d={`M${TX - tw / 2} ${60 + i * step}Q${TX} ${60 + i * step + tw * 0.38} ${TX + tw / 2} ${60 + i * step}`} stroke="#35541a" strokeWidth="1.4" fill="none" opacity=".5" />)}
      {[h * 0.3, h * 0.78].map((y) => ( // red & gold cloth bands tied around the trunk
        <g key={y}><rect x={TX - tw / 2 - 3} y={y} width={tw + 6} height={tw * 0.55} rx="2" fill="#a3121f" stroke="#f1cf6e" strokeWidth="1.6" />
          {ring(4, (k) => <circle key={k} cx={TX - tw / 2 + 2 + k * ((tw - 4) / 3)} cy={y + tw * 0.27} r="1.4" fill="#f1cf6e" />)}</g>
      ))}
      {[0.2, 0.36, 0.5, 0.64, 0.8, 0.92].map((f, i) => ( // leaf stalks along the whole trunk
        <g key={f} className="sway" style={{ transformOrigin: `${TX}px ${h * f}px`, animationDelay: `${-i * 0.9}s` }}>
          <Blade b={side[i % 3]} x={TX + tw / 2 - 2} y={h * f} />
        </g>
      ))}
      <g transform={`translate(${TX + tw / 2} ${bunchY}) scale(${sb})`}>{/* banana bunch + blossom */}
        <path d="M0 0Q16 4 20 22" stroke="#5b4a1f" strokeWidth="3" fill="none" />
        {[0, 1, 2].map((r) => (
          <g key={r} transform={`translate(${14 - r * 3} ${22 + r * 19})`}>
            {[0, 1, 2, 3, 4].map((k) => <path key={k} d={`M${k * 5 - 10} 0q${3 + k} 14 ${k - 2} 26`} stroke="#c2a21a" strokeWidth="6.5" strokeLinecap="round" fill="none" />)}
            {[0, 1, 2, 3, 4].map((k) => <path key={`l${k}`} d={`M${k * 5 - 10} 0q${3 + k} 14 ${k - 2} 26`} stroke="#f0d54a" strokeWidth="4.5" strokeLinecap="round" fill="none" />)}
          </g>
        ))}
        <path d="M18 78c-9 8-10 28 0 40c10-12 9-32 0-40z" fill="#7a1230" stroke="#4d0a1e" />
        <path d="M18 82v32M13 92c3 8 3 16 0 22" stroke="#b03a55" strokeWidth="1" fill="none" opacity=".7" />
      </g>
      <g className="sway" style={{ transformOrigin: `${TX}px ${crownY}px` }}>
        {crown.map((b, i) => <Blade key={i} b={b} x={TX} y={crownY} />)}
      </g>
    </svg>
  )
}

/** Two full-height banana trees fixed to the screen edges. Leaves overlay the page (never clipped). */
export function BananaTrees() {
  const { w: vw, h: vh } = useViewport()
  const w = treeWidth(vw)
  const reach = clamp(vw * 0.26, 100, 250) // how far leaves may arch into the page
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-y-0 left-0 right-0 z-[55]">
      <div className="absolute inset-y-0 left-0" style={{ width: w }}><BananaTree w={w} h={vh} reach={reach} /></div>
      <div className="absolute inset-y-0 right-0 -scale-x-100" style={{ width: w }}><BananaTree w={w} h={vh} reach={reach} /></div>
    </div>
  )
}

/* ------------------------------ Muggu (rangoli) border ------------------------------ */
function Lotus({ cx, cy, r, n }) {
  const petal = (k, d, rx, ry, fill, off = 0) => (
    <ellipse key={`${fill}${k}`} cx={cx} cy={cy - d} rx={rx} ry={ry} fill={fill} stroke="#fff" strokeWidth="1.2" transform={`rotate(${(k * 360) / n + off} ${cx} ${cy})`} />
  )
  return (
    <g>
      <circle cx={cx} cy={cy} r={r + 5} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="0.1 6" strokeLinecap="round" />
      {ring(n, (k) => petal(k, r * 0.68, (Math.PI * r * 0.62) / n, r * 0.34, '#c1121f'))}
      {ring(n, (k) => petal(k, r * 0.42, (Math.PI * r * 0.4) / n, r * 0.22, '#ffb703', 180 / n))}
      <circle cx={cx} cy={cy} r={r * 0.2} fill="#fff" stroke="#7a0f1a" strokeWidth="1.2" />
      <circle cx={cx} cy={cy} r={r * 0.08} fill="#7a0f1a" />
    </g>
  )
}

function Muggu() {
  const dots = []
  ;[[118, 172], [228, 290], [350, 412], [468, 522]].forEach(([a, b]) => {
    for (let x = a; x <= b; x += 9) dots.push(<circle key={x} cx={x} cy="50" r={x % 18 ? 2 : 3} fill="#fff" stroke="#c9962b" strokeWidth="1" />)
  })
  return (
    <svg viewBox="0 0 640 100" className="block w-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.3)]" aria-hidden="true">
      {dots}
      <Lotus cx={320} cy={50} r={44} n={16} />
      <Lotus cx={200} cy={50} r={28} n={12} />
      <Lotus cx={440} cy={50} r={28} n={12} />
      <Lotus cx={100} cy={50} r={18} n={8} />
      <Lotus cx={540} cy={50} r={18} n={8} />
    </svg>
  )
}

/** Header toranam (top) and muggu border (bottom). `fixed` is used on the gate, absolute on the page. */
export default function Decorations({ fixed = false }) {
  const { w } = useViewport()
  const tw = treeWidth(w)
  return (
    <div aria-hidden="true" className={`pointer-events-none inset-0 isolate ${fixed ? 'fixed z-[60]' : 'absolute z-[5]'}`}>
      {/* Header is ALWAYS fixed to the top of the screen, so it stays put while the page scrolls.
          To let it scroll away with the page instead, change `fixed` to `absolute` below. */}
      <div className="fixed left-0 top-0 z-[40]"><GarlandHeader width={w} /></div>
      <div className="absolute bottom-[max(10px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2" style={{ width: Math.min(560, w - tw * 2 - 12) }}>
        <Muggu />
      </div>
    </div>
  )
}
