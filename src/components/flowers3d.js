import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/* ------------------------------------------------------------------ *
 * Procedural 3D flowers used by <FlowerFall />.
 * Everything is built from curved petal surfaces (cup, curl, ruffle),
 * vertex-coloured base→tip and merged into ONE geometry per flower,
 * so each flower type renders as a single InstancedMesh draw call.
 * Flowers: marigold (banthi), rose, jasmine (malle) flower + bud,
 * kanakambaram (crossandra), loose rose petals, mango leaf (mamidaku).
 * ------------------------------------------------------------------ */

const seeded = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647
const TAU = Math.PI * 2

/** Bell-shaped width profile: a shifts the widest point (a<1 → near base, a>1 → near tip), b sharpens. */
const lens = (a, b) => (u) => Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, a))), b)

/**
 * One curved petal / leaf surface. Base at the origin, length along +y, concave face toward +z.
 *  cup    – edges curl toward +z (bowl)        curl – tip bends back toward −z
 *  ruffle – wavy edge                           fold – V-fold along the midrib (leaves)
 *  bend   – sideways sweep                      c0 → c1 – vertex colour base → tip, `edge` tints the margin
 */
function petalSurface({ len, wid, segU = 6, segV = 4, prof, cup = 0, curl = 0, ruffle = 0, fold = 0, bend = 0, c0, c1, edge, shade = 1, rng }) {
  const pos = [], uv = [], col = [], idx = []
  const A = new THREE.Color(c0), B = new THREE.Color(c1), E = edge ? new THREE.Color(edge) : null, t = new THREE.Color()
  const ph = rng() * TAU
  for (let i = 0; i <= segU; i++) {
    const u = i / segU
    const hw = wid * prof(u)
    for (let j = 0; j <= segV; j++) {
      const v = -1 + (2 * j) / segV
      const av = Math.abs(v)
      const x = v * hw + bend * len * u * u
      const y = u * len
      const z =
        cup * v * v * wid * 0.55 * Math.min(1, u * 3) -
        curl * len * u * u * u +
        fold * av * hw * 0.6 +
        ruffle * wid * Math.sin(v * 4.1 + u * 7 + ph) * u * (0.35 + av)
      pos.push(x, y, z)
      uv.push(0.5 + 0.5 * v, u)
      t.copy(A).lerp(B, Math.pow(u, 0.85))
      if (E) t.lerp(E, Math.pow(av, 3) * 0.45)
      const k = shade * (0.93 + rng() * 0.1)
      col.push(t.r * k, t.g * k, t.b * k)
    }
  }
  for (let i = 0; i < segU; i++) {
    for (let j = 0; j < segV; j++) {
      const a = i * (segV + 1) + j, b = a + 1, c = a + segV + 1, d = c + 1
      idx.push(a, c, b, b, c, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

const M = new THREE.Matrix4(), T = new THREE.Matrix4(), S = new THREE.Matrix4()
/** Rz(az)·Rx(tilt)·T(0,r0,0)·S, then lifted along z. Petals radiate in the XY plane, tilting up toward +z. */
function put(g, { az = 0, tilt = 0, r0 = 0, z = 0, sx = 1, sy = 1 }) {
  M.makeRotationZ(az)
  M.multiply(T.makeRotationX(tilt)).multiply(T.makeTranslation(0, r0, 0)).multiply(S.makeScale(sx, sy, 1))
  M.premultiply(T.makeTranslation(0, 0, z))
  return g.applyMatrix4(M)
}

/** Small solid piece (sphere / cone) with a flat vertex colour. */
function solid(geo, color, at = [0, 0, 0], rot = [0, 0, 0]) {
  const n = geo.attributes.position.count, c = new THREE.Color(color), a = []
  for (let i = 0; i < n; i++) a.push(c.r, c.g, c.b)
  geo.setAttribute('color', new THREE.Float32BufferAttribute(a, 3))
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2).fill(0.5), 2))
  geo.rotateX(rot[0]); geo.rotateY(rot[1]); geo.rotateZ(rot[2]); geo.translate(...at)
  return geo
}

const finish = (parts) => {
  const g = mergeGeometries(parts, false)
  g.computeBoundingSphere()
  return g
}

/* ------------------------------ marigold ------------------------------ */
function marigold(pal, seed) {
  const rng = seeded(seed), parts = [], L = 9
  const prof = lens(0.9, 0.6)
  for (let k = 0; k < L; k++) {
    const f = k / (L - 1) // 0 = outer skirt → 1 = inner dome
    const n = Math.round(19 - 9 * f)
    const len = 18 - 11 * f, wid = 5.4 - 2.4 * f
    for (let i = 0; i < n; i++) {
      const g = petalSurface({
        len: len * (0.9 + rng() * 0.2), wid, prof, cup: 0.6, curl: 0.18 * (1 - f), ruffle: 0.4, segU: 5, segV: 4,
        c0: pal.base, c1: pal.tip, edge: pal.edge, shade: 0.7 + 0.3 * f, rng,
      })
      parts.push(put(g, {
        az: (i / n) * TAU + k * 0.55 + (rng() - 0.5) * 0.25,
        tilt: 0.1 + 1.2 * Math.pow(f, 1.1) + (rng() - 0.5) * 0.12,
        r0: 1 + 2.5 * (1 - f), z: 0.4 + 6.5 * Math.pow(f, 1.3),
      }))
    }
  }
  parts.push(solid(new THREE.SphereGeometry(2.2, 8, 6), pal.base, [0, 0, 7.4])) // dense little centre
  // green calyx underneath
  for (let i = 0; i < 6; i++) parts.push(put(petalSurface({ len: 8, wid: 2.4, prof: lens(1, 0.7), cup: 0.2, c0: '#2d5a1c', c1: '#5d9a38', rng }), { az: (i / 6) * TAU, tilt: -0.55, r0: 1, z: -0.8 }))
  return finish(parts)
}

/* ------------------------------ rose ------------------------------ */
function rose(pal, seed) {
  const rng = seeded(seed), parts = [], N = 32
  const prof = lens(0.8, 0.42)
  for (let k = 0; k < N; k++) {
    const f = k / (N - 1) // 0 = bud heart → 1 = outer petals
    parts.push(put(
      petalSurface({
        len: 7 + 13 * Math.pow(f, 0.9), wid: 4 + 8.4 * f, prof, cup: 1.0 - 0.45 * f, curl: Math.max(0, f - 0.55) * 0.85, ruffle: 0.1 * f,
        segU: 6, segV: 5, c0: pal.base, c1: pal.tip, edge: pal.edge, shade: 0.62 + 0.38 * f, rng,
      }),
      { az: k * 2.39996, tilt: 1.48 - 1.2 * Math.pow(f, 0.8), r0: 0.4 + 4.4 * Math.pow(f, 1.1), z: 0.5 * (1 - f) },
    ))
  }
  for (let i = 0; i < 5; i++) parts.push(put(petalSurface({ len: 13, wid: 3, prof: lens(1, 0.8), curl: 0.5, c0: '#2a5a1d', c1: '#4f8d33', rng }), { az: (i / 5) * TAU + 0.3, tilt: -0.35, r0: 1.5, z: -2.5 }))
  parts.push(solid(new THREE.ConeGeometry(2, 5, 7), '#3b6a25', [0, 0, -3.5], [-Math.PI / 2, 0, 0]))
  return finish(parts)
}

/* ------------------------------ jasmine (mallelu) ------------------------------ */
function jasmine(seed) {
  const rng = seeded(seed), parts = []
  const prof = lens(0.95, 0.75)
  for (let i = 0; i < 5; i++) parts.push(put(petalSurface({ len: 14, wid: 4.6, prof, cup: 0.35, curl: 0.12, c0: '#f4f0c8', c1: '#fffff8', edge: '#ffffff', segU: 5, segV: 4, rng }), { az: (i / 5) * TAU, tilt: 0.12, r0: 1.2, z: 0 }))
  for (let i = 0; i < 5; i++) parts.push(put(petalSurface({ len: 11, wid: 4, prof, cup: 0.5, curl: 0.05, c0: '#efe9b5', c1: '#fffdf0', segU: 5, segV: 4, rng }), { az: (i / 5) * TAU + 0.63, tilt: 0.42, r0: 1, z: 0.9 }))
  parts.push(solid(new THREE.SphereGeometry(1.7, 8, 6), '#e3c445', [0, 0, 1.6]))
  for (let i = 0; i < 5; i++) parts.push(put(petalSurface({ len: 7, wid: 1.4, prof: lens(1, 0.7), c0: '#4a7d2a', c1: '#8bb85a', rng }), { az: (i / 5) * TAU + 0.3, tilt: -0.5, r0: 0.6, z: -1.2 }))
  parts.push(solid(new THREE.CylinderGeometry(1.2, 0.7, 12, 7), '#e9efc8', [0, 0, -7], [Math.PI / 2, 0, 0]))
  return finish(parts)
}

function jasmineBud() {
  const pts = [[0, 0], [1.1, 0.8], [2.1, 4], [2.7, 9], [2.3, 14.5], [1.3, 19], [0, 23]].map(([x, y]) => new THREE.Vector2(x, y))
  const g = new THREE.LatheGeometry(pts, 9)
  const pos = g.attributes.position, col = [], w = new THREE.Color('#fffef7'), gr = new THREE.Color('#9cc45f'), pk = new THREE.Color('#f4d9e0'), t = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i)
    if (y < 6) t.copy(gr).lerp(w, y / 6)
    else t.copy(w).lerp(pk, Math.max(0, (y - 6) / 17) * 0.55)
    col.push(t.r, t.g, t.b)
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.translate(0, -11.5, 0)
  g.computeVertexNormals()
  return g
}

