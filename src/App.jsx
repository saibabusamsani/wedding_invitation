import { useEffect, useMemo, useState } from 'react'
import TempleGate from './components/TempleGate'
import Invitation from './components/Invitation'
import Ambience from './components/Ambience'
import { FlowerDefs, BananaTrees } from './components/Decorations'
import { createMusic } from './audio/templeMusic'
import { weddingData } from './data/weddingData'

/** phase: closed → opening (doors moving) → open (gate removed) */
export default function App() {
  const [phase, setPhase] = useState('closed')
  const [revealed, setRevealed] = useState(false)
  const music = useMemo(() => createMusic(weddingData.music), [])

  // Lock page scroll until the doors are fully open.
  useEffect(() => {
    document.body.style.overflow = phase === 'open' ? '' : 'hidden'
  }, [phase])

  // The tap on "Open Here" is the user gesture that lets the browser play audio.
  const handleOpening = () => {
    music.start()
    setPhase('opening')
    setTimeout(() => setRevealed(true), 1300) // reveal once the doors are visibly apart
  }
  const handleOpened = () => setPhase('open')

  return (
    <>
      <FlowerDefs />
      <Invitation ready={revealed} />
      <Ambience active={phase !== 'closed'} music={music} />
      <BananaTrees />
      {phase !== 'open' && <TempleGate onOpening={handleOpening} onOpened={handleOpened} />}
    </>
  )
}
