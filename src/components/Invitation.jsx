import { useEffect, useRef, useState } from 'react'
import { motion, useInView } from 'framer-motion'
import { weddingData as d } from '../data/weddingData'
import Decorations, { useViewport } from './Decorations'
import { headerHeight } from './GarlandHeader'

/* ------------------------------ small helpers ------------------------------ */
/** Fades/slides children in once the doors are open and the block is on screen. */
function Reveal({ ready, children, from = 'up', delay = 0, className = '' }) {
  const ref = useRef(null)
  const seen = useInView(ref, { once: true, amount: 0.2 })
  const offset = { up: { y: 34 }, left: { x: -50 }, right: { x: 50 }, zoom: { scale: 0.85 } }[from]
  const hidden = { opacity: 0, filter: 'blur(5px)', x: 0, y: 0, scale: 1, ...offset }
  return (
    <motion.div
      ref={ref}
      className={className}
      initial={hidden}
      animate={ready && seen ? { opacity: 1, filter: 'blur(0px)', x: 0, y: 0, scale: 1 } : hidden}
      transition={{ duration: 1.1, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      {children}
    </motion.div>
  )
}

const Ornament = ({ ready, children }) => (
  <Reveal ready={ready} className="mx-auto my-6 flex max-w-[380px] items-center gap-3">
    <i className="h-px flex-1 bg-gradient-to-r from-transparent via-gold to-transparent" />
    {children ?? <b className="h-3 w-3 rotate-45 bg-gold shadow-[0_0_0_3px_#fff4d6,0_0_0_4px_#c9962b]" />}
    <i className="h-px flex-1 bg-gradient-to-r from-transparent via-gold to-transparent" />
  </Reveal>
)

const Pill = ({ children }) => (
  <span className="inline-block rounded-full border-2 border-gold bg-gradient-to-b from-maroon to-[#3d0710] px-8 py-0.5 font-cinzel text-xs tracking-[0.14em] text-gold-light">
    {children}
  </span>
)

const HIDDEN_LETTER = { opacity: 0, y: 24, rotate: 6, filter: 'blur(6px)' }

/** Name that writes itself letter by letter. */
function NameLine({ text, ready }) {
  let i = 0
  return (
    <div className="gold-text font-script text-[clamp(32px,9vw,56px)] leading-[1.2]" aria-label={text}>
      {text.split(' ').map((w, wi) => (
        <span key={wi} className="inline-block whitespace-nowrap" aria-hidden="true">
          {[...w].map((c) => (
            <motion.span
              key={i}
              className="inline-block"
              initial={HIDDEN_LETTER}
              animate={ready ? { opacity: 1, y: 0, rotate: 0, filter: 'blur(0px)' } : HIDDEN_LETTER}
              transition={{ duration: 0.8, delay: 0.3 + i++ * 0.055, ease: [0.2, 0.7, 0.2, 1] }}
            >
              {c}
            </motion.span>
          ))}
          {wi < text.split(' ').length - 1 && '\u00A0'}
        </span>
      ))}
    </div>
  )
}

function useCountdown(target) {
  const calc = () => Math.max(0, (new Date(target) - Date.now()) / 1000)
  const [left, setLeft] = useState(calc)
  useEffect(() => {
    const t = setInterval(() => setLeft(calc()), 1000)
    return () => clearInterval(t)
  }, [target])
  return [['Days', 86400], ['Hours', 3600], ['Minutes', 60], ['Seconds', 1]].map(([label, s], i, a) => ({
    label,
    value: String(Math.floor((left % (i ? a[i - 1][1] : Infinity)) / s)).padStart(2, '0'),
  }))
}

const Countdown = ({ target }) => (
  <div className="mt-5 flex justify-center gap-1.5 sm:gap-2.5" aria-label="Countdown to the wedding">
    {useCountdown(target).map(({ label, value }) => (
      <div key={label} className="min-w-[56px] rounded-xl sm:min-w-[68px] border border-gold bg-[#fff8e0] px-1.5 py-2 shadow-[inset_0_0_0_3px_#fff8e0,inset_0_0_0_4px_rgba(201,150,43,.35)]">
        <strong className="block font-garamond text-3xl font-semibold leading-tight">{value}</strong>
        <span className="text-xs">{label}</span>
      </div>
    ))}
  </div>
)

/** Photo frame: just swap the image path in weddingData.js. */
const Portrait = ({ src, name, alt }) => (
  <div className="w-[42%]">
    <div className="aspect-[3/4] overflow-hidden rounded-t-full rounded-b-2xl border-[3px] border-gold bg-maroon shadow-[0_0_0_5px_#fff4d6,0_0_0_7px_#c9962b,0_16px_30px_rgba(58,10,18,.4)]">
      <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
    </div>
    <h4 className="gold-text mt-5 font-script text-[clamp(26px,7vw,36px)] leading-tight">{name}</h4>
  </div>
)

const Card = ({ children, className = '' }) => (
  <div className={`rounded-2xl border-[1.5px] border-gold bg-gradient-to-br from-[#fffaf0] to-[#fbe9b4] px-4 py-5 shadow-[inset_0_0_0_4px_#fff8e0,inset_0_0_0_5px_rgba(201,150,43,.4),0_12px_26px_rgba(109,15,28,.14)] ${className}`}>
    {children}
  </div>
)

/** iPhone / iPad (incl. iPadOS that reports as a Mac) */
const isIOS = () =>
  typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))

