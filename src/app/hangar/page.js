import AircraftControls from "@/components/hangar/AircraftControls";
import EndActions from "@/components/hangar/EndActions";
import HangarStage from "@/components/hangar/HangarStage";
import PlanGate from "@/components/hangar/PlanGate";
import css from "@/components/hangar/hangar.module.css";
import { STOPS, ZONES } from "@/components/hangar/layout";
import SheetToggle from "@/components/hangar/SheetToggle";
import ScreenLinks from "@/components/hangar/ScreenLinks";
import DetailTabs from "@/components/hangar/DetailTabs";
import StackChips from "@/components/hangar/StackChips";
import { CASES, STACK } from "@/components/hangar/cases";
import { NIGHT_SCRIPT } from "@/components/hangar/night";
import { Big_Shoulders_Stencil } from "next/font/google";

// Bay numbers only, like the stencilled markings on hangar floors and doors (DESIGN.md).
const stencil = Big_Shoulders_Stencil({ subsets: ["latin"], weight: "700", variable: "--font-stencil", display: "swap", adjustFontFallback: false });

// CC BY 4.0 asks for the title, the author, a link and the license.
const SKETCHFAB = [
  ["Dell P2314H 23\" LED Monitor", "dub", "https://sketchfab.com/3d-models/dell-p2314h-23-led-monitor-bb9d6552c2604ef19fa3d879ca6642e7"],
  ["Mechanical keyboard", "FelikinRuslan", "https://sketchfab.com/3d-models/mechanical-keyboard-1ba4055c33674567b51b783701ed05ce"],
  ["Office PC", "fluffyw0lf", "https://sketchfab.com/3d-models/office-pc-69188a48a0b04b18aa015719b0551eaa"],
  ["Drone_Lipo_battery_4s", "3dArenaRaj", "https://sketchfab.com/3d-models/drone-lipo-battery-4s-2279697ec4b44d75813fd365d96a4e07"],
  ["Lipo Battery Safe Bag", "kimgd247", "https://sketchfab.com/3d-models/lipo-battery-safe-bag-f5356b9d5d2c4b318b403065b5f1e1cc"],
  ["Pelican Case Game Ready", "polbrainstorm", "https://sketchfab.com/3d-models/pelican-case-game-ready-39d2111d3ef040cb918d31023ad14bab"],
  ["Euro stacking container 600 x 400 x 230 mm", "danielrosehill", "https://sketchfab.com/3d-models/euro-stacking-container-600-x-400-x-230-mm-55b7019a626041e58a7c4128b589004e"],
  ["Organizer", "Tomations", "https://sketchfab.com/3d-models/organizer-4f52ebe6c8cf432986e47d8de83386ce"],
  ["Wall Light", "jeffbas", "https://sketchfab.com/3d-models/wall-light-d8f0b74a6a8d4f4a9c02f33a212216b3"],
];

// Greybox for judging layout and camera. Copy comes from docs/naskah-hanggar.md.
// Fill the whole display, notch and home bar included; the chrome keeps clear of them with
// env(safe-area-inset-*). The top strip is paper, so the browser's bar matches it.
export const viewport = { viewportFit: "cover", themeColor: "#f3eee6" };

export const metadata = {
  title: "Hangar greybox",
  robots: { index: false, follow: false },
};

const CV = "/cv/CV_Muhammad_Pramudito_Priambodo.pdf";

// Where in the hangar each stop stands, under its bay number (the zone it belongs to).
const PLACES = {
  aircraft: "Hangar floor", quadplane: "Hangar floor", desk: "Control desk", "ai-gcs": "Control desk, left screen",
  akasha: "Control desk, middle screen", hris: "Control desk, right screen", logbook: "Workbench", toolbox: "Pegboard",
  wall: "Right wall", photos: "Right wall", contact: "Hangar door",
};

function Stop({ id, controls = false, children }) {
  const i = STOPS.findIndex((s) => s.id === id);
  const prev = STOPS[i - 1], next = STOPS[i + 1];
  const bay = ZONES.findIndex((z) => z.id === STOPS[i].zone) + 1;
  return (
    <section id={id} className={css.stop}>
      <div className={css.pin}>
        <div className={css.panel}>
          <SheetToggle controls={controls} />
          <p className={css.place}>
            <b className={css.bay}>{String(bay).padStart(2, "0")}</b> <span>{PLACES[id]}</span>
          </p>
          {children}
          <nav className={css.step} aria-label="Tour">
            {prev ? <a href={`#${prev.id}`}>‹ Back</a> : <span />}
            {next && <a href={`#${next.id}`}>Next ›</a>}
          </nav>
        </div>
      </div>
    </section>
  );
}

// The caption keeps to a heading and a line or two; the rest folds in here. Inside the hangar the
// same details are on the screens, the logbook, the pegboard and the wall. data-lenis-prevent: a long
// list scrolls inside under a finger or the wheel, instead of the page.
const More = ({ label = "Details", children }) => (
  <details className={css.more} data-more data-lenis-prevent>
    <summary>{label}</summary>
    {children}
  </details>
);

