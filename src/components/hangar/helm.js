// Who steers: the page's scroll, or the visitor's finger. While a finger holds the view or a flying button,
// the scroll has no say over the camera, the stop or the aircraft. HangarStage lends the page side (`setPage`).

import { walk } from "./store";

let page = null;
export const setPage = (p) => { page = p; };

/**
 * The visitor takes the helm (`who`: "view" or "pad"): whatever the page was still doing (a smooth scroll, a hop,
 * the glide after the finger, the replayed tour) stops, and a page left partway comes to rest in the stop
 * whose caption shows, or in stop `id`.
 */
export function take(who, id) {
  walk.held.add(who);
  page?.settle(id);
}

/** Lets go again; the page has the helm once nobody holds it. */
export function letGo(who) {
  if (walk.held.delete(who) && !walk.held.size) page?.resume();
}
