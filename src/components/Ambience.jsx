import { useState } from 'react'
import FlowerFall from './FlowerFall'

function MusicToggle({ music }) {
  const [on, setOn] = useState(music.playing)
  return (
    <button
      type="button"
      onClick={() => setOn(music.toggle())}
      aria-pressed={on}
      aria-label={on ? 'Mute music' : 'Play music'}
      className="fixed bottom-[92px] right-[calc(var(--tree-w)+8px)] z-[56] grid h-10 w-10 place-items-center rounded-full border border-gold-light bg-maroon text-gold-light shadow-[0_4px_14px_rgba(0,0,0,0.4)] transition active:scale-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-maroon"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        {on ? <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
      </svg>
    </button>
  )
}

/** Falling 3D flowers + music button, shown once the doors have started to open. */
export default function Ambience({ active, music }) {
  return (
    <>
      <FlowerFall active={active} />
      {active && <MusicToggle music={music} />}
    </>
  )
}
