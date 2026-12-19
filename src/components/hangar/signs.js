import { CanvasTexture, SRGBColorSpace } from "three";

// Everything readable inside the hangar is drawn here, so it can change without Blender.
// Printed things are ink only: the paper below them belongs to the model and its baked light.
const INK = "#26211d";
const MAROON = "#7c1c26";
const FONT = "Poppins, system-ui, sans-serif";

// The bay numbers' stencil face comes from next/font: take its family from the menu, where it is in use.
const stencil = () => getComputedStyle(document.querySelector("header nav b") ?? document.body).fontFamily;
const weights = () => ["400 20px Poppins", "500 20px Poppins", "600 20px Poppins", "700 20px Poppins", `700 20px ${stencil()}`];
export const fontReady = () => weights().every((f) => document.fonts.check(f));
export const loadFont = () => Promise.allSettled(weights().map((f) => document.fonts.load(f)));

function sheet(width, height, paper, draw) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d");
  if (paper) {
    g.fillStyle = paper;
    g.fillRect(0, 0, width, height);
  }
  draw(g, width, height);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function wrap(g, text, x, y, width, step) {
  let line = "";
  for (const word of text.split(" ")) {
    if (line && g.measureText(`${line} ${word}`).width > width) {
      g.fillText(line, x, y);
      y += step;
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  g.fillText(line, x, y);
  return y + step;
}

// A project's screen: what it is, my part and its stack, set like the app's own title page.
// A placeholder until the real screenshots arrive; it also carries the stop's detail inside the hangar.
export const screen = (title, note, part, stack) =>
  sheet(1024, 594, "#132730", (g, w) => {
    g.fillStyle = "#1b3843";
    g.fillRect(0, 0, w, 50);
    g.fillStyle = "#4f7482";
    for (let i = 0; i < 3; i++) g.fillRect(26 + i * 24, 18, 13, 13);
    const x = 64, right = w - 64;
    g.textAlign = "left";
    g.fillStyle = "#f3f0e8";
    g.font = `600 64px ${FONT}`;
    g.fillText(title, x, part ? 150 : 300, right - x);
    g.fillStyle = "#a9c3cc";
    g.font = `400 34px ${FONT}`;
    let y = wrap(g, note, x, part ? 204 : 356, right - x, 44);
    if (!part) return;
    g.fillStyle = "#e0a25a";
    g.font = `600 24px ${FONT}`;
    g.fillText("MY PART".split("").join("\u200a"), x, y + 34);
    g.fillStyle = "#e6e1d8";
    g.font = `400 31px ${FONT}`;
    y = wrap(g, part, x, y + 80, right - x, 42);
    // the stack as small keys along the foot of the screen
    g.font = `500 24px ${FONT}`;
    let kx = x;
    const ky = 528;
    for (const name of stack) {
      const kw = g.measureText(name).width + 28;
      if (kx + kw > right) break;
      g.fillStyle = "#21434f";
      g.beginPath(); g.roundRect(kx, ky - 30, kw, 42, 6); g.fill();
      g.fillStyle = "#cfe0e6";
      g.fillText(name, kx + 14, ky);
      kx += kw + 10;
    }
  });

/** Identity plate riveted to the front of the aircraft's cart. */
export const placard = (title, lines) =>
  sheet(1024, 300, "#c9c5bd", (g, w, h) => {
    const sheen = g.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, "rgba(255,255,255,0.16)");
    sheen.addColorStop(0.5, "rgba(255,255,255,0)");
    sheen.addColorStop(1, "rgba(0,0,0,0.1)");
    g.fillStyle = sheen;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#8d2a31";
    g.fillRect(0, 0, 34, h);
    g.fillStyle = "#7d776f";
    for (const [x, y] of [[66, 30], [w - 30, 30], [66, h - 30], [w - 30, h - 30]]) { g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); }
    g.textAlign = "left";
    g.fillStyle = INK;
    g.font = `700 76px ${FONT}`;
    g.fillText(title, 96, 118, w - 150);
    g.fillStyle = "#3c3631";
    g.font = `500 40px ${FONT}`;
    lines.forEach((line, i) => g.fillText(line, 96, 186 + i * 54, w - 150));
  });

/** Bay number stencilled on the floor in front of the cart, worn by the wheels. */
export const bay = (number, words) =>
  sheet(1024, 512, null, (g, w, h) => {
    g.fillStyle = "rgba(141,42,49,0.82)";
    g.textAlign = "center";
    g.font = `700 300px ${stencil()}`;
    g.fillText(number, w / 2, 300);
    g.font = `600 64px ${FONT}`;
    g.fillText(words.toUpperCase().split("").join("\u200a"), w / 2, 430, w - 60);
    // wear: little gaps where the tyres roll
    g.globalCompositeOperation = "destination-out";
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) { g.globalAlpha = 0.2 + rand() * 0.5; g.fillRect(rand() * w, rand() * h, 3 + rand() * 18, 2 + rand() * 5); }
  });

