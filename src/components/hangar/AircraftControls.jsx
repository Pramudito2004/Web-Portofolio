"use client";

import { useHangar } from "./store";
import css from "./hangar.module.css";

export default function AircraftControls() {
  const tilt = useHangar((s) => s.tilt);
  const apart = useHangar((s) => s.apart);
  return (
    <div className={css.controls}>
      <label>
        <span>Hover</span>
        <input
          type="range" min="0" max="1" step="0.01" value={tilt}
          aria-label="Rotor tilt, from hover to cruise"
          onChange={(e) => useHangar.setState({ tilt: Number(e.target.value) })}
        />
        <span>Cruise</span>
      </label>
      <button type="button" aria-pressed={apart} onClick={() => useHangar.setState({ apart: !apart })}>
        {apart ? "Put it back" : "Take it apart"}
      </button>
    </div>
  );
}
