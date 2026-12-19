"use client";

import { useHangar } from "./store";

/** Hides the text while the floor plan is open, and carries whether the phone sheet is folded. */
export default function PlanGate({ className, children }) {
  const plan = useHangar((s) => s.plan);
  const sheet = useHangar((s) => s.sheet);
  return <div className={className} data-plan={plan || undefined} data-folded={!sheet || undefined}>{children}</div>;
}