/** Departures board by the hangar door, in split-flap style: what I am open to. */
export const departures = (rows) =>
  sheet(1024, 640, "#16191b", (g, w) => {
    g.textAlign = "left";
    g.fillStyle = "#e0a25a";
    g.font = `700 50px ${FONT}`;
    g.fillText("DEPARTURES".split("").join("\u200a"), 56, 92);
    g.fillStyle = "#8b8f8f";
    g.font = `500 26px ${FONT}`;
    g.fillText("OPEN TO", 56, 150);
    g.textAlign = "right";
    g.fillText("STATUS", w - 56, 150);
    rows.forEach(([what, status], i) => {
      const y = 190 + i * 104;
      // one flap per row, split across the middle
      g.fillStyle = "#23282b";
      g.fillRect(48, y, w - 96, 84);
      g.fillStyle = "#0f1112";
      g.fillRect(48, y + 41, w - 96, 3);
      g.textAlign = "left";
      g.fillStyle = "#f1ece2";
      g.font = `600 46px ${FONT}`;
      g.fillText(what, 72, y + 58, w - 360);
      g.textAlign = "right";
      g.fillStyle = "#8fd19e";
      g.fillText(status, w - 72, y + 58);
    });
  });

export const page = (title, rows) =>
  sheet(736, 1024, null, (g, w) => {
    g.fillStyle = MAROON;
    g.font = `600 60px ${FONT}`;
    g.fillText(title, 56, 112);
    g.fillRect(56, 142, w - 112, 5);
    let y = 220;
    for (const [head, note] of rows) {
      g.fillStyle = INK;
      g.font = `600 42px ${FONT}`;
      y = wrap(g, head, 56, y, w - 112, 52);
      g.fillStyle = "#6b6259";
      g.font = `400 36px ${FONT}`;
      y = wrap(g, note, 56, y, w - 112, 46) + 36;
    }
  });

export const label = (text) =>
  sheet(1024, 118, null, (g, w, h) => {
    g.fillStyle = INK;
    g.textAlign = "center";
    g.font = `600 64px ${FONT}`;
    g.fillText(text, w / 2, h / 2 + 23);
  });

// Printing on the team's own boxes and on safety labels.
export const stamp = (text) =>
  sheet(768, 176, null, (g, w, h) => {
    g.fillStyle = "#93291f";
    g.textAlign = "center";
    g.font = '900 132px Rockwell, "Roboto Slab", Georgia, serif';
    g.fillText(text, w / 2, h / 2 + 46, w - 24);
  });

const arrow = (g, x, y, k) => {
  g.fillRect(x - 4 * k, y, 8 * k, 34 * k);
  g.beginPath();
  g.moveTo(x - 13 * k, y + 4 * k); g.lineTo(x, y - 14 * k); g.lineTo(x + 13 * k, y + 4 * k);
  g.fill();
};

export const fragile = () =>
  sheet(256, 256, "#d8a92f", (g, w) => {
    g.fillStyle = g.strokeStyle = INK;
    g.textAlign = "center";
    g.font = `700 50px ${FONT}`;
    g.fillText("FRAGILE", w / 2, 62, w - 24);
    g.lineWidth = 5;
    for (const x of [20, 134]) g.strokeRect(x, 88, 102, 148);
    // a glass, and "this side up"
    g.beginPath();
    g.moveTo(46, 112); g.lineTo(96, 112); g.lineTo(88, 156); g.lineTo(75, 168); g.lineTo(75, 200); g.lineTo(92, 212); g.lineTo(50, 212); g.lineTo(67, 200); g.lineTo(67, 168); g.lineTo(54, 156);
    g.fill();
    arrow(g, 165, 142, 1.8);
    arrow(g, 205, 142, 1.8);
    g.fillRect(146, 214, 78, 8);
  });

export const extinguisher = () =>
  sheet(192, 260, null, (g, w) => {
    g.fillStyle = g.strokeStyle = "#f4efe6";
    g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, 240);
    g.beginPath();
    g.roundRect(74, 92, 52, 118, 16);
    g.fill();
    g.fillRect(90, 66, 20, 30);
    g.fillRect(84, 54, 52, 12);
    g.beginPath();
    g.moveTo(88, 74); g.quadraticCurveTo(44, 78, 50, 150);
    g.stroke();
  });

