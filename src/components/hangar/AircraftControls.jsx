"use client";

import { STEP, inside } from "./flight";
import { resetPilot, useHangar } from "./store";
import css from "./hangar.module.css";

const DEG = Math.PI / 180;

/** Moves the hovering aircraft by one step, relative to where its nose points, inside the safe box. */
function nudge(forward, left, up, turn) {
  const { pilot } = useHangar.getState();
  const yaw = pilot.yaw * DEG;
  const want = {
    x: pilot.x + forward * Math.sin(yaw) + left * Math.cos(yaw),
    y: pilot.y + up,
    z: pilot.z + forward * Math.cos(yaw) - left * Math.sin(yaw),
    yaw: pilot.yaw + turn,
  };
  const kept = inside(want);
  const limit = Math.abs(kept.x - want.x) + Math.abs(kept.y - want.y) + Math.abs(kept.z - want.z) > 1e-6;
  useHangar.setState({ pilot: kept, limit });
}

const MOVES = [
  ["Turn left", "↺", 0, 0, 0, STEP.turn],
  ["Forward", "▲", STEP.move, 0, 0, 0],
  ["Turn right", "↻", 0, 0, 0, -STEP.turn],
  ["Left", "◀", 0, STEP.move, 0, 0],
  ["Back", "▼", -STEP.move, 0, 0, 0],
  ["Right", "▶", 0, -STEP.move, 0, 0],
];

export default function AircraftControls() {
  const tilt = useHangar((s) => s.tilt);
  const apart = useHangar((s) => s.apart);
  const limit = useHangar((s) => s.limit);
  return (
    <div className={css.controls}>
      <div className={css.pilot} role="group" aria-label="Fly the aircraft">
        <div className={css.pad}>
          {MOVES.map(([label, icon, f, l, u, t]) => (
            <button key={label} type="button" aria-label={label} title={label} disabled={apart} onClick={() => nudge(f, l, u, t)}>
              {icon}
            </button>
          ))}
        </div>
        <div className={css.pad}>
          <button type="button" aria-label="Climb" title="Climb" disabled={apart} onClick={() => nudge(0, 0, STEP.climb, 0)}>▲ Up</button>
          <button type="button" aria-label="Descend" title="Descend" disabled={apart} onClick={() => nudge(0, 0, -STEP.climb, 0)}>▼ Down</button>
          <button type="button" disabled={apart} onClick={() => nudge(0, 0, 0, 360)}>Turn 360°</button>
        </div>
      </div>
      <p className={css.hint} aria-live="polite">
        {apart ? "Put it back together to fly it." : limit ? "That is the edge of the safe area." : "It hovers 35 cm above its cart."}
      </p>
      <label>
        <span>Hover</span>
        <input
          type="range" min="0" max="1" step="0.01" value={tilt} disabled={apart}
          aria-label="Rotor tilt, from hover to cruise"
          onChange={(e) => useHangar.setState({ tilt: Number(e.target.value) })}
        />
        <span>Cruise</span>
      </label>
      <div className={css.row}>
        <button type="button" aria-pressed={apart} onClick={() => useHangar.setState({ apart: !apart })}>
          {apart ? "Put it back" : "Take it apart"}
        </button>
        <button type="button" onClick={() => {
          const { yaw } = useHangar.getState().pilot;
          resetPilot();
          useHangar.setState({ pilot: { x: 0, y: 0, z: 0, yaw: Math.round(yaw / 360) * 360 } });
        }}>
          Reset
        </button>
      </div>
    </div>
  );
}
