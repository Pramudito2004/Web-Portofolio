"use client";

import { STOPS } from "./layout";
import { useHangar } from "./store";
import css from "./hangar.module.css";

/**
 * Changes how much of the view the text takes. The captions stand over the scene (position: fixed),
 * so their height no longer changes the page: nothing to scroll back. (It used to scroll the page
 * instantly here, under Lenis's own smooth scroll, which made the view jump.)
 */
function resize(change) {
  const el = document.getElementById(STOPS[useHangar.getState().stop].id);
  useHangar.setState(change);
  // Details opens the stop's folded notes in place; any other view closes them again.
  el?.querySelectorAll("details[data-more]").forEach((d) => { d.open = change.view === "details"; });
  window.dispatchEvent(new Event("hangar:move")); // the camera reframes
}

/**
 * The text's own controls. Wide screens: Hide text / Show text. Portrait screens start on a short
 * peek bar and add Controls (stops that have them) and Details, each opening its own part of the
 * stop and closing it again; Hide folds it all to a chip so the whole hangar shows.
 */
export default function SheetToggle({ controls = false }) {
  const open = useHangar((s) => s.sheet);
  const view = useHangar((s) => s.view);
  const show = (v) => resize({ view: view === v ? "peek" : v });
  return (
    <div className={css.toggles}>
      {open && controls && (
        <button type="button" className={css.grow} aria-expanded={view === "controls"} onClick={() => show("controls")}>
          <span aria-hidden="true" />
          Controls
        </button>
      )}
      {open && (
        <button type="button" className={css.grow} aria-expanded={view === "details"} onClick={() => show("details")}>
          <span aria-hidden="true" />
          Details
        </button>
      )}
      <button type="button" className={css.fold} aria-expanded={open} onClick={() => resize({ sheet: !open, view: "peek" })}>
        <span aria-hidden="true" />
        {open ? "Hide text" : "Show text"}
      </button>
    </div>
  );
}
