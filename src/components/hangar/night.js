// Night mode: the visitor's choice, kept between visits. The page (html[data-night]) and the 3D
// (store.night, light.night) follow it together; see Hangar.jsx for the room and DESIGN.md for the palette.

export const NIGHT_KEY = "hangar-night";
// The browser's own bar matches the top strip: paper by day, night ink after dark.
export const THEME = { day: "#f3eee6", night: "#15171c" };

/** Runs inline before the first paint (page.js), so a saved night never flashes the day chrome. */
export const NIGHT_SCRIPT = `try{if(localStorage.getItem("${NIGHT_KEY}")==="1"){document.documentElement.setAttribute("data-night","");var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","${THEME.night}")}}catch(e){}`;

export function savedNight() {
  try {
    return localStorage.getItem(NIGHT_KEY) === "1";
  } catch {
    return false; // storage switched off: the day, and nothing kept
  }
}

export function applyNight(on, keep = true) {
  document.documentElement.toggleAttribute("data-night", on);
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", on ? THEME.night : THEME.day);
  if (!keep) return;
  try {
    localStorage.setItem(NIGHT_KEY, on ? "1" : "0");
  } catch {
    // nothing to keep it in; it still applies to this visit
  }
}
