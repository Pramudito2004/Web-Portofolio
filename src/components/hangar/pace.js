// The canvas only draws when asked (frameloop "demand"). Things that move on their own, such as
// a hovering aircraft, the fan or the dust, ask for the next frame here: at most 30 a second, and
// none while the tab is hidden. Scrolling still draws at full speed through "hangar:move".
let timer = 0;

export function again(invalidate, fps = 30) {
  if (timer || (typeof document !== "undefined" && document.hidden)) return;
  timer = setTimeout(() => {
    timer = 0;
    invalidate();
  }, 1000 / fps);
}