/* ------------------------------ main component ------------------------------ */
export default function Invitation({ ready }) {
  const { images, couple, event, venue, feast, invitedBy } = d
  const { w: vw } = useViewport()
  const ios = isIOS()

  return (
    <main className="relative isolate min-h-screen w-full overflow-hidden bg-[radial-gradient(110%_50%_at_50%_0,#fffbe8,transparent_70%),linear-gradient(180deg,#fff4d6,#f6e0a2)] text-center">
      <div className="pointer-events-none absolute inset-y-3 left-[calc(var(--tree-w)+4px)] right-[calc(var(--tree-w)+4px)] border-[1.5px] border-gold shadow-[inset_0_0_0_5px_#fff6d8,inset_0_0_0_6px_rgba(201,150,43,.55)]" />
      <Decorations />
      <div className="mx-auto max-w-[760px] px-[calc(var(--tree-w)+16px)] pb-[130px] min-[900px]:px-10" style={{ paddingTop: headerHeight(vw) + 18 }}>

      <Reveal ready={ready} className="flex flex-wrap justify-center gap-x-4 gap-y-1 font-cinzel text-[11px] tracking-[0.12em] sm:text-[13px]">
        {d.blessings.map((b) => <span key={b}>{b}</span>)}
      </Reveal>

      <Reveal ready={ready} from="zoom" delay={0.25}>
        <img src={images.ganesha} alt="Lord Ganesha" className="mx-auto mt-3 w-[min(86%,330px)] animate-floaty drop-shadow-[0_6px_10px_rgba(109,15,28,0.25)]" />
      </Reveal>

      <Reveal ready={ready}>
        <h1 className="gold-text mb-1 mt-4 font-script text-[clamp(40px,11vw,64px)] leading-[1.15]">{d.heading}</h1>
        <p className="text-[17px] italic text-[#8a5a2a]">{d.taglines[0]}</p>
        <p className="mt-2.5 text-[15px] italic text-[#8a5a2a]">{d.taglines[1]}</p>
      </Reveal>

      <Ornament ready={ready} />

      <Reveal ready={ready}>
        <p>
          On <b className="font-semibold">{event.dayLabel}</b>, at <b className="font-semibold">{event.timeLabel}</b>, {event.muhurtham}
          <br /><span className="text-[15px] italic text-[#8a5a2a]">{event.samvatsara}</span>
        </p>
      </Reveal>
      <Reveal ready={ready} from="zoom"><Countdown target={event.countdownTarget} /></Reveal>

      <Ornament ready={ready} />

      <Reveal ready={ready} from="zoom" className="rounded-[26px] border-[1.5px] border-gold bg-[radial-gradient(circle_at_50%_30%,#fffdf0,#f9e7b0)] px-3 pb-6 pt-8 shadow-[inset_0_0_0_5px_#fff8e0,inset_0_0_0_6px_rgba(201,150,43,.5),0_24px_50px_rgba(109,15,28,.2)]">
        <div className="flex items-center justify-center">
          <Portrait src={images.groom} name={couple.groom.shortName} alt={`Portrait of ${couple.groom.shortName}`} />
          <svg viewBox="-100 -100 200 200" aria-hidden="true" className="z-10 -mx-3.5 h-16 w-16 animate-spin-slow drop-shadow-lg"><use href="#mg" x="-100" y="-100" width="200" height="200" /></svg>
          <Portrait src={images.bride} name={couple.bride.shortName} alt={`Portrait of ${couple.bride.shortName}`} />
        </div>
      </Reveal>

      <Reveal ready={ready} className="mt-6"><p>{couple.groom.relation}</p></Reveal>
      <NameLine text={couple.groom.fullName} ready={ready} />
      <Reveal ready={ready}><p className="-mt-1 font-cinzel text-xs tracking-[0.14em]">{couple.groom.degree}</p></Reveal>
      <Reveal ready={ready} from="zoom"><span className="block font-script text-[42px] text-gold animate-floaty">&amp;</span></Reveal>
      <Reveal ready={ready}><p className="-mt-1.5">{couple.connector}</p></Reveal>
      <NameLine text={couple.bride.fullName} ready={ready} />
      <Reveal ready={ready}>
        <p className="-mt-1 font-cinzel text-xs tracking-[0.14em]">{couple.bride.degree}</p>
        <p className="mt-1.5 text-[17px] italic text-[#8a5a2a]">{couple.bride.parents}</p>
      </Reveal>

      <Ornament ready={ready} />

      <Reveal ready={ready} from="left"><p className="text-lg">{d.invitation}</p></Reveal>
      <Reveal ready={ready} from="right" className="mt-6">
        <Pill>{d.withBlessingsOf.label}</Pill>
        <p className="mt-2.5 font-semibold">{d.withBlessingsOf.names}</p>
      </Reveal>

      <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-[1.35fr_1fr]">
        <Reveal ready={ready} from="left">
          <Card className="h-full">
            <h3 className="font-cinzel text-[15px] font-semibold tracking-[0.12em]">{venue.title}</h3>
            <p className="mt-2 text-[17px] leading-snug">{venue.address}</p>
            <a href={ios ? `https://maps.apple.com/?q=${encodeURIComponent(venue.mapsQuery)}` : venue.mapsUrl}
               {...(ios ? {} : { target: '_blank', rel: 'noopener noreferrer' })}
               className="mt-3 inline-block rounded-full bg-gradient-to-b from-gold-light to-gold px-6 py-2 font-cinzel text-xs font-semibold tracking-[0.12em] text-maroon-dark shadow-[0_4px_12px_rgba(201,150,43,.4)] transition hover:-translate-y-0.5 hover:scale-105 focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-maroon">
              {venue.buttonText}
            </a>
          </Card>
        </Reveal>
        <Reveal ready={ready} from="right" delay={0.2}>
          <Card className="h-full">
            <h3 className="font-cinzel text-[15px] font-semibold tracking-[0.12em]">{feast.title}</h3>
            <p className="mt-2.5 text-[17px]">{feast.day}<br />{feast.date}<br /><b className="font-semibold">{feast.time}</b></p>
          </Card>
        </Reveal>
      </div>

      <Ornament ready={ready}><Pill>{invitedBy.label}</Pill></Ornament>

      <Reveal ready={ready} from="zoom">
        <div className="gold-text font-script text-[clamp(28px,8vw,38px)] leading-[1.2]">
          {invitedBy.names.map((n) => <div key={n}>{n}</div>)}
        </div>
        <p className="mt-2 text-[19px] italic text-[#8a5a2a]">{invitedBy.note}</p>
      </Reveal>
      </div>
    </main>
  )
}