// Simple glyphs for tools that have no logo in Simple Icons, drawn in a 24 x 24 box.
const GLYPHS = {
  api: (g) => { // { }
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(8, 3); g.bezierCurveTo(4, 3, 6, 11, 2.5, 12); g.bezierCurveTo(6, 13, 4, 21, 8, 21);
    g.moveTo(16, 3); g.bezierCurveTo(20, 3, 18, 11, 21.5, 12); g.bezierCurveTo(18, 13, 20, 21, 16, 21);
    g.stroke();
    g.beginPath(); g.arc(12, 12, 1.6, 0, Math.PI * 2); g.fill();
  },
  quad: (g) => { // a quadplane from above: wing, boom, four rotors
    g.lineWidth = 1.6;
    g.fillRect(1.5, 10.5, 21, 2.6);
    g.fillRect(10.8, 4, 2.4, 17);
    g.fillRect(7, 19.5, 10, 1.8);
    g.beginPath();
    for (const [x, y] of [[5, 6], [19, 6], [5, 17], [19, 17]]) { g.moveTo(x + 3.2, y); g.arc(x, y, 3.2, 0, Math.PI * 2); }
    g.stroke();
  },
  link: (g) => { // telemetry: a radio mast with waves
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(12, 9); g.lineTo(8, 22); g.moveTo(12, 9); g.lineTo(16, 22); g.moveTo(9.3, 17); g.lineTo(14.7, 17); g.stroke();
    for (const r of [4, 7.5]) {
      g.beginPath(); g.arc(12, 9, r, -Math.PI * 0.82, -Math.PI * 0.18); g.stroke();
    }
    g.beginPath(); g.arc(12, 9, 1.8, 0, Math.PI * 2); g.fill();
  },
  term: (g) => { // a console window
    g.lineWidth = 1.8;
    g.beginPath(); g.roundRect(2, 4, 20, 16, 2.5); g.stroke();
    g.beginPath(); g.moveTo(6, 9.5); g.lineTo(10, 12.5); g.lineTo(6, 15.5); g.stroke();
    g.fillRect(11.5, 14.6, 6, 1.9);
  },
  map: (g) => { // waypoints joined by a route
    g.lineWidth = 1.8;
    g.setLineDash([2.4, 2]);
    g.beginPath(); g.moveTo(4, 19); g.lineTo(10, 8); g.lineTo(15, 15); g.lineTo(20, 5); g.stroke();
    g.setLineDash([]);
    for (const [x, y] of [[4, 19], [10, 8], [15, 15]]) { g.beginPath(); g.arc(x, y, 2.1, 0, Math.PI * 2); g.fill(); }
    g.beginPath(); g.moveTo(20, 1.5); g.bezierCurveTo(16.5, 1.5, 16.5, 6, 20, 9.5); g.bezierCurveTo(23.5, 6, 23.5, 1.5, 20, 1.5); g.fill();
  },
};

/**
 * One tag for the toolbox pegboard: logo, name and a strip in its group's colour, with a punched
 * hole at the top for the hook. `shape` is width / height. Corners and hole are transparent.
 */
export const tag = (name, logo, brand, group, shape) => {
  const w = 384, h = Math.round(w / shape);
  return sheet(w, h, null, (g) => {
    const r = 30;
    g.save();
    g.beginPath();
    g.roundRect(0, 0, w, h, r);
    g.clip();
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#2b3036");
    bg.addColorStop(1, "#181b1f");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = group;
    g.fillRect(0, h - 14, w, 14);
    // a thin bright edge, as on a cut acrylic plate
    g.strokeStyle = "rgba(255,255,255,0.16)";
    g.lineWidth = 4;
    g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, r - 2); g.stroke();
    g.restore();
    // the logo, on a soft disc so dark marks still read
    const size = Math.min(h * 0.42, 118), cx = w / 2, cy = h * 0.4;
    g.fillStyle = "rgba(255,255,255,0.07)";
    g.beginPath(); g.arc(cx, cy, size * 0.72, 0, Math.PI * 2); g.fill();
    g.save();
    g.translate(cx - size / 2, cy - size / 2);
    g.scale(size / 24, size / 24);
    g.fillStyle = g.strokeStyle = brand;
    if (GLYPHS[logo]) GLYPHS[logo](g);
    else g.fill(new Path2D(logo));
    g.restore();
    g.fillStyle = "#f3eee6";
    g.textAlign = "center";
    g.font = `600 ${Math.round(h * 0.15)}px ${FONT}`;
    g.fillText(name, cx, h * 0.84, w - 36);
    // punched hole with a steel grommet
    g.save();
    g.globalCompositeOperation = "destination-out";
    g.beginPath(); g.arc(cx, 26, 11, 0, Math.PI * 2); g.fill();
    g.restore();
    g.strokeStyle = "#b9bec4";
    g.lineWidth = 5;
    g.beginPath(); g.arc(cx, 26, 13, 0, Math.PI * 2); g.stroke();
  });
};

