"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { HOLD, STEP, inside } from "./flight";
import { letGo, take } from "./helm";
import { craft, resetPilot, useHangar } from "./store";
import css from "./hangar.module.css";

const DEG = Math.PI / 180;
const TAP_MS = 220; // a press shorter than this is a tap: one step
// How far ahead of the aircraft a held button puts its target: the controllers in flight.js turn
// that lead into a steady speed (sideways air drag eats the gain of 1.4; climb gain 1.4, heading gain 1.6).
const LEAD = { move: HOLD.speed, climb: HOLD.climb / 1.4, turn: HOLD.rate / 1.6 };
// On letting go it coasts to a stop this far ahead (seconds of its speed): enough that it never swings back.
const COAST = { move: 0.6, turn: 0.32 };

const here = () => ({ x: craft.pos[0], y: craft.pos[1], z: craft.pos[2], yaw: craft.yaw });

/** Sends the aircraft to `from` plus a move relative to where its nose points now, kept inside the safe box. */
function aim(from, forward, left, up, turn) {
  const yaw = craft.yaw * DEG;
  const want = {
    x: from.x + forward * Math.sin(yaw) + left * Math.cos(yaw),
    y: from.y + up,
    z: from.z + forward * Math.cos(yaw) - left * Math.sin(yaw),
    yaw: from.yaw + turn,
  };
  const kept = inside(want);
  const limit = Math.abs(kept.x - want.x) + Math.abs(kept.y - want.y) + Math.abs(kept.z - want.z) > 1e-6;
  useHangar.setState({ pilot: kept, limit, flying: true });
}

/** Where a tap steps from: the last request while the aircraft is still on its way there (quick taps add up), else where it is. */
function base() {
  const p = useHangar.getState().pilot;
  const far = Math.abs(p.yaw - craft.yaw) > STEP.turn * 1.2
    || Math.hypot(p.x - craft.pos[0], p.y - craft.pos[1], p.z - craft.pos[2]) > STEP.move * 1.5;
  return far ? here() : p;
}

/** Letting go: it coasts a little on its own speed and stops there, level. */
function release() {
  const [x, y, z] = craft.pos, [vx, vy, vz] = craft.vel;
  aim({ x: x + vx * COAST.move, y: y + vy * COAST.move, z: z + vz * COAST.move, yaw: craft.yaw + craft.yawRate * COAST.turn }, 0, 0, 0, 0);
}

const MOVES = [
  ["Turn left", "↺", { t: 1 }],
  ["Forward", "▲", { f: 1 }],
  ["Turn right", "↻", { t: -1 }],
  ["Left", "◀", { l: 1 }],
  ["Back", "▼", { f: -1 }],
  ["Right", "▶", { l: -1 }],
];
const UPDOWN = [
  ["Climb", "▲ Up", { u: 1 }],
  ["Descend", "▼ Down", { u: -1 }],
];

const calmQuery = () => window.matchMedia("(prefers-reduced-motion: reduce)");
const watchCalm = (changed) => {
  const q = calmQuery();
  q.addEventListener("change", changed);
  return () => q.removeEventListener("change", changed);
};

