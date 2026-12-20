"use client";

// Speed test for a real phone (step 5), shown only with ?fps in the address. It plays the tour by day, works
// every control (drive.js), plays the tour at night, records every frame the canvas really draws, and lists
// the frame rate per stop and per control (speed.js) as plain text the owner can copy. Nothing is sent anywhere.

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { off, steps, until } from "./drive";
import { STOPS } from "./layout";
import { light } from "./light";
import { summarise, table } from "./speed";
import { meter, resetPilot, useHangar, walk } from "./store";
import css from "./hangar.module.css";

const LAST = STOPS.length - 1;
const IDS = STOPS.map((s) => s.id);
const FREEZE = 100; // ms without a single animation frame: the whole page stood still

const probe = { run: null, gpu: "" };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** Where a run is: the step of the controls part, else the stop of the tour. */
const place = (run) => run.step ?? walk.index;

/** Inside the canvas: notes every drawn frame while a run is on. The first one after a pause starts a new movement. */
export function FrameLog() {
  const gl = useThree((s) => s.gl);
  useEffect(() => {
    const c = gl.getContext();
    const ext = c.getExtension("WEBGL_debug_renderer_info");
    probe.gpu = String(c.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : c.RENDERER));
  }, [gl]);
  useFrame(() => {
    const run = probe.run;
    if (!run || run.paused) return;
    run.frames.push({ t: performance.now(), stop: place(run), dpr: gl.getPixelRatio(), quality: useHangar.getState().quality, moved: meter.live && !run.fresh });
    run.fresh = false;
  });
  return null;
}

/** The screen's own refresh rate, from one second of empty animation frames. */
function refresh() {
  return new Promise((done) => {
    const times = [];
    const tick = (t) => {
      times.push(t);
      if (times.length < 61) requestAnimationFrame(tick);
      else {
        const gaps = times.slice(1).map((t2, i) => t2 - times[i]).sort((a, b) => a - b);
        done(Math.round(1000 / gaps[gaps.length >> 1]));
      }
    };
    requestAnimationFrame(tick);
  });
}

