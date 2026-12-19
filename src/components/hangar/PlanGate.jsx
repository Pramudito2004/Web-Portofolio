"use client";

import { useHangar } from "./store";

/** Hides the text while the floor plan is open, and carries the sheet's state: folded, or (phones) which view. */
export default function PlanGate({ className, children }) {
  const plan = useHangar((s) => s.plan);
  const sheet = useHangar((s) => s.sheet);
  const view = useHangar((s) => s.view);
  return (
    <div className={className} data-plan={plan || undefined} data-folded={!sheet || undefined} data-view={sheet ? view : undefined}>
      {children}
    </div>
  );
}
