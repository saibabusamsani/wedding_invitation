import { useEffect, useRef } from 'react'
import { useReducedMotion } from 'framer-motion'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { FLOWERS, petalTexture, leafTexture } from './flowers3d'

/**
 * Real-looking 3D flowers (marigold, rose, jasmine, kanakambaram, rose petals, mango leaves)
 * drifting from the top of the screen to the bottom. Rendered with three.js, one InstancedMesh
 * per flower type, so the whole shower is only ~10 draw calls.
 */
export default function FlowerFall({ active }) {
  const ref = useRef(null)
  const reduce = useReducedMotion()

  useEffect(() => {
    if (!active || reduce) return
    const canvas = ref.current
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' })
    } catch (e) {
      return // no WebGL → silently skip the shower
    }
    renderer.setClearColor(0x000000, 0)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))

    const scene = new THREE.Scene()
    const FOV = 38
    const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 4000)

    // soft studio reflections + warm key light so petals look velvety rather than flat
    const pmrem = new THREE.PMREMGenerator(renderer)
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = envTex
    scene.environmentIntensity = 0.55
    scene.add(new THREE.HemisphereLight(0xfff3da, 0x7a4220, 1.15))
    const key = new THREE.DirectionalLight(0xffeccb, 2.6); key.position.set(-300, 600, 700); scene.add(key)
    const rim = new THREE.DirectionalLight(0xffc27a, 1.1); rim.position.set(500, -150, -300); scene.add(rim)

    const tex = { petal: petalTexture(), leaf: leafTexture() }
    const disposables = [envTex, pmrem, tex.petal, tex.leaf]

    // ---- build one InstancedMesh per flower type
    const small = window.innerWidth < 700
    const total = small ? 34 : Math.min(78, Math.round(window.innerWidth / 20))
    const wSum = FLOWERS.reduce((a, f) => a + f.weight, 0)
    const types = FLOWERS.map((f) => {
      const geo = f.geo()
      const mat = new THREE.MeshPhysicalMaterial({
        vertexColors: true, map: tex[f.tex], side: THREE.DoubleSide,
        roughness: f.id === 'mangoLeaf' ? 0.42 : 0.62, metalness: 0,
        sheen: f.id === 'mangoLeaf' ? 0.25 : 0.9, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffe2b0),
      })
      const count = Math.max(1, Math.round((total * f.weight) / wSum))
      const mesh = new THREE.InstancedMesh(geo, mat, count)
      mesh.frustumCulled = false
      scene.add(mesh)
      disposables.push(geo, mat)
      return { ...f, mesh, count }
    })

    // ---- one record per falling piece
    const sizeBoost = Math.min(1.5, Math.max(1, window.innerWidth / 800)) // keep flowers readable on big screens
    let W = 1, H = 1, halfW = 1, halfH = 1, camZ = 1
    const r = Math.random
    const respawn = (p, first) => {
      p.z = -380 + r() * 560 // depth: far pieces are smaller and slower → parallax
      p.xr = (r() * 2 - 1) * 1.08
      p.yn = first ? 1.15 - r() * 2.3 : 1.15 + r() * 0.25
      const depth = (p.z + 380) / 560
      p.vpx = (34 + r() * 46) * (0.75 + 0.55 * depth) // px/s on screen
      p.s = p.type.size * (0.8 + r() * 0.5) * sizeBoost
      p.sway = 14 + r() * 34; p.swayF = 0.35 + r() * 0.55; p.ph = r() * 6.283
      p.tx = (r() - 0.5) * (p.type.kind === 'head' ? 1.5 : 6.3)
      p.ty = (r() - 0.5) * (p.type.kind === 'head' ? 1.2 : 6.3)
      p.tz = r() * 6.283
      p.wx = (r() - 0.5) * 2.2; p.wy = (r() - 0.5) * 2.2; p.wz = (r() - 0.5) * 1.2
      p.ax = 0.35 + r() * 0.45; p.ay = 0.35 + r() * 0.5; p.fx = 0.5 + r() * 0.7; p.fy = 0.4 + r() * 0.7
    }
    const pieces = []
    types.forEach((type) => { for (let i = 0; i < type.count; i++) { const p = { type, i }; respawn(p, true); pieces.push(p) } })

    const resize = () => {
      W = window.innerWidth; H = window.innerHeight
      renderer.setSize(W, H, false)
      halfW = W / 2; halfH = H / 2
      camZ = halfH / Math.tan((FOV * Math.PI) / 360)
      camera.aspect = W / H; camera.position.set(0, 0, camZ); camera.far = camZ + 900; camera.updateProjectionMatrix()
    }
    resize(); window.addEventListener('resize', resize)
    canvas.style.opacity = '1'

    // ---- animation
    const dummy = new THREE.Object3D(); dummy.rotation.order = 'ZXY'
    let raf, last = performance.now(), t = 0
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt
      for (const p of pieces) {
        p.yn -= (p.vpx / halfH) * dt
        if (p.yn < -1.18) respawn(p, false)
        const persp = (camZ - p.z) / camZ // world units per screen unit at this depth
        dummy.position.set(
          p.xr * halfW * persp + (Math.sin(t * p.swayF + p.ph) * p.sway) * persp,
          p.yn * halfH * persp,
          p.z,
        )
        if (p.type.kind === 'head') { // faces the viewer, rocks like a flower catching air
          p.tz += p.wz * dt * 0.8
          dummy.rotation.set(p.tx + Math.sin(t * p.fx + p.ph) * p.ax, p.ty + Math.sin(t * p.fy + p.ph * 1.7) * p.ay, p.tz)
        } else { // petals / buds / leaves tumble freely
          p.tx += p.wx * dt; p.ty += p.wy * dt; p.tz += p.wz * dt
          dummy.rotation.set(p.tx, p.ty, p.tz)
        }
        dummy.scale.setScalar(p.s * 0.92)
        dummy.updateMatrix()
        p.type.mesh.setMatrixAt(p.i, dummy.matrix)
      }
      for (const ty of types) ty.mesh.instanceMatrix.needsUpdate = true
      renderer.render(scene, camera)
      raf = requestAnimationFrame(frame)
    }
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame) } }
    document.addEventListener('visibilitychange', vis)
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', vis)
      types.forEach((ty) => ty.mesh.dispose())
      disposables.forEach((d) => d.dispose?.())
      renderer.dispose() // (no forceContextLoss: React StrictMode re-runs this effect on the same canvas)
    }
  }, [active, reduce])

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[45] h-full w-full opacity-0 transition-opacity duration-[2500ms]"
    />
  )
}