/* ------------------------------ kanakambaram (crossandra) ------------------------------ */
function kanakambaram(seed) {
  const rng = seeded(seed), parts = []
  const prof = lens(1.45, 0.5)
  const ang = [-1.75, -0.88, 0, 0.88, 1.75]
  ang.forEach((a, i) => parts.push(put(
    petalSurface({ len: i === 2 ? 15 : 13.5, wid: 7.2, prof, cup: 0.5, ruffle: 0.08, segU: 6, segV: 5, c0: '#d2411a', c1: '#ffa24a', edge: '#ffc58a', rng }),
    { az: a, tilt: 0.28, r0: 1, z: 0 },
  )))
  const tube = new THREE.CylinderGeometry(2.4, 1.2, 15, 8, 1, true)
  parts.push(solid(tube, '#f08a3c', [0, -7.5, -1.2], [0, 0, 0]))
  parts.push(solid(new THREE.CylinderGeometry(2.6, 2.1, 4.5, 7, 1, true), '#5f9a3a', [0, -12, -1.3]))
  return finish(parts)
}

/* ------------------------------ loose petal & leaf ------------------------------ */
function loosePetal(pal, seed) {
  const rng = seeded(seed)
  const g = petalSurface({
    len: 24, wid: 12.5, prof: lens(0.75, 0.5), cup: 0.8, curl: 0.35, ruffle: 0.12, bend: 0.06, segU: 8, segV: 6,
    c0: pal.base, c1: pal.tip, edge: pal.edge, rng,
  })
  g.translate(0, -12, 0)
  return g
}

