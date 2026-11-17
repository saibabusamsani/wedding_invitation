/**
 * Background music for the invitation.
 *  - If `src` is given (e.g. '/audio/wedding.mp3'), that file is looped.
 *  - Otherwise a soft Indian-style ambience is synthesised with the Web Audio API
 *    (tanpura drone + flute-like melody in raga Mohanam + temple bell). No files needed.
 * start() must be called from a user gesture (the "Open Here" tap).
 */
const SA = 146.83 // D3
const MOHANAM = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3] // Sa Ri Ga Pa Da
const PHRASE = [ // [scale index (5 = upper Sa, null = rest), beats]
  [0, 1], [1, 0.5], [2, 1.5], [3, 1], [2, 0.5], [1, 1], [0, 2], [null, 1],
  [2, 1], [3, 0.5], [4, 1.5], [5, 1], [4, 0.5], [3, 1], [2, 1.5], [0, 2],
  [3, 1], [4, 0.5], [5, 1.5], [6, 1], [5, 0.5], [4, 1], [3, 1.5], [2, 1], [0, 2.5], [null, 1],
]
const freq = (i) => SA * 2 * (MOHANAM[i % 5] * 2 ** Math.floor(i / 5))

function createSynth(volume) {
  let ctx, master, reverb, timer, next = 0, beat = 0, noteIdx = 0, noteEnd = 0
  const BEAT = 0.8

  const env = (g, t, a, peak, dur) => {
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(peak, t + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  }
  const send = (node) => { node.connect(master); node.connect(reverb) }

  function pluck(f, t, peak = 0.05) { // tanpura string
    const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain()
    o.type = 'sawtooth'; o.frequency.value = f
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(1800, t); lp.frequency.exponentialRampToValueAtTime(300, t + 3)
    env(g, t, 0.02, peak, 3.6); o.connect(lp); lp.connect(g); send(g); o.start(t); o.stop(t + 3.8)
  }
  function flute(f, t, dur) {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain()
    o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2
    lfo.frequency.value = 5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency)
    const g2 = ctx.createGain(); g2.gain.value = 0.18; o2.connect(g2); g2.connect(g); o.connect(g)
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1, t + 0.12)
    g.gain.setValueAtTime(0.1, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25)
    send(g); ;[o, o2, lfo].forEach((x) => { x.start(t); x.stop(t + dur + 0.3) })
  }
  function bell(t) {
    ;[1568, 2349].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f
      env(g, t, 0.005, 0.025 / (i + 1), 3.2); o.connect(g); send(g); o.start(t); o.stop(t + 3.3)
    })
  }

  function schedule() {
    while (next < ctx.currentTime + 0.25) {
      const b = beat % 4 // tanpura cycle: Pa  Sa'  Sa'  Sa(low)
      pluck([SA * 1.5, SA * 2, SA * 2, SA][b], next)
      if (next >= noteEnd) {
        const [deg, len] = PHRASE[noteIdx % PHRASE.length]
        if (deg !== null) flute(freq(deg), next, len * BEAT)
        noteEnd = next + len * BEAT; noteIdx++
      }
      if (beat % 16 === 0) bell(next)
      next += BEAT; beat++
    }
  }

  return {
    start() {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)()
        master = ctx.createGain(); master.gain.value = 0.0001; master.connect(ctx.destination)
        const len = ctx.sampleRate * 2.8, buf = ctx.createBuffer(2, len, ctx.sampleRate)
        for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.5 }
        const conv = ctx.createConvolver(); conv.buffer = buf
        reverb = ctx.createGain(); reverb.gain.value = 0.55; reverb.connect(conv); conv.connect(master)
        next = ctx.currentTime + 0.1; timer = setInterval(schedule, 80)
      }
      ctx.resume(); master.gain.cancelScheduledValues(ctx.currentTime)
      master.gain.setTargetAtTime(volume, ctx.currentTime, 1.2) // gentle fade-in
    },
    pause() { master?.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.2); setTimeout(() => ctx.suspend(), 700) },
    destroy() { clearInterval(timer); ctx?.close() },
  }
}

function createFile(src, volume, fallback) {
  const a = new Audio(src); a.loop = true; a.volume = volume; a.preload = 'auto'
  let failed = false
  a.addEventListener('error', () => { failed = true; fallback.start() })
  return {
    start() { a.play().catch(() => { failed = true; fallback.start() }) },
    pause() { failed ? fallback.pause() : a.pause() },
    destroy() { a.pause() },
  }
}

export function createMusic({ src = '', volume = 0.7 } = {}) {
  const synth = createSynth(volume)
  const engine = src ? createFile(src, volume, synth) : synth
  let playing = false
  return {
    get playing() { return playing },
    start() { engine.start(); playing = true },
    toggle() { playing ? engine.pause() : engine.start(); playing = !playing; return playing },
    destroy() { engine.destroy() },
  }
}