/** Notes every freeze of the page while `run` is the current one. */
function watch(run) {
  let last = 0;
  const tick = (t) => {
    if (probe.run !== run) return;
    if (last && !run.paused && t - last > FREEZE) run.freezes.push({ ms: t - last, stop: place(run) });
    last = t;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** A touch, or the phone going to sleep, spoils the numbers: says which, so the visitor knows what to change. */
function guard() {
  const seen = { why: "" };
  const touched = (e) => { if (e.isTrusted && !e.target.closest?.("[data-tour]")) seen.why ||= "layar tersentuh"; };
  const hidden = () => { if (document.hidden) seen.why ||= "layar terkunci atau pindah aplikasi"; };
  window.addEventListener("pointerdown", touched, true);
  document.addEventListener("visibilitychange", hidden);
  let lock = null;
  navigator.wakeLock?.request("screen").then((l) => { lock = l; }, () => {}); // https only
  seen.check = () => { if (seen.why) throw new Error(`Tes berhenti: ${seen.why}.`); };
  seen.end = () => {
    window.removeEventListener("pointerdown", touched, true);
    document.removeEventListener("visibilitychange", hidden);
    lock?.release();
  };
  return seen;
}

export default function SpeedTest({ tour, stopTour, go }) {
  const [state, setState] = useState("idle"); // idle, running, done, failed
  const [note, setNote] = useState("");
  const [report, setReport] = useState("");
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(true);
  const ready = useHangar((s) => s.ready.hangar && s.ready.aircraft);
  const box = useRef(null);

  const runPhase = async (night, label, seen) => {
    useHangar.setState({ night, roam: false, plan: false });
    setNote(night ? "Memuat cahaya malam..." : "Menyiapkan siang...");
    const settled = await until(() => {
      const { nightReady } = useHangar.getState();
      if (night && !(nightReady.maps && nightReady.props)) return false;
      return Math.abs(light.night.value - (night ? 1 : 0)) < 0.01;
    }, 30000);
    if (!settled) throw new Error(`${label}: night light did not settle in 30 s`);
    await sleep(600);
    const run = (probe.run = { frames: [], freezes: [] });
    watch(run);
    setNote(`Mengukur ${label}. Jangan sentuh layar sampai selesai.`);
    await tour();
    probe.run = null;
    if (walk.index !== LAST) throw new Error(`${label}: the tour stopped early (the screen was touched?)`);
    seen.check();
    return { from: run.frames[0]?.dpr, to: run.frames.at(-1)?.dpr, text: table(night ? "NIGHT" : "DAY", summarise(run.frames, IDS), run.freezes, IDS) };
  };

  const runControls = async (seen) => {
    useHangar.setState({ night: false, roam: false, plan: false });
    const list = steps(go), names = list.map((s) => s.name), broken = [];
    const run = (probe.run = { frames: [], freezes: [], step: 0, paused: true, fresh: true });
    watch(run);
    for (const [i, s] of list.entries()) {
      setNote(`Mencoba kontrol ${i + 1} dari ${list.length}: ${s.name}. Jangan sentuh layar.`);
      run.paused = true;
      if (STOPS[useHangar.getState().stop].id !== s.at) {
        go(s.at);
        await sleep(2200);
      }
      let worked;
      try {
        await s.before?.();
        await sleep(700);
        Object.assign(run, { step: i, fresh: true, paused: false });
        worked = await s.run();
      } catch (e) {
        worked = false;
        console.warn("Speed test:", s.name, e);
      }
      if (worked === false) broken.push(s.name);
      seen.check();
    }
    probe.run = null;
    return [table("CONTROLS", summarise(run.frames, names), run.freezes, names, "control"), `controls that did not respond: ${broken.join(", ") || "none"}`, `made-up touch: ${off.text}`].join("\n");
  };

  const start = async () => {
    const seen = guard();
    const was = useHangar.getState().night;
    setState("running");
    setCopied(false);
    try {
      setNote("Mengukur refresh rate layar...");
      const hz = await refresh();
      const startQuality = useHangar.getState().quality;
      const day = await runPhase(false, "siang", seen);
      const controls = await runControls(seen);
      const night = await runPhase(true, "malam", seen);
      const nav = navigator;
      const text = [
        "HANGAR SPEED TEST 6",
        `page: ${location.host}${location.pathname}`,
        `device: ${nav.userAgent}`,
        `gpu: ${probe.gpu || "unknown"}`,
        `screen: ${innerWidth}x${innerHeight} css px, devicePixelRatio ${devicePixelRatio}, refresh ~${hz} Hz`,
        `cores: ${nav.hardwareConcurrency ?? "?"}, memory: ${nav.deviceMemory ? `${nav.deviceMemory} GB` : "not reported"}, reduced motion: ${matchMedia("(prefers-reduced-motion: reduce)").matches ? "yes" : "no"}`,
        `start: quality ${startQuality}, canvas DPR ${day.from}`,
        `end: quality ${useHangar.getState().quality}, canvas DPR ${night.to}`,
        "",
        day.text,
        "",
        controls,
        "",
        night.text,
      ].join("\n");
      setReport(text);
      setState("done");
      console.info(text);
    } catch (e) {
      probe.run = null;
      stopTour();
      resetPilot();
      setReport(seen.why ? `Tes berhenti: ${seen.why}.` : String(e.message || e));
      setState("failed");
    } finally {
      seen.end();
      useHangar.setState({ night: was, roam: false });
      setNote("");
    }
  };

  const copy = async () => {
    try {
      if (!window.isSecureContext || !navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(report);
    } catch {
      // Plain http on a home network has no clipboard API: select the text and use the old command.
      box.current?.select();
      document.execCommand?.("copy");
    }
    setCopied(true);
  };

  if (!open) return null;
  return (
    <div className={css.speed} data-tour role="region" aria-label="Speed test">
      {state === "idle" && (
        <>
          <p>
            <b>Tes kecepatan.</b> Tur siang, semua kontrol, lalu tur malam (sekitar 3 menit). Jangan sentuh layar
            sampai selesai, dan setel kunci otomatis ke 5 menit.
          </p>
          <div className={css.speedRow}>
            <button type="button" onClick={start} disabled={!ready}>{ready ? "Mulai tes" : "Menunggu hanggar..."}</button>
            <button type="button" onClick={() => setOpen(false)}>Tutup</button>
          </div>
        </>
      )}
      {state === "running" && <p aria-live="polite">{note}</p>}
      {(state === "done" || state === "failed") && (
        <>
          <p><b>{state === "done" ? "Selesai." : "Tes berhenti."}</b> {state === "done" ? "Salin hasilnya lalu kirim ke chat." : "Ulangi tanpa menyentuh layar, dan jaga layar tetap menyala."}</p>
          <textarea ref={box} readOnly value={report} rows={10} aria-label="Hasil tes" />
          <div className={css.speedRow}>
            {state === "done" && <button type="button" onClick={copy}>{copied ? "Tersalin" : "Salin hasil"}</button>}
            <button type="button" onClick={start}>Ulangi</button>
            <button type="button" onClick={() => setOpen(false)}>Tutup</button>
          </div>
        </>
      )}
    </div>
  );
}
