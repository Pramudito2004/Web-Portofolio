"use client";

import { STOPS } from "./layout";
import { useHangar, walk } from "./store";
import css from "./hangar.module.css";

/** Folds the stop's text away to a small label so the whole hangar shows, and brings it back. */
export default function SheetToggle() {
  const open = useHangar((s) => s.sheet);
  return (
    <button
      type="button"
      className={css.fold}
      aria-expanded={open}
      onClick={() => {
        // Folding changes how tall the stops are: keep the visitor at the same place in this stop.
        const { index, local } = walk;
        const el = document.getElementById(STOPS[index].id);
        useHangar.setState({ sheet: !open });
        requestAnimationFrame(() => {
          if (!el) return;
          const top = el.getBoundingClientRect().top + window.scrollY;
          window.scrollTo({ top: top + local * Math.max(0, el.offsetHeight - window.innerHeight), behavior: "instant" });
          window.dispatchEvent(new Event("hangar:move")); // the camera reframes
        });
      }}
    >
      <span aria-hidden="true" />
      {open ? "Hide text" : "Show text"}
    </button>
  );
}
