import { Suspense, useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import Lenis from 'lenis';
import { MathUtils } from 'three';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/500-italic.css';
import '@fontsource/cormorant-garamond/700.css';
import '@fontsource/great-vibes/400.css';
import '@fontsource/noto-serif-telugu/600.css';
import './styles.css';
import Scene from './Scene';
import { S, N, T, STEP } from './store';
import { C, CARDS, MAP_URL, MAP_EMBED } from './config';

const ss = MathUtils.smoothstep;
const LOW = matchMedia('(pointer:coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4;
const Names = () => <h1 className="names">{C.groom} <i>&amp;</i> {C.bride}</h1>;

function Countdown() {
  const [n, setN] = useState(Date.now());
  useEffect(() => { const i = setInterval(() => setN(Date.now()), 1000); return () => clearInterval(i); }, []);
  const d = Math.max(0, new Date(C.date) - n), v = [['Days', d / 864e5], ['Hours', (d / 36e5) % 24], ['Min', (d / 6e4) % 60], ['Sec', (d / 1e3) % 60]];
  return <div id="cd">{v.map(([l, x]) => <div key={l}><b>{String(Math.floor(x)).padStart(2, '0')}</b><span>{l}</span></div>)}</div>;
}

function Body({ i, on }) {
  if (i === 0) return <><p className="lead">{C.dateText}</p><p className="lead">{C.time}</p><Countdown /><p className="sm" style={{ marginTop: 22 }}>Together with our families, we cordially invite you to bless the couple at their wedding.</p><p className="sm" style={{ marginTop: 14 }}>May love, harmony and joy guide this beautiful journey, and may your blessings make our celebration complete.</p></>;
  if (i === 1) return <div className="grid"><div><h3>విందు · Vindu (Lunch)</h3><p>{C.dateText}<br />11:00 AM</p></div><div><h3>సుముహూర్తము · Suhurtham</h3><p>{C.dateText}<br />8:34 PM</p></div></div>;
    if (i === 2) return <><p className="sm">{C.groom}, B.Tech, S/o</p><p className="fam">{C.fam1}</p><div className="amp">&amp;</div><p className="sm">{C.bride}, B.Sc, D/o</p><p className="fam">{C.fam2}</p><p className="sm" style={{ marginTop: 22, letterSpacing: '.18em' }}>WITH BEST COMPLIMENTS FROM</p>{C.compliments.map((c) => <p key={c} className="sm">{c}</p>)}</>;
  return <><p className="lead">{C.venueFull}</p><p className="sm">With joy and blessings, the families look forward to celebrating with you.</p><div className="map-wrap">{on && <iframe title="Wedding venue map" src={MAP_EMBED} />}</div><a className="btn" href={MAP_URL} target="_blank" rel="noopener noreferrer">OPEN IN GOOGLE MAPS</a></>;
}

export default function App() {
  const [sel, setSel] = useState(null), [shown, setShown] = useState(0), [music, setMusic] = useState(false), [lite, setLite] = useState(LOW);
  const stage = useRef(), cw = useRef(), hud = useRef(), audio = useRef(), lenis = useRef(), fadeT = useRef(), ld = useRef(), started = useRef(false);

  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; // a refresh always starts from the cover, so the hand hint plays every time
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const l = (lenis.current = new Lenis({ lerp: reduce ? 1 : 0.085, wheelMultiplier: 0.9 }));
    const range = () => stage.current.offsetHeight - innerHeight;
    let pp = 0, snapping = false; const html = document.documentElement, ease = (x) => (x < .5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
    const play = (f, dur) => { // any small scroll / swipe plays the whole opening by itself (and rewinds it if the user goes back up)
      snapping = true; html.style.overflow = 'hidden';
      l.scrollTo(stage.current.offsetTop + f * range(), { duration: dur, easing: ease, force: true, lock: true, onComplete: () => { snapping = false; html.style.overflow = ''; S.user = S.last = performance.now(); } });
    };
    const upd = () => {
      S.p = MathUtils.clamp((scrollY - stage.current.offsetTop) / range(), 0, 1); if (performance.now() > S.autoUntil) S.last = performance.now();
      if (!snapping && S.sel < 0 && S.p > .004 && S.p < T.orbit[0] - .01) { if (S.p > pp) play(T.orbit[0], 3.4); else if (S.p < pp) play(0, 1.8); }
      pp = S.p;
    };
    const tgt = (j) => stage.current.offsetTop + (T.orbit[0] + (j / (N - 1)) * (T.orbit[1] - T.orbit[0])) * range();
    S.goTo = (i) => { const d = Math.round(S.drag / STEP); l.scrollTo(tgt((((i - d) % N) + N) % N), { duration: 1.6 }); };
    S.openCard = (i) => { S.sel = i; setShown(i); setSel(i); S.goTo(i); document.body.classList.add('locked'); };
    const adv = () => { // auto-advance to the next card
      const now = performance.now(), jc = Math.round(MathUtils.clamp((S.p - T.orbit[0]) / (T.orbit[1] - T.orbit[0]), 0, 1) * (N - 1));
      if (jc < N - 1) { S.autoUntil = now + 1700; l.scrollTo(tgt(jc + 1), { duration: 1.3 }); } else { S.autoUntil = now + 400; S.drag += Math.PI * 2; l.scrollTo(tgt(0), { immediate: true }); }
    };
    const EV = ['wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown'], mark = () => { S.user = S.last = performance.now(); };
    EV.forEach((e) => addEventListener(e, mark, { passive: true }));
    addEventListener('scroll', upd, { passive: true }); scrollTo(0, 0); upd();
    const q = (s) => hud.current.querySelector(s), intro = q('.intro'), hint = q('.scrollhint'), top = q('.top'), cap = q('.cap'), title = q('.cap h3'), dots = [...hud.current.querySelectorAll('.dots button')];
    let id, last = -1, gone = false; const t0 = performance.now();
    const loop = (t) => {
      l.raf(t); { const now = performance.now(); if (S.p > T.orbit[0] - .005 && S.p < T.fade[0] - .01 && !S.holding && !S.hintOn && S.sel < 0 && now - S.user > 2200 && now - S.last > 1200) { if (now - S.advAt > 2000) { S.advAt = now; adv(); } } else S.advAt = now; }
      { const age = performance.now() - t0; if (!gone && ld.current && age >= 2000 && (S.ready || age >= 6000)) { gone = true; ld.current.classList.add('gone'); document.body.classList.remove('locked'); S.user = S.last = performance.now(); } } const p = S.p, io = 1 - ss(p, .02, .09), mid = ss(p, .3, .4);
      intro.style.opacity = hint.style.opacity = io; intro.style.transform = `translateY(${-p * 300}px)`; top.style.opacity = cap.style.opacity = mid;
      cw.current.style.opacity = 1 - 0.72 * ss(p, T.fade[0], 1);
      if (S.active !== last) { last = S.active; title.textContent = CARDS[last].title; dots.forEach((d, i) => d.classList.toggle('on', i === last)); }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(id); l.destroy(); removeEventListener('scroll', upd); EV.forEach((e) => removeEventListener(e, mark)); };
  }, []);


  useEffect(() => { document.body.classList.add('locked'); return () => document.body.classList.remove('locked'); }, []); // page is held on the splash for 2 seconds, then it fades out by itself
  const close = () => { S.sel = -1; setSel(null); document.body.classList.remove('locked'); S.user = S.last = performance.now(); };
  useEffect(() => { const k = (e) => e.key === 'Escape' && sel != null && close(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [sel]);
  const play = (on) => {
    const a = audio.current; clearInterval(fadeT.current); setMusic(on);
    if (on) { a.volume = 0; a.play().catch(() => setMusic(false)); fadeT.current = setInterval(() => { a.volume = Math.min(0.7, a.volume + 0.03); if (a.volume >= 0.7) clearInterval(fadeT.current); }, 80); }
    else fadeT.current = setInterval(() => { a.volume = Math.max(0, a.volume - 0.05); if (a.volume <= 0) { a.pause(); clearInterval(fadeT.current); } }, 60);
  };
  useEffect(() => { // browsers only allow audio after a tap/click/key: start music on the first one
    const go = () => { if (!started.current) { started.current = true; play(true); } off(); };
    const ev = ['pointerdown', 'touchend', 'keydown'], off = () => ev.forEach((e) => removeEventListener(e, go));
    ev.forEach((e) => addEventListener(e, go, { passive: true })); return off;
  }, []);

  return (
    <>
      <div className="canvas-wrap" ref={cw}>
        <Canvas dpr={[1.5, 2]} camera={{ fov: 36, position: [0, 0, 9.6], near: 0.1, far: 60 }} gl={{ antialias: true, powerPreference: 'high-performance' }}>
          <PerformanceMonitor onDecline={() => setLite(true)} />
          <Suspense fallback={null}><Scene lite={lite} /></Suspense>
        </Canvas>
      </div>
      <div className="hud" ref={hud}>
        <div className="intro"><small>You are cordially invited</small><Names /></div>
        <div className="scrollhint"><div className="arrows"><i /><i /><i /></div><span>Scroll or swipe to open</span></div>
        <div className="top"><Names /></div>
        <div className="cap"><h3 /><div className="dots">{CARDS.map((c, i) => <button key={i} aria-label={c.title} onClick={() => S.goTo(i)} />)}</div><p className="tip">Tap a card to open</p></div>
      </div>
      <main><div className="stage" ref={stage} /></main>
      <div className={'sheet' + (sel != null ? ' on' : '')} data-lenis-prevent onClick={close} aria-hidden={sel == null}>
        <div className="panel" role="dialog" aria-modal="true" aria-label={CARDS[shown].title} onClick={(e) => e.stopPropagation()}>
          <button className="x" aria-label="Close" onClick={close}><svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" fill="none" /></svg></button>
          <div className="pbody"><small className="eb">{CARDS[shown].eyebrow}</small><h2>{CARDS[shown].title}</h2><i className="dv" /><Body i={shown} on={sel != null} /></div>
        </div>
      </div>
      <audio ref={audio} src="/assets/music/wedding.mp3" loop preload="auto" />
      <button className="music" onClick={() => play(!(music && !audio.current.paused))} aria-pressed={music} aria-label={music ? 'Mute music' : 'Play music'}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9.5v5h3.6L13 19V5L7.6 9.5H4z" fill="currentColor" />{music ? <><path d="M16.2 9a4.2 4.2 0 010 6" /><path d="M18.8 6.3a8 8 0 010 11.4" /></> : <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />}</svg>
      </button>
      <div className="splash" ref={ld}><small style={{ letterSpacing: '.35em', color: 'var(--gold)' }}>THE WEDDING OF</small><Names /><div className="bar"><b /></div></div>
    </>
  );
}