function mangoLeaf(seed) {
  const rng = seeded(seed)
  const g = petalSurface({
    len: 66, wid: 9.5, prof: lens(0.82, 0.95), fold: 0.55, bend: 0.1, curl: 0.08, ruffle: 0.12, segU: 12, segV: 4,
    c0: '#1b4f1c', c1: '#68ab3a', edge: '#8fcf55', rng,
  })
  g.translate(0, -33, 0)
  return g
}

/* ------------------------------ textures ------------------------------ */
/** Fine longitudinal petal veins + soft mottling (multiplied over the vertex colours). */
export function petalTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256
  const x = c.getContext('2d')
  x.fillStyle = '#e9e9e9'; x.fillRect(0, 0, 128, 256)
  for (let i = 0; i < 40; i++) { // soft mottling
    x.fillStyle = `rgba(255,255,255,${Math.random() * 0.12})`
    x.beginPath(); x.ellipse(Math.random() * 128, Math.random() * 256, 10 + Math.random() * 24, 20 + Math.random() * 40, 0, 0, TAU); x.fill()
  }
  for (let i = 0; i < 34; i++) { // veins fanning out of the base
    const tx = (i / 33) * 150 - 11
    x.strokeStyle = `rgba(90,60,40,${0.08 + Math.random() * 0.08})`
    x.lineWidth = 0.8 + Math.random() * 0.8
    x.beginPath(); x.moveTo(64, 256); x.quadraticCurveTo(64 + (tx - 64) * 0.45, 130, tx, 0); x.stroke()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** Midrib + pinnate side veins for leaves. */
export function leafTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256
  const x = c.getContext('2d')
  x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, 128, 256)
  x.strokeStyle = '#ffffff'; x.lineCap = 'round'
  x.lineWidth = 4; x.globalAlpha = 0.95; x.beginPath(); x.moveTo(64, 256); x.lineTo(64, 0); x.stroke()
  x.lineWidth = 1.4; x.globalAlpha = 0.55
  for (let y = 250; y > 6; y -= 9) {
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(64, y); x.quadraticCurveTo(64 + s * 32, y - 12, 64 + s * 62, y - 34); x.stroke() }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/* ------------------------------ catalogue ------------------------------ */
/**
 * kind: 'head' flowers face the viewer and rock gently; 'free' pieces tumble as they fall.
 * size: world units at z=0 (≈ pixels); weight: share of the total flower count.
 */
