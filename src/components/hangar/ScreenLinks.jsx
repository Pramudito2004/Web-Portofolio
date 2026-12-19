"use client";

import { useHangar } from "./store";

const LINKS = [["ai-gcs", "AI Ground Control Station"], ["akasha", "Akasha Planner"], ["hris", "Human Resource Information System"]];

/** The desk's list of systems: pointing at a name lights its screen, and pointing at a screen marks its name. */
export default function ScreenLinks() {
  const screen = useHangar((s) => s.screen);
  const point = (id) => () => useHangar.setState({ screen: id });
  const leave = (id) => () => useHangar.getState().screen === id && useHangar.setState({ screen: null });
  return (
    <ul>
      {LINKS.map(([id, name]) => (
        <li key={id}>
          <a href={`#${id}`} data-hot={screen === id || undefined}
            onPointerEnter={point(id)} onPointerLeave={leave(id)} onFocus={point(id)} onBlur={leave(id)}>{name}</a>
        </li>
      ))}
    </ul>
  );
}
