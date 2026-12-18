import { CanvasTexture, SRGBColorSpace } from "three";

// Everything readable inside the hangar is drawn here, so it can change without Blender.
// Printed things are ink only: the paper below them belongs to the model and its baked light.
const INK = "#26211d";
const MAROON = "#7c1c26";
const FONT = "Poppins, system-ui, sans-serif";

const WEIGHTS = ["400 20px Poppins", "600 20px Poppins", "700 20px Poppins"];
export const fontReady = () => WEIGHTS.every((f) => document.fonts.check(f));
export const loadFont = () => Promise.allSettled(WEIGHTS.map((f) => document.fonts.load(f)));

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

// Placeholder until the real screenshots arrive.
export const screen = (title, note) =>
  sheet(1024, 594, "#152a33", (g, w, h) => {
    g.fillStyle = "#1d3a46";
    g.fillRect(0, 0, w, 54);
    g.fillStyle = "#4f7482";
    for (let i = 0; i < 3; i++) g.fillRect(28 + i * 26, 20, 14, 14);
    g.fillStyle = "#f3f0e8";
    g.textAlign = "center";
    g.font = `600 78px ${FONT}`;
    g.fillText(title, w / 2, h / 2 + 34, w - 90);
    g.fillStyle = "#a9c3cc";
    g.font = `400 40px ${FONT}`;
    g.fillText(note, w / 2, h / 2 + 100, w - 90);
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

export const plaque = (title, note) =>
  sheet(900, 580, null, (g, w, h) => {
    g.strokeStyle = MAROON;
    g.lineWidth = 6;
    g.strokeRect(34, 34, w - 68, h - 68);
    g.textAlign = "center";
    g.fillStyle = MAROON;
    g.font = `700 104px ${FONT}`;
    g.fillText(title, w / 2, h / 2 + 16, w - 130);
    g.fillStyle = INK;
    g.font = `400 46px ${FONT}`;
    g.fillText(note, w / 2, h / 2 + 100, w - 130);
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
