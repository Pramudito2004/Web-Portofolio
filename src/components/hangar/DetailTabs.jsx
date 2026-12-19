"use client";

import { useId, useState } from "react";
import css from "./hangar.module.css";

/**
 * A stop's longer notes as tabs (cases.jsx): one short answer on screen at a time instead of a wall of
 * text over the hangar. The same tabs on the /details page. Arrow keys, Home and End move between them.
 */
export default function DetailTabs({ name, tabs, paper = false }) {
  const [on, setOn] = useState(0);
  const id = useId();
  const pick = (i) => {
    setOn(i);
    document.getElementById(`${id}-tab-${i}`)?.focus();
  };
  const keys = (e) => {
    const n = tabs.length;
    const i = { ArrowRight: (on + 1) % n, ArrowLeft: (on + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (i === undefined) return;
    e.preventDefault();
    pick(i);
  };
  return (
    <div className={`${css.case} ${paper ? css.paper : ""}`}>
      <div className={css.tabs} role="tablist" aria-label={name} onKeyDown={keys}>
        {tabs.map(([label], i) => (
          <button
            key={label} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel-${i}`}
            aria-selected={i === on} tabIndex={i === on ? 0 : -1} onClick={() => setOn(i)}
          >
            {label}
          </button>
        ))}
      </div>
      {tabs.map(([label, body], i) => (
        <div key={label} role="tabpanel" id={`${id}-panel-${i}`} aria-labelledby={`${id}-tab-${i}`} hidden={i !== on} className={css.casebody}>
          {body}
        </div>
      ))}
    </div>
  );
}
