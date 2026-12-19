"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useProgress } from "@react-three/drei";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState } from "react";
import { STOPS, ZONES, locate } from "./layout";
import { craft, look, meter, useHangar, walk } from "./store";
import { support } from "./support";
import css from "./hangar.module.css";

const Scene = dynamic(() => import("./Scene"), { ssr: false });
const PHOTOS_FROM = STOPS.findIndex((s) => s.id === "toolbox");
const LAST = STOPS.length - 1;
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const move = () => window.dispatchEvent(new Event("hangar:move"));

let lenis = null;
const SLOW_LOAD = 20000; // ms before the loading screen offers the light version

const lite = (why) => {
  console.warn("Hangar: showing the light version,", why);
  useHangar.setState({ mode: "lite" });
};

/** If the 3D fails, the page keeps working over a still picture of the hangar. */
class Guard extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { lite(error?.message ?? "error"); }
  render() { return this.state.failed ? null : this.props.children; }
}

function Loading() {
  const ready = useHangar((s) => s.ready.hangar && s.ready.aircraft);
  const { progress } = useProgress();
  const [slow, setSlow] = useState(false);
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_LOAD);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setGone(true), 700); // after the fade
    return () => clearTimeout(timer);
  }, [ready]);
  if (gone) return null;
  return (
    <div className={css.loading} data-done={ready || undefined} role="status" aria-live="polite">
      <p>Opening the hangar</p>
      <div className={css.track}><span style={{ transform: `scaleX(${Math.max(0.04, progress / 100)})` }} /></div>
      <small>{Math.round(progress)}%</small>
      {slow && !ready && <button type="button" onClick={() => lite("slow")}>Use the light version</button>}
    </div>
  );
}

/** Small drawn sign for "turn the view round": an orbit with an arrow. */
const Orbit = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="12" cy="12" rx="9.5" ry="4.5" strokeDasharray="44 8" />
    <path d="M17.6 6.8l3.1 1.6-1.4 3.1" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </svg>
);

let touring = 0; // which replay of the tour is running; 0 = none

// Where an element starts on the page, from the real scroll position: Lenis's own value can lag one
// frame behind a jump it has not heard of yet, and would send the scroll short.
const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
const scrollTo = (target, duration) => {
  const top = typeof target === "number" ? target : topOf(target);
  if (lenis) lenis.scrollTo(top, { duration, force: true });
  else window.scrollTo({ top, behavior: "instant" });
};
const pageEnd = () => lenis?.limit ?? document.documentElement.scrollHeight - window.innerHeight;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Stops a replay of the tour, if one is running. */
export function stopTour() {
  if (!touring) return;
  touring = 0;
  useHangar.setState({ touring: false });
}

export function setRoam(on) {
  stopTour();
  useHangar.setState({ roam: on, plan: false, turned: false });
}

/** Plays the whole tour again by itself: every stop, a pause to read, then the takeoff. Any input stops it. */
export async function tour() {
  const run = (touring = performance.now());
  useHangar.setState({ touring: true, roam: false, plan: false });
  go("aircraft", true);
  for (let i = 1; i <= LAST; i++) {
    await sleep(i === 1 ? 2200 : STOPS[i - 1].zone === "desk" && i > 3 ? 2400 : 3000);
    if (touring !== run) return;
    const el = document.getElementById(STOPS[i].id);
    scrollTo(el, 1.8);
  }
  await sleep(2600);
  if (touring !== run) return;
  scrollTo(pageEnd(), 6);
  await sleep(6400);
  if (touring === run) stopTour();
}

// Short hops scroll there. Long ones cut across the hangar instead of
// replaying every stop on the way.
export function go(id, keepTour = false) {
  const index = STOPS.findIndex((s) => s.id === id);
  const el = document.getElementById(id);
  if (index < 0 || !el) return;
  if (!keepTour) stopTour();
  useHangar.setState({ plan: false, roam: false });
  const far = Math.abs(index - walk.index) > 1;
  if (far && walk.pose && !calm()) walk.jump = { pose: walk.pose, since: performance.now() };
  const top = topOf(el);
  if (lenis && !far) lenis.scrollTo(top, { duration: 1.4 });
  else if (lenis) lenis.scrollTo(top, { immediate: true, force: true });
  else window.scrollTo({ top, behavior: "instant" });
  move();
}