export const FLOWERS = [
  { id: 'marigoldOrange', kind: 'head', size: 1.0, weight: 8, tex: 'petal', geo: () => marigold({ base: '#a83a00', tip: '#ff9419', edge: '#ffb03a' }, 3) },
  { id: 'marigoldYellow', kind: 'head', size: 0.95, weight: 6, tex: 'petal', geo: () => marigold({ base: '#c27a00', tip: '#ffd534', edge: '#ffe370' }, 8) },
  { id: 'roseRed', kind: 'head', size: 1.0, weight: 4, tex: 'petal', geo: () => rose({ base: '#4a000e', tip: '#d3122f', edge: '#f2556b' }, 5) },
  { id: 'rosePink', kind: 'head', size: 0.95, weight: 4, tex: 'petal', geo: () => rose({ base: '#a02a58', tip: '#ff8fb4', edge: '#ffd0e0' }, 6) },
  { id: 'jasmine', kind: 'head', size: 0.9, weight: 11, tex: 'petal', geo: () => jasmine(4) },
  { id: 'jasmineBud', kind: 'free', size: 0.8, weight: 8, tex: 'petal', geo: () => jasmineBud() },
  { id: 'kanakambaram', kind: 'head', size: 1.0, weight: 6, tex: 'petal', geo: () => kanakambaram(7) },
  { id: 'petalRed', kind: 'free', size: 0.9, weight: 8, tex: 'petal', geo: () => loosePetal({ base: '#55000f', tip: '#c8112d', edge: '#e8485f' }, 2) },
  { id: 'petalPink', kind: 'free', size: 0.9, weight: 7, tex: 'petal', geo: () => loosePetal({ base: '#b8486f', tip: '#ffb7cd', edge: '#ffe0ea' }, 9) },
  { id: 'mangoLeaf', kind: 'free', size: 0.85, weight: 6, tex: 'leaf', geo: () => mangoLeaf(5) },
]
