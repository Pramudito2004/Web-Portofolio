"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useProgress } from "@react-three/drei";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState } from "react";
import { setPage } from "./helm";
import { STOPS, ZONES, latch, locate, resting } from "./layout";
import { craft, look, meter, useHangar, walk } from "./store";
import { applyNight, savedNight } from "./night";
import { calm } from "./calm";
import { support } from "./support";
import SpeedTest from "./SpeedTest";
import css from "./hangar.module.css";

const Scene = dynamic(() => import("./Scene"), { ssr: false });
const PHOTOS_FROM = STOPS.findIndex((s) => s.id === "toolbox");
const LAST = STOPS.length - 1;
const GLIDE = 18; // how quickly the camera closes in on the finger: two thirds of the way in 60 ms
const ARRIVE = 4; // px: a link ends this far inside its stop, clear of the way to its neighbour
const move = () => window.dispatchEvent(new Event("hangar:move"));

let lenis = null;
let bound = { index: -1, until: 0 }; // the stop a hop by link is on its way to
let pin = null; // where the visitor's finger put the page to rest (helm.js), while a phone's own momentum may still carry it off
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
  // a saved night opens straight into the night: the loading screen waits for its light too
  const ready = useHangar((s) => s.ready.hangar && s.ready.aircraft && (!s.night || (s.nightReady.maps && s.nightReady.props)));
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
// Reset view: a ring with an arrow head, the view coming back round to its own angle.
const Recentre = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3.5 9a5.5 5.5 0 1 0 1.8-4.1" />
    <path d="M3.2 2.6v2.8H6" />
  </svg>
);

const Orbit = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="12" cy="12" rx="9.5" ry="4.5" strokeDasharray="44 8" />
    <path d="M17.6 6.8l3.1 1.6-1.4 3.1" />
    <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
  </svg>
);