/** Soft dark blot for shadows under things hung on the walls. */
export const blot = () =>
  sheet(128, 128, null, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
    r.addColorStop(0, "rgba(0,0,0,0.85)");
    r.addColorStop(0.55, "rgba(0,0,0,0.5)");
    r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
  });

/**
 * The face of an award in its shadow box: a dark mat lit from the picture light above, the emblem's
 * place on the left, and the words on the right.
 */
export const award = ({ over, title, note, detail }) =>
  sheet(1024, 660, "#191a1d", (g, w, h) => {
    const pool = g.createRadialGradient(w / 2, -h * 0.25, 40, w / 2, -h * 0.25, h * 1.25);
    pool.addColorStop(0, "rgba(255,214,160,0.34)");
    pool.addColorStop(0.5, "rgba(255,196,130,0.1)");
    pool.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = pool;
    g.fillRect(0, 0, w, h);
    const edge = g.createLinearGradient(0, 0, 0, h);
    edge.addColorStop(0, "rgba(0,0,0,0)");
    edge.addColorStop(1, "rgba(0,0,0,0.45)");
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(214,170,92,0.55)";
    g.lineWidth = 3;
    g.strokeRect(26, 26, w - 52, h - 52);
    // a faint emblem ring where the medal sits
    g.strokeStyle = "rgba(214,170,92,0.18)";
    g.lineWidth = 2;
    g.beginPath(); g.arc(w * 0.2, h * 0.47, 138, 0, Math.PI * 2); g.stroke();
    const x = w * 0.405, right = w - 70;
    g.textAlign = "left";
    g.fillStyle = "#d9a656";
    g.font = `600 30px ${FONT}`;
    g.fillText(over.toUpperCase().split("").join("\u200a"), x, 168, right - x);
    g.fillStyle = "#f6efe3";
    g.font = `700 92px ${FONT}`;
    g.fillText(title, x, 268, right - x);
    g.fillStyle = "#d8cfc2";
    g.font = `500 42px ${FONT}`;
    let y = wrap(g, note, x, 340, right - x, 52);
    if (detail) {
      g.fillStyle = "#9c9387";
      g.font = `400 30px ${FONT}`;
      wrap(g, detail, x, y + 14, right - x, 40);
    }
    // engraved brass plate along the bottom
    g.fillStyle = "rgba(214,170,92,0.85)";
    g.fillRect(x, h - 96, 220, 4);
  });

/** Struck face of a medal or a seal: raised rim and a number or mark. */
export const medal = (mark, tone) =>
  sheet(256, 256, tone, (g, w, h) => {
    const shine = g.createLinearGradient(0, 0, w, h);
    shine.addColorStop(0, "rgba(255,255,255,0.45)");
    shine.addColorStop(0.5, "rgba(255,255,255,0)");
    shine.addColorStop(1, "rgba(0,0,0,0.35)");
    g.fillStyle = shine;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 6;
    g.beginPath(); g.arc(w / 2, h / 2, 104, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.4)";
    g.lineWidth = 3;
    g.beginPath(); g.arc(w / 2, h / 2, 96, 0, Math.PI * 2); g.stroke();
    // laurel dots round the rim
    g.fillStyle = "rgba(0,0,0,0.28)";
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      g.beginPath(); g.arc(w / 2 + Math.cos(a) * 113, h / 2 + Math.sin(a) * 113, 3.2, 0, Math.PI * 2); g.fill();
    }
    // The coin's cap (a cylinder turned to face the room) shows this picture a quarter turn clockwise.
    g.translate(w / 2, h / 2);
    g.rotate(-Math.PI / 2);
    g.translate(-w / 2, -h / 2);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 ${mark.length > 1 ? 96 : 120}px ${FONT}`;
    g.fillStyle = "rgba(0,0,0,0.35)";
    g.fillText(mark, w / 2 + 3, h / 2 + 7);
    g.fillStyle = "rgba(255,250,235,0.92)";
    g.fillText(mark, w / 2, h / 2 + 4);
  });

/** Top sheet of a printed paper: title bar and lines of text. */
export const paper = () =>
  sheet(256, 330, "#f2eee6", (g, w) => {
    g.fillStyle = "#7c1c26";
    g.fillRect(24, 26, w - 48, 14);
    g.fillStyle = "#3a3632";
    g.fillRect(24, 54, w - 90, 9);
    g.fillStyle = "#9a948c";
    for (let i = 0; i < 16; i++) {
      const col = i < 8 ? 0 : 1, row = i % 8;
      g.fillRect(24 + col * 108, 92 + row * 26, i % 5 === 4 ? 60 : 96, 6);
    }
    g.fillStyle = "#c9c2b8";
    g.fillRect(24, 304, w - 48, 4);
  });
