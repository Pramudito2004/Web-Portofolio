"use client";

import { useHangar } from "./store";

/** Hides the text while the floor plan is open. */
export default function PlanGate({ className, children }) {
  const plan = useHangar((s) => s.plan);
  return <div className={className} data-plan={plan || undefined}>{children}</div>;
}