export default function HangarStage() {
  const zone = useHangar((s) => STOPS[s.stop].zone);
  const plan = useHangar((s) => s.plan);
  const mode = useHangar((s) => s.mode);
  const quality = useHangar((s) => s.quality);
  const roam = useHangar((s) => s.roam);
  const tourOn = useHangar((s) => s.touring);
  const turned = useHangar((s) => s.turned);
  const dragged = useHangar((s) => s.dragged);
  const stats = useRef(null);

  useEffect(() => useHangar.subscribe((s, was) => {
    if (s.roam === was.roam) return;
    Object.assign(look, { turn: 0, tilt: 0, zoom: 1 });
    if (s.roam) lenis?.stop();
    else lenis?.start();
    move();
  }), []);

  // The menu's marker, a painted bar under the place the visitor is in, slides there.
  const nav = useRef(null);
  const marker = useRef(null);
  useEffect(() => {
    const place = () => {
      const link = nav.current?.querySelector('[aria-current="true"], [aria-pressed="true"]');
      if (!link || !marker.current) return;
      marker.current.style.width = `${link.offsetWidth}px`;
      marker.current.style.transform = `translateX(${link.offsetLeft}px)`;
      marker.current.style.opacity = "1";
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [zone, roam]);

  useEffect(() => {
    let alive = true;
    support().then((r) => {
      if (!alive) return;
      if (r.mode === "lite") lite(r.why);
      else useHangar.setState({ mode: "3d", ...(r.low && { quality: "low" }) });
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const still = calm();
    const sections = STOPS.map((s) => document.getElementById(s.id));
    let boxes = [];
    let lastY = window.scrollY, way0 = 1, settle = 0;

    const update = () => {
      const place = locate(window.scrollY, window.innerHeight, boxes);
      if (still) {
        // Reduced motion: cut from stop to stop, no travelling and no takeoff.
        place.index = Math.min(STOPS.length - 1, place.index + Math.round(place.travel));
        place.travel = 0;
        place.local = 0;
      }
      Object.assign(walk, place);
      const stop = place.index + Math.round(place.travel);
      const { stop: was, wallSeen, apart } = useHangar.getState();
      if (stop !== was || (stop >= PHOTOS_FROM && !wallSeen)) {
        // Leaving the Quadplane stop puts a taken-apart aircraft back together, part by part,
        // and sends a flown aircraft home: over its cart, nose to the door, the short way round.
        const away = STOPS[was].id === "quadplane" && STOPS[stop].id !== "quadplane";
        useHangar.setState({
          stop, wallSeen: wallSeen || stop >= PHOTOS_FROM, ...(apart && away && { apart: false }),
          ...(away && { pilot: { x: 0, y: 0, z: 0, yaw: Math.round(craft.yaw / 360) * 360 }, flying: false, limit: false }),
        });
      }
      move();
      // The takeoff never strands the visitor halfway: once the scrolling stops, it finishes the way it was going.
      const y = window.scrollY;
      const way = Math.sign(y - lastY) || way0;
      lastY = y;
      way0 = way;
      clearTimeout(settle);
      if (still || place.index !== LAST || place.travel) return;
      settle = setTimeout(() => {
        if (touring || useHangar.getState().roam || walk.index !== LAST) return;
        const k = walk.local;
        if (k <= 0.02 || k >= 0.98) return;
        if (way > 0) scrollTo(pageEnd(), 0.8 + 2.4 * (1 - k));
        else scrollTo(boxes[LAST].top, 0.6 + 1.6 * k);
      }, 450);
    };
    const measure = () => {
      // Text taller than the screen scrolls into view first, then pins by its bottom edge.
      for (const { firstElementChild: pin } of sections) pin.style.top = `${Math.min(0, window.innerHeight - pin.offsetHeight)}px`;
      boxes = sections.map((el) => ({ top: el.offsetTop, height: el.offsetHeight }));
      update();
    };

    const sizes = new ResizeObserver(measure);
    sections.forEach((el) => sizes.observe(el));
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", update, { passive: true });
    measure();
    if (!still) lenis = new Lenis({ autoRaf: true });

    const links = (e) => {
      const id = e.target.closest?.('a[href^="#"]')?.hash.slice(1);
      if (!id || !STOPS.some((s) => s.id === id)) return;
      e.preventDefault();
      go(id);
    };
    document.addEventListener("click", links);

    // Any input of the visitor's own ends a replay of the tour.
    const interrupt = (e) => {
      if (!touring || (e.type === "keydown" && e.key === "Tab")) return;
      if (e.target.closest?.("[data-tour]")) return;
      stopTour();
    };
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.addEventListener(type, interrupt, { passive: true });
    const escape = (e) => { if (e.key === "Escape" && useHangar.getState().roam) setRoam(false); };
    window.addEventListener("keydown", escape);

    // Each panel's lines come in one after another the first time it shows.
    const root = document.querySelector(`.${css.walk}`);
    root?.setAttribute("data-reveal", "");
    const seen = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.setAttribute("data-in", ""); seen.unobserve(e.target); }
    }, { threshold: 0.25 });
    root?.querySelectorAll(`.${css.panel}`).forEach((el) => seen.observe(el));

    const timer = setInterval(() => {
      if (stats.current) stats.current.textContent = `${meter.fps || "–"} fps · ${meter.calls} draw calls · ${Math.round(meter.triangles / 1000)}k triangles · ${useHangar.getState().quality}`;
    }, 400);
    return () => {
      sizes.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", update);
      document.removeEventListener("click", links);
      for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.removeEventListener(type, interrupt);
      window.removeEventListener("keydown", escape);
      seen.disconnect();
      clearTimeout(settle);
      stopTour();
      clearInterval(timer);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  return (
    <>
      <div className={css.stage} data-mode={mode} data-quality={quality} data-roam={roam || undefined} data-orbit={zone === "aircraft" || undefined}>
        {mode === "3d" && <Guard><Scene go={go} /></Guard>}
      </div>
      {mode === "3d" && <Loading />}
      <header className={css.bar}>
        <a className={css.mark} href="#aircraft">Muhammad Pramudito</a>
        <nav className={css.nav} aria-label="Hangar" ref={nav}>
          <span className={css.marker} ref={marker} aria-hidden="true" />
          {ZONES.map((z, i) => (
            <a key={z.id} href={`#${z.id}`} aria-current={z.id === zone && !roam ? "true" : undefined}>
              <b className={css.bay}>{String(i + 1).padStart(2, "0")}</b>
              <span>{z.long && <span className={css.long}>{z.long} </span>}{z.label}</span>
            </a>
          ))}
          {mode === "3d" && (
            <button type="button" aria-pressed={roam} title="Look round the whole hangar freely" onClick={() => setRoam(!roam)}>
              <b className={css.bay}>360°</b>
              <span className={css.long}>view</span>
            </button>
          )}
        </nav>
      </header>
      {mode === "3d" && (
        <div className={css.dock} aria-live="polite" data-tour>
          {roam ? (
            <>
              <span>Free roam: drag to look around, zoom with the wheel or a pinch</span>
              <button type="button" onClick={() => setRoam(false)}>Back to the tour</button>
            </>
          ) : tourOn ? (
            <>
              <span>Replaying the tour</span>
              <button type="button" onClick={stopTour}>Stop</button>
            </>
          ) : zone === "aircraft" ? (
            <>
              {/* shown until the visitor has tried it once */}
              {!dragged && <span className={css.hint360}><Orbit />Drag to look around</span>}
              {turned && <button type="button" onClick={() => { Object.assign(look, { turn: Math.round(look.turn / (2 * Math.PI)) * 2 * Math.PI, tilt: 0, zoom: 1 }); useHangar.setState({ turned: false }); move(); }}>Reset view</button>}
            </>
          ) : null}
        </div>
      )}
      <div className={css.review} hidden={mode !== "3d"}>
        <button type="button" aria-pressed={plan} onClick={() => useHangar.setState({ plan: !plan })}>
          {plan ? "Tutup denah" : "Lihat denah"}
        </button>
        <span ref={stats} />
      </div>
    </>
  );
}
