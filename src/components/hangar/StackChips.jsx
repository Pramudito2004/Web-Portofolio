"use client";

import { STACK } from "./cases";
import { useHangar } from "./store";
import css from "./hangar.module.css";

// The colour of each group's label on the pegboard (Board.jsx GROUPS), so a chip points at its quarter.
const SWATCH = { backend: "#c0434b", uav: "#f0b45a", frontend: "#4fb3a9", tools: "#9aa3ad" };

/**
 * The pegboard's four groups as chips: a tap brings the camera to that quarter of the board and names
 * what hangs there; the same chip again, or leaving the stop, shows the whole board.
 */
export default function StackChips() {
  const focus = useHangar((s) => s.focus);
  const group = STACK.find(([id]) => id === focus);
  return (
    <div className={css.chips}>
      <div role="group" aria-label="Show one part of the board">
        {STACK.map(([id, label]) => (
          <button
            key={id} type="button" aria-pressed={focus === id}
            onClick={() => useHangar.setState({ focus: focus === id ? null : id })}
          >
            <i style={{ background: SWATCH[id] }} aria-hidden="true" />
            {/* "Frontend & mobile" is shortened on a phone so the four fit one row; the name stays whole */}
            {label.includes(" & ") ? <>{label.split(" & ")[0]}<span className={css.rest}> &amp; {label.split(" & ")[1]}</span></> : label}
          </button>
        ))}
      </div>
      <p aria-live="polite">{group ? group[2] : "Tap a group to look at its part of the board."}</p>
    </div>
  );
}