export default function AircraftControls() {
  const tilt = useHangar((s) => s.tilt);
  const apart = useHangar((s) => s.apart);
  const limit = useHangar((s) => s.limit);
  const flying = useHangar((s) => s.flying);
  const calm = useSyncExternalStore(watchCalm, () => calmQuery().matches, () => false);
  const [tab, setTab] = useState("flight");

  // A held button flies on every frame until it is let go; a short press is one step.
  const hold = useRef(null);
  // Nothing but the visitor ends a hold, except what takes the button away from under the finger: the tab
  // or window left, the aircraft taken apart, this panel gone. No pointerup comes then, and it would fly on.
  const drop = () => {
    const h = hold.current;
    if (!h) return;
    hold.current = null;
    cancelAnimationFrame(h.raf);
    release();
    letGo("pad");
  };
  useEffect(() => {
    window.addEventListener("blur", drop);
    return () => {
      window.removeEventListener("blur", drop);
      drop();
    };
  }, []);
  useEffect(() => { if (apart) drop(); }, [apart]);
  /** One press that is over at once: the page still gives way and comes to rest at the aircraft's stop. */
  const once = (act) => {
    take("pad", "quadplane");
    act();
    letGo("pad");
  };
  const press = ({ f = 0, l = 0, u = 0, t = 0 }) => ({
    onPointerDown: (e) => {
      if (e.button > 0 || apart) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      take("pad", "quadplane");
      const h = { t0: performance.now(), raf: 0 };
      hold.current = h;
      const tick = () => {
        if (hold.current !== h) return;
        if (performance.now() - h.t0 > TAP_MS) aim(here(), f * LEAD.move, l * LEAD.move, u * LEAD.climb, t * LEAD.turn);
        h.raf = requestAnimationFrame(tick);
      };
      h.raf = requestAnimationFrame(tick);
    },
    onPointerUp: () => {
      const h = hold.current;
      if (!h) return;
      hold.current = null;
      cancelAnimationFrame(h.raf);
      if (performance.now() - h.t0 <= TAP_MS) aim(base(), f * STEP.move, l * STEP.move, u * STEP.climb, t * STEP.turn);
      else release();
      letGo("pad");
    },
    onPointerCancel: drop,
    onLostPointerCapture: drop,
    // Keyboard (Enter or Space): one step per press.
    onClick: (e) => { if (e.detail === 0) once(() => aim(base(), f * STEP.move, l * STEP.move, u * STEP.climb, t * STEP.turn)); },
    onContextMenu: (e) => e.preventDefault(),
  });

  const hint = apart ? "Put it back together to fly it."
    : calm && !flying ? "Reduced motion is on, so it waits on its cart until you fly it."
      : limit ? "That is the edge of the safe area."
        : "Tap for one step, hold to keep flying.";

  // Two small tabs instead of one tall stack: Flight (moves, height, turns, home) and Explode
  // (rotor tilt, take it apart). Arrow keys move between them, as in any tab list.
  const tabs = [["flight", "Flight"], ["explode", "Explode"]];
  const pick = (e) => {
    const i = tabs.findIndex(([k]) => k === tab);
    const next = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i + tabs.length - 1) % tabs.length : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(tabs[next][0]);
    document.getElementById(`pilot-tab-${tabs[next][0]}`)?.focus();
  };

  return (
    <div className={css.controls}>
      <div className={css.tabs} role="tablist" aria-label="Aircraft controls" onKeyDown={pick}>
        {tabs.map(([k, label]) => (
          <button
            key={k} type="button" role="tab" id={`pilot-tab-${k}`} aria-controls={`pilot-${k}`}
            aria-selected={tab === k} tabIndex={tab === k ? 0 : -1} onClick={() => setTab(k)}
          >
            {label}
          </button>
        ))}
      </div>
      <div id="pilot-flight" role="tabpanel" aria-labelledby="pilot-tab-flight" className={css.tabpanel} hidden={tab !== "flight"}>
        <div className={css.pilot} role="group" aria-label="Fly the aircraft">
          <div className={css.pad}>
            {MOVES.map(([label, icon, dir]) => (
              <button key={label} type="button" aria-label={label} title={`${label} (hold to keep going)`} disabled={apart} {...press(dir)}>
                {icon}
              </button>
            ))}
          </div>
          <div className={css.pad}>
            {UPDOWN.map(([label, text, dir]) => (
              <button key={label} type="button" aria-label={label} title={`${label} (hold to keep going)`} disabled={apart} {...press(dir)}>
                {text}
              </button>
            ))}
          </div>
          <div className={css.pad}>
            <button type="button" disabled={apart} onClick={() => once(() => aim(here(), 0, 0, 0, 360))}>Turn 360°</button>
            <button type="button" onClick={() => once(() => {
              // Home: back over the cart, nose to the door, the short way round.
              resetPilot();
              useHangar.setState({ pilot: { x: 0, y: 0, z: 0, yaw: Math.round(craft.yaw / 360) * 360 } });
            })}>
              Reset
            </button>
          </div>
        </div>
        <p className={css.hint} aria-live="polite">{hint}</p>
      </div>
      <div id="pilot-explode" role="tabpanel" aria-labelledby="pilot-tab-explode" className={`${css.tabpanel} ${css.explode}`} hidden={tab !== "explode"}>
        <label>
          <span>Hover</span>
          <input
            type="range" min="0" max="1" step="0.01" value={tilt} disabled={apart}
            aria-label="Rotor tilt, from hover to cruise"
            onChange={(e) => useHangar.setState({ tilt: Number(e.target.value) })}
          />
          <span>Cruise</span>
        </label>
        <button type="button" aria-pressed={apart} onClick={() => once(() => useHangar.setState({ apart: !apart }))}>
          {apart ? "Put it back" : "Take it apart"}
        </button>
      </div>
    </div>
  );
}
