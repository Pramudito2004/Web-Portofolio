"use client";

import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useProgress } from "@react-three/drei";
import dynamic from "next/dynamic";
import { Component, useEffect, useRef, useState } from "react";
import { STOPS, ZONES, locate } from "./layout";
import { meter, useHangar, walk } from "./store";
import { support } from "./support";
import css from "./hangar.module.css";

const Scene = dynamic(() => import("./Scene"), { ssr: false });
const PHOTOS_FROM = STOPS.findIndex((s) => s.id === "toolbox");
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
      <div className={css.bar}><span style={{ transform: `scaleX(${Math.max(0.04, progress / 100)})` }} /></div>
      <small>{Math.round(progress)}%</small>
      {slow && !ready && <button type="button" onClick={() => lite("slow")}>Use the light version</button>}
    </div>
  );
}

// Short hops scroll there. Long ones cut across the hangar instead of
// replaying every stop on the way.
export function go(id) {
  const index = STOPS.findIndex((s) => s.id === id);
  const el = document.getElementById(id);
  if (index < 0 || !el) return;
  useHangar.setState({ plan: false });
  const far = Math.abs(index - walk.index) > 1;
  if (far && walk.pose && !calm()) walk.jump = { pose: walk.pose, since: performance.now() };
  if (lenis && !far) lenis.scrollTo(el, { duration: 1.4 });
  else if (lenis) lenis.scrollTo(el, { immediate: true, force: true });
  else window.scrollTo({ top: el.offsetTop, behavior: "instant" });
  move();
}

export default function HangarStage() {
  const zone = useHangar((s) => STOPS[s.stop].zone);
  const plan = useHangar((s) => s.plan);
  const mode = useHangar((s) => s.mode);
  const stats = useRef(null);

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
      const { stop: was, wallSeen } = useHangar.getState();
      if (stop !== was || (stop >= PHOTOS_FROM && !wallSeen)) useHangar.setState({ stop, wallSeen: wallSeen || stop >= PHOTOS_FROM });
      move();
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

    const timer = setInterval(() => {
      if (stats.current) stats.current.textContent = `${meter.fps || "–"} fps · ${meter.calls} draw calls · ${Math.round(meter.triangles / 1000)}k triangles · ${useHangar.getState().quality}`;
    }, 400);
    return () => {
      sizes.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", update);
      document.removeEventListener("click", links);
      clearInterval(timer);
      lenis?.destroy();
      lenis = null;
    };
  }, []);

  return (
    <>
      <div className={css.stage} data-mode={mode}>
        {mode === "3d" && <Guard><Scene go={go} /></Guard>}
      </div>
      {mode === "3d" && <Loading />}
      <nav className={css.nav} aria-label="Hangar">
        {ZONES.map((z) => (
          <a
            key={z.id}
            href={`#${z.id}`}
            aria-current={z.id === zone ? "true" : undefined}
          >
            {z.long && <span>{z.long} </span>}
            {z.label}
          </a>
        ))}
      </nav>
      <div className={css.review} hidden={mode !== "3d"}>
        <button type="button" aria-pressed={plan} onClick={() => useHangar.setState({ plan: !plan })}>
          {plan ? "Tutup denah" : "Lihat denah"}
        </button>
        <span ref={stats} />
      </div>
    </>
  );
}