/** A stop with a case (cases.jsx): its heading, one line, then the case in tabs and a link to it on its own page. */
const Case = ({ id, label = "Read the case", children }) => {
  const c = CASES[id];
  return (
    <>
      <h2>{c.title}</h2>
      <p className={css.lede}>{c.lede}</p>
      {children}
      <More label={label}>
        <DetailTabs name={`${c.title}: details`} tabs={c.tabs} />
        <a className={css.full} href={`/details#${id}`}>Open as a page</a>
      </More>
    </>
  );
};

export default function HangarPage() {
  return (
    <div className={stencil.variable}>
      {/* a saved night mode applies before the first paint, so the day colours never flash */}
      <script dangerouslySetInnerHTML={{ __html: NIGHT_SCRIPT }} />
      <HangarStage />
      <PlanGate className={css.walk}>
        <Stop id="aircraft">
          <p className={css.role}>Backend Developer &amp; UAV Engineer</p>
          <h1>Muhammad Pramudito</h1>
          <p className={css.lede}>
            I&apos;ve built the backend of an HR system used by more than 100 employees, and ground
            control software that sends commands to a quadplane in flight.
          </p>
          <div className={css.actions}>
            <a href="#desk">See the projects</a>
            <a href={CV}>Download CV</a>
          </div>
        </Stop>

        <Stop id="quadplane" controls>
          <Case id="quadplane" label="Details"><AircraftControls /></Case>
        </Stop>

        <Stop id="desk">
          <h2>Control Desk</h2>
          <p className={css.lede}>Three systems I can walk you through in detail. Pick a screen.</p>
          <More>
              <ScreenLinks />
              <a className={css.full} href="/details">All three on one page</a>
          </More>
        </Stop>

        <Stop id="ai-gcs"><Case id="ai-gcs" /></Stop>
        <Stop id="akasha"><Case id="akasha" /></Stop>
        <Stop id="hris"><Case id="hris" /></Stop>

        <Stop id="logbook">
          <h2>Logbook</h2>
          <p className={css.lede}>Where I have worked and studied. The open logbook on the bench has it all.</p>
          <More>
            <dl>
              <dt>Software Engineer Intern, PT Indarchi Architect Team</dt>
              <dd>2025 – 2026</dd>
              <dt>Head of Programming and GCS Division, Bengawan Unmanned Vehicle Team</dt>
              <dd>2024 – 2025</dd>
              <dt>Mobile Development Graduate, Bangkit Academy</dt>
              <dd>2024</dd>
              <dt>Bachelor of Computer Science, Universitas Sebelas Maret</dt>
              <dd>2022 – 2026, GPA 3.63 / 4.00</dd>
            </dl>
          </More>
        </Stop>

        <Stop id="toolbox">
          <h2>Toolbox</h2>
          <p className={css.lede}>Every tag on the board is something I work with. Point at one, or tap it, to see where I used it.</p>
          <StackChips />
          <More label="The list">
            <dl className={css.stack}>
              {STACK.map(([id, group, items]) => [<dt key={id}>{group}</dt>, <dd key={`${id}-d`}>{items}</dd>])}
            </dl>
          </More>
        </Stop>

        <Stop id="wall">
          <h2>The Wall</h2>
          <p className={css.lede}>Competitions, research, and long nights getting the aircraft ready.</p>
          <More>
            <ul>
              <li>2nd Place, KRTI 2024 Region 1</li>
              <li>Top 10 Finalist, Indonesia Aerospace Hackathon 2025</li>
              <li>Registered Software Copyright, Akasha Planner</li>
              <li>First-Author Publication, 2026</li>
            </ul>
          </More>
        </Stop>

        <Stop id="photos">
          <h2>On the field</h2>
          <p className={css.lede}>Test flights, judging days, and the team behind the aircraft, 2023 to 2025.</p>
        </Stop>

        <Stop id="contact">
          <h2>Cleared for takeoff</h2>
          <p className={css.lede}>
            I&apos;m open to backend and UAV software roles, freelance projects, and collaborations. Tell me
            what you&apos;re building.
          </p>
          <div className={css.actions}>
            <a href="mailto:pramudito.work123@gmail.com">Email me</a>
            <a href={CV}>Download CV</a>
          </div>
          <EndActions />
          <details className={css.credits}>
            <summary>3D credits</summary>
            <p>
              Models from Sketchfab under{" "}
              <a href="https://creativecommons.org/licenses/by/4.0/" rel="license noopener" target="_blank">CC BY 4.0</a>,
              simplified and re-lit for this page:
            </p>
            <ul>
              {SKETCHFAB.map(([title, author, url]) => (
                <li key={url}><a href={url} target="_blank" rel="noopener">{title}</a> by {author}</li>
              ))}
            </ul>
            <p>
              Workshop props, surfaces, the skies and the airfield ground from <a href="https://polyhaven.com" target="_blank" rel="noopener">Poly Haven</a> (CC0).
              The hangar, the quadplane and the team&apos;s cases are my own models. Technology logos on the
              toolbox tags from <a href="https://simpleicons.org" target="_blank" rel="noopener">Simple Icons</a> (CC0);
              the marks belong to their owners.
            </p>
          </details>
        </Stop>
      </PlanGate>
    </div>
  );
}
