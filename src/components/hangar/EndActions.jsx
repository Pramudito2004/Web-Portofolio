"use client";

import { setRoam, tour } from "./HangarStage";
import { useHangar } from "./store";
import css from "./hangar.module.css";

/** Ways out of the last stop, so the page never ends in empty scrolling. */
export default function EndActions() {
  const mode = useHangar((s) => s.mode);
  return (
    <div className={css.end} data-tour>
      <a href="#aircraft">Back to the aircraft</a>
      <button type="button" onClick={tour}>Replay the tour</button>
      {mode === "3d" && <button type="button" onClick={() => setRoam(true)}>Free roam 360°</button>}
    </div>
  );
}