/** A crescent: the sign for night mode. Filled when it is on. */
const Moon = ({ on }) => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M15.6 12.6A6.6 6.6 0 0 1 7.4 4.4a6.6 6.6 0 1 0 8.2 8.2Z" />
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
/** The same at once, without travelling. Not through Lenis: it skips a jump to where it believes the page already is. */
const cutTo = (top) => {
  window.scrollTo({ top, behavior: "instant" });
  lenis?.reset();
};
const pageEnd = () => lenis?.limit ?? document.documentElement.scrollHeight - window.innerHeight;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Stops a replay of the tour, if one is running. */
export function stopTour() {
  if (!touring) return;
  touring = 0;
  // The replay's own smooth scroll stops where it is. Left running, it kept pulling the page towards
  // its next stop against whatever the visitor did next (Lenis: reset() before anything else scrolls).
  lenis?.reset();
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
  const top = index ? topOf(el) + ARRIVE : 0;
  pin = null;
  bound = { index, until: performance.now() + 1500 };
  if (lenis && !far) lenis.scrollTo(top, { duration: 1.4 });
  else cutTo(top);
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
  const night = useHangar((s) => s.night);
  const probe = useHangar((s) => s.probe);
  const stats = useRef(null);

  // Night mode: the saved choice on arrival, then the page's colours follow the store (night.js).
  useEffect(() => {
    if (savedNight()) useHangar.setState({ night: true });
    if (new URLSearchParams(window.location.search).has("fps")) useHangar.setState({ probe: true });
    return useHangar.subscribe((s, was) => { if (s.night !== was.night) applyNight(s.night); });
  }, []);

  // Choosing a group of the pegboard (StackChips) glides the camera there, level, without the jump's lift.
  useEffect(() => useHangar.subscribe((s, was) => {
    if (s.focus === was.focus || !walk.pose || calm()) return;
    walk.jump = { pose: walk.pose, since: performance.now(), lift: 0 };
    move();
  }), []);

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
    // The screen height the walk is measured in: the small viewport (100svh), which does not change
    // when a phone's address bar slides in and out. window.innerHeight does, and made every stop
    // boundary move under the visitor's finger while scrolling.
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none";
    document.body.appendChild(probe);
    let vh = probe.offsetHeight || window.innerHeight;
    // Only the current stop's caption shows; the others fade out where they are (CSS [data-on]).
    let shown = -1;
    const show = (i) => {
      if (i === shown) return;
      sections[shown]?.removeAttribute("data-on");
      sections[i]?.setAttribute("data-on", "");
      shown = i;
    };

    const stand = (y, force = false) => {
      const place = locate(y, vh, boxes);
      if (walk.held.size && !force) return place; // the visitor has the helm (helm.js)
      if (still) {
        // Reduced motion: cut from stop to stop, no travelling and no takeoff.
        place.index = Math.min(STOPS.length - 1, place.index + Math.round(place.travel));
        place.travel = 0;
        place.local = 0;
      }
      Object.assign(walk, place);
      const { stop: was, wallSeen, apart, view, focus } = useHangar.getState();
      const stop = latch(place.index + place.travel, was);
      show(stop);
      if (stop !== was || (stop >= PHOTOS_FROM && !wallSeen)) {
        // Leaving the Quadplane stop puts a taken-apart aircraft back together, part by part,
        // and sends a flown aircraft home: over its cart, nose to the door, the short way round.
        const away = STOPS[was].id === "quadplane" && STOPS[stop].id !== "quadplane";
        useHangar.setState({
          stop, wallSeen: wallSeen || stop >= PHOTOS_FROM, ...(apart && away && { apart: false }),
          ...(away && { pilot: { x: 0, y: 0, z: 0, yaw: Math.round(craft.yaw / 360) * 360 }, flying: false, limit: false }),
          // Each stop opens on its short bar: a case opened at one stop does not follow the visitor to the next.
          ...(stop !== was && view !== "peek" && { view: "peek" }),
          ...(stop !== was && focus && { focus: null }),
        });
        if (stop !== was) sections[was]?.querySelectorAll("details[data-more]").forEach((d) => { d.open = false; });
      }
      move();
      return place;
    };

    // Lenis smooths the wheel. A finger scrolls the page itself, and its positions arrive in uneven steps;
    // so the camera glides after them, a few hundredths of a second behind, on every animation frame.
    let seen = window.scrollY, chase = 0, then = 0;
    const glide = (t) => {
      const to = window.scrollY;
      seen += (to - seen) * (1 - Math.exp((-GLIDE * Math.min(50, Math.max(0, t - then))) / 1000));
      then = t;
      if (Math.abs(to - seen) < 0.5) seen = to;
      chase = seen === to ? 0 : requestAnimationFrame(glide);
      stand(seen);
    };
    // The visitor takes the helm: everything that still moves the page stops, and a page left partway comes to
    // rest in stop `id`, or the one it was hopping to, or the one whose caption shows. The scroll is there at
    // once and the camera glides in from where it was, so the two have nothing left to pull at each other with.
    const rest = (id) => {
      const hop = performance.now() < bound.until && STOPS[bound.index].zone === "aircraft" ? bound.index : -1;
      stopTour();
      lenis?.reset();
      bound.until = 0;
      cancelAnimationFrame(chase);
      chase = 0;
      clearTimeout(settle);
      const { stop, roam } = useHangar.getState();
      if (roam) return;
      const index = id ? STOPS.findIndex((s) => s.id === id) : hop >= 0 ? hop : stop;
      const y = resting(window.scrollY, index, vh, boxes);
      pin = { y, tries: 3, until: performance.now() + 400 };
      setTimeout(resume, 420);
      if (walk.index === index && walk.travel === 0 && Math.abs(y - window.scrollY) < 1) return;
      if (walk.pose && !still && !walk.jump) walk.jump = { pose: walk.pose, since: performance.now(), seconds: 0.9, lift: 0, near: true };
      cutTo(y);
      seen = y;
      stand(y, true);
    };
    const resume = () => { if (!walk.held.size && Math.abs(window.scrollY - seen) > 1) update(); };
    setPage({ settle: rest, resume });
    const free = (e) => { // the visitor scrolls on
      if (walk.held.size) return;
      pin = null;
      if (e.type === "wheel") bound.until = 0;
    };

    const update = () => {
      if (pin && (walk.held.size || performance.now() < pin.until)) {
        if (Math.abs(window.scrollY - pin.y) > 2 && pin.tries-- > 0) cutTo(pin.y);
        return;
      }
      pin = null;
      const to = window.scrollY;
      let place;
      if (still || walk.jump || lenis?.isScrolling === "smooth" || Math.abs(to - seen) > vh) {
        cancelAnimationFrame(chase);
        chase = 0;
        seen = to;
        place = stand(to);
      } else {
        if (!chase) {
          then = performance.now();
          chase = requestAnimationFrame(glide);
        }
        place = locate(to, vh, boxes);
      }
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
      vh = probe.offsetHeight || window.innerHeight;
      boxes = sections.map((el) => ({ top: el.offsetTop, height: el.offsetHeight }));
      seen = window.scrollY;
      stand(seen);
    };

    const sizes = new ResizeObserver(measure);
    sections.forEach((el) => sizes.observe(el));
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", update, { passive: true });
    measure();
    if (!still) lenis = new Lenis({ autoRaf: true });
    // Arriving with a stop in the address (the /details page links back to its stop): go straight there.
    const arrival = window.location.hash.slice(1);
    if (STOPS.some((s) => s.id === arrival)) requestAnimationFrame(() => go(arrival));

    window.addEventListener("wheel", free, { passive: true });
    window.addEventListener("touchmove", free, { passive: true });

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
    // Lenis gives way to a finger or the wheel by itself, but not to the keyboard: a key that scrolls
    // during a smooth jump (Next, a menu link) stops that jump first, so the two never pull apart.
    const SCROLL_KEYS = ["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "];
    const keys = (e) => {
      if (!SCROLL_KEYS.includes(e.key)) return;
      pin = null;
      if (lenis?.isScrolling === "smooth") lenis.reset();
    };
    window.addEventListener("keydown", keys);
    const escape = (e) => { if (e.key === "Escape" && useHangar.getState().roam) setRoam(false); };
    window.addEventListener("keydown", escape);

    // Each caption's lines come in one after another as its stop becomes the current one (CSS).
    document.querySelector(`.${css.walk}`)?.setAttribute("data-reveal", "");

    // Counts the frames really drawn just now; a resting canvas draws none.
    let drawn = meter.drawn, counted = performance.now();
    const timer = setInterval(() => {
      const t = performance.now(), fps = Math.round((1000 * (meter.drawn - drawn)) / (t - counted));
      drawn = meter.drawn;
      counted = t;
      if (stats.current) stats.current.textContent = `${fps ? `${fps} fps` : "resting"} · ${meter.calls} draw calls · ${Math.round(meter.triangles / 1000)}k triangles · ${useHangar.getState().quality}`;
    }, 500);
    return () => {
      sizes.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", update);
      document.removeEventListener("click", links);
      for (const type of ["wheel", "touchstart", "keydown", "pointerdown"]) window.removeEventListener(type, interrupt);
      window.removeEventListener("wheel", free);
      window.removeEventListener("touchmove", free);
      setPage(null);
      walk.held.clear();
      window.removeEventListener("keydown", escape);
      window.removeEventListener("keydown", keys);
      probe.remove();
      cancelAnimationFrame(chase);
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
      {mode === "3d" && probe && <SpeedTest tour={tour} stopTour={stopTour} go={go} />}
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
          {/* a switch, not a pressed button: the menu's marker stays on the place the visitor is in */}
          <button type="button" role="switch" aria-checked={night} className={css.night} title={night ? "Turn the hangar lights back to late afternoon" : "See the hangar after dark"} onClick={() => useHangar.setState({ night: !night })}>
            <Moon on={night} />
            <span>Night</span>
          </button>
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
              {turned && (
                <button type="button" className={css.reset} onClick={() => { Object.assign(look, { turn: Math.round(look.turn / (2 * Math.PI)) * 2 * Math.PI, tilt: 0, zoom: 1 }); useHangar.setState({ turned: false }); move(); }}>
                  <Recentre /><span>Reset view</span>
                </button>
              )}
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
