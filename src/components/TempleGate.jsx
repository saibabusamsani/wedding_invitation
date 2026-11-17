import { useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { weddingData } from '../data/weddingData'
import Decorations from './Decorations'

const { images, gate } = weddingData
const EASE = [0.6, 0.04, 0.2, 1] // heavy start, soft landing
const OPEN_ANGLE = 102

/** Four-point star used for the sparkle effect. */
const STAR = 'M12 0C12 7 17 12 24 12C17 12 12 17 12 24C12 17 7 12 0 12C7 12 12 7 12 0Z'
const SPARKLES = [
  { x: '4%', y: '10%', s: 14, d: 0 }, { x: '22%', y: '-30%', s: 10, d: 0.6 },
  { x: '48%', y: '115%', s: 12, d: 1.1 }, { x: '70%', y: '-25%', s: 16, d: 0.3 },
  { x: '92%', y: '20%', s: 12, d: 0.9 }, { x: '84%', y: '110%', s: 9, d: 1.5 },
  { x: '12%', y: '105%', s: 9, d: 1.3 },
]

/** Plain gold text with a travelling shimmer and twinkling stars (no background shape). */
function SparkleText({ children, still }) {
  return (
    <span className="relative inline-block whitespace-nowrap px-3 py-2">
      <span
        className="font-cinzel text-[26px] font-semibold uppercase tracking-[0.28em] bg-clip-text text-transparent animate-shine sm:text-3xl
                   drop-shadow-[0_2px_3px_rgba(0,0,0,0.95)]"
        style={{
          backgroundImage: 'linear-gradient(100deg,#fff3c4 30%,#ffffff 50%,#ffd66b 70%)',
          backgroundSize: '250% 100%',
          WebkitBackgroundClip: 'text',
        }}
      >
        {children}
      </span>
      {!still &&
        SPARKLES.map((p, i) => (
          <motion.svg
            key={i}
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="pointer-events-none absolute drop-shadow-[0_0_6px_#ffd66b]"
            style={{ left: p.x, top: p.y, width: p.s, height: p.s }}
            initial={{ scale: 0, opacity: 0, rotate: 0 }}
            animate={{ scale: [0, 1, 0], opacity: [0, 1, 0], rotate: [0, 90, 180] }}
            transition={{ duration: 1.8, delay: p.d, repeat: Infinity, repeatDelay: 0.4, ease: 'easeInOut' }}
          >
            <path d={STAR} fill="#fff8d6" />
          </motion.svg>
        ))}
    </span>
  )
}

/** One leaf of the double door, hinged on its outer edge. */
function Door({ side, opening, duration }) {
  const left = side === 'left'
  const transition = { duration, delay: 0.3, ease: EASE }
  return (
    <motion.div
      className="absolute inset-y-0 w-1/2 bg-cover bg-center shadow-[0_0_50px_rgba(0,0,0,0.8)]"
      style={{
        [left ? 'left' : 'right']: 0,
        transformOrigin: left ? '0% 50%' : '100% 50%',
        backgroundImage: `url(${left ? images.doorLeft : images.doorRight})`,
        willChange: 'transform',
      }}
      animate={{ rotateY: opening ? (left ? OPEN_ANGLE : -OPEN_ANGLE) : 0 }}
      transition={transition}
    >
      {/* metallic glint sweeping across the gold */}
      <div
        className="absolute inset-0 mix-blend-soft-light animate-glint"
        style={{
          backgroundImage: 'linear-gradient(105deg,transparent 38%,rgba(255,244,200,.35) 50%,transparent 62%)',
          backgroundSize: '260% 100%',
          animationDelay: left ? '0s' : '-3s',
        }}
      />
      {/* door darkens as it turns away from the light */}
      <motion.div
        className="absolute inset-0 bg-[#150600]"
        initial={{ opacity: 0 }}
        animate={{ opacity: opening ? 0.82 : 0 }}
        transition={transition}
      />
    </motion.div>
  )
}

export default function TempleGate({ onOpening, onOpened }) {
  const [opening, setOpening] = useState(false)
  const reduce = useReducedMotion()
  const duration = reduce ? 0.01 : 2.9

  const open = () => {
    if (opening) return // ignore repeat taps
    setOpening(true)
    onOpening?.()
  }

  // Remove the gate once the doors have finished opening and the overlay has faded.
  useEffect(() => {
    if (!opening) return
    const t = setTimeout(() => onOpened?.(), reduce ? 100 : 3700)
    return () => clearTimeout(t)
  }, [opening, reduce, onOpened])

  return (
    <motion.div
      className="fixed inset-0 z-50 overflow-hidden"
      style={{ pointerEvents: opening ? 'none' : 'auto' }}
      animate={{ opacity: opening ? 0 : 1 }}
      transition={{ duration: reduce ? 0.01 : 0.9, delay: reduce ? 0 : 2.7 }}
    >
      <motion.div
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,#4a1c08,#140603_70%)]"
        animate={{ opacity: opening ? 0 : 1 }}
        transition={{ duration: 1.4, delay: 0.6 }}
      />

      {/* 3D stage: perspective makes the doors swing in real depth */}
      <motion.div
        className="absolute inset-y-0 inset-x-0 mx-auto w-[min(100vw,calc(100dvh*0.78))]"
        style={{ perspective: 1700 }}
        animate={{ scale: opening ? 1.07 : 1 }}
        transition={{ duration: reduce ? 0.01 : 3.4, ease: 'easeInOut' }}
      >
        <Door side="left" opening={opening} duration={duration} />
        <Door side="right" opening={opening} duration={duration} />

        {/* warm light + vignette */}
        <div
          className={`pointer-events-none absolute inset-0 z-20 transition-opacity duration-700 ${opening ? 'opacity-0' : ''}`}
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%,rgba(255,200,106,.22),transparent 62%),linear-gradient(rgba(0,0,0,.65),transparent 16%,transparent 84%,rgba(0,0,0,.7))',
          }}
        />
        <div className={`absolute inset-y-0 left-1/2 z-20 w-1 -translate-x-1/2 bg-gradient-to-b from-[#8a5a10] via-gold-light to-[#8a5a10] shadow-[0_0_10px_rgba(0,0,0,0.6)] transition-opacity duration-500 ${opening ? 'opacity-0' : ''}`} />

        <button
          type="button"
          onClick={open}
          disabled={opening}
          aria-label="Open the temple doors"
          className={`absolute left-1/2 top-1/2 z-30 -translate-x-1/2 -translate-y-1/2 cursor-pointer p-6
                      transition-all duration-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white
                      ${opening ? 'scale-125 opacity-0' : ''}`}
        >
          <SparkleText still={reduce}>{gate.buttonText}</SparkleText>
        </button>
      </motion.div>

      <Decorations fixed />
    </motion.div>
  )
}
