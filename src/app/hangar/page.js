import AircraftControls from "@/components/hangar/AircraftControls";
import EndActions from "@/components/hangar/EndActions";
import HangarStage from "@/components/hangar/HangarStage";
import PlanGate from "@/components/hangar/PlanGate";
import css from "@/components/hangar/hangar.module.css";
import { STOPS, ZONES } from "@/components/hangar/layout";
import SheetToggle from "@/components/hangar/SheetToggle";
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
];

// Greybox for judging layout and camera. Copy comes from docs/naskah-hanggar.md.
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

function Stop({ id, children }) {
  const i = STOPS.findIndex((s) => s.id === id);
  const prev = STOPS[i - 1], next = STOPS[i + 1];
  const bay = ZONES.findIndex((z) => z.id === STOPS[i].zone) + 1;
  return (
    <section id={id} className={css.stop}>
      <div className={css.pin}>
        <div className={css.panel}>
          <SheetToggle />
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
// same details are on the screens, the logbook, the pegboard and the wall.
const More = ({ label = "Details", children }) => (
  <details className={css.more}>
    <summary>{label}</summary>
    {children}
  </details>
);

export default function HangarPage() {
  return (
    <div className={stencil.variable}>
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

        <Stop id="quadplane">
          <h2>Quadplane Tiltrotor</h2>
          <p className={css.lede}>
            The aircraft my team flew. I worked on its software: flight controller parameters, the
            hover-to-cruise transition, and mission setup.
          </p>
          <AircraftControls />
          <More>
              <p>It takes off straight up like a drone, tilts its rotors forward, then cruises on its wings like a plane.</p>
              <p className={css.tech}>ArduPilot, Pixhawk, Mission Planner, MAVLink</p>
          </More>
        </Stop>

        <Stop id="desk">
          <h2>Control Desk</h2>
          <p className={css.lede}>Three systems I can walk you through in detail. Pick a screen.</p>
          <More>
              <ul>
                <li><a href="#ai-gcs">AI Ground Control Station</a></li>
                <li><a href="#akasha">Akasha Planner</a></li>
                <li><a href="#hris">Human Resource Information System</a></li>
              </ul>
          </More>
        </Stop>

        <Stop id="ai-gcs">
          <h2>AI Ground Control Station</h2>
          <p className={css.lede}>Fly a quadplane from a browser, by voice or by text.</p>
          <More label="Read the case">
            <h3>My part</h3>
            <p>I led the programming team and wrote the first version of the WebSocket bridge and the web interface.</p>
            <h3>The problem</h3>
            <p>
              During a flight, a pilot has to watch the aircraft and work the ground station at the same
              time. We wanted the pilot to ask for data or give a command without hunting through menus.
            </p>
            <h3>How it works</h3>
            <ul>
              <li>The browser shows the map, flight display, and waypoints. It requests the aircraft&apos;s state ten times a second.</li>
              <li>A Python bridge runs inside MAVProxy and translates between the browser and the aircraft.</li>
              <li>Spoken commands such as arm, disarm, take off, and land go straight to the aircraft. They never wait for the AI.</li>
            </ul>
            <p className={css.tech}>Python, WebSocket, JavaScript, MAVLink, MAVProxy, OpenAI API</p>
          </More>
        </Stop>

        <Stop id="akasha">
          <h2>Akasha Planner</h2>
          <p className={css.lede}>A ground control station that fits on an Android device.</p>
          <More label="Read the case">
            <h3>My part</h3>
            <p>I led development and wrote the MAVLink layer that sends commands to the aircraft and reads its telemetry back.</p>
            <h3>The problem</h3>
            <p>A laptop is awkward on a flying field. The team needed to monitor and command the aircraft from something they could hold.</p>
            <h3>Result</h3>
            <p>Registered as a copyrighted computer program in Indonesia (HAKI EC002024185112). It contributed to our 2nd place at KRTI 2024 Region 1.</p>
            <p className={css.tech}>Kotlin, Java, MAVLink, Android</p>
          </More>
        </Stop>

        <Stop id="hris">
          <h2>Human Resource Information System</h2>
          <p className={css.lede}>Daily HR work for more than 100 employees, in one system.</p>
          <More label="Read the case">
            <h3>My part</h3>
            <p>Backend development in a 10-person intern team: database design, REST API, business rules, and role-based access.</p>
            <h3>The problem</h3>
            <p>PT Indarchi Architect Team needed one place for personnel records, attendance, project management, and reporting.</p>
            <h3>Result</h3>
            <p>The system went live and is used by more than 100 employees.</p>
            <p className={css.tech}>Laravel, Inertia.js, MySQL, REST API</p>
          </More>
        </Stop>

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
          <More label="The list">
            <dl className={css.stack}>
              <dt>Backend</dt>
              <dd>Laravel, Node.js with Next.js, Python, REST API, MySQL, PostgreSQL</dd>
              <dt>UAV</dt>
              <dd>ArduPilot, MAVLink, MAVProxy, Mission Planner</dd>
              <dt>Frontend and mobile</dt>
              <dd>JavaScript, TypeScript, Vue.js, Inertia.js, Kotlin, Java</dd>
              <dt>Tools</dt>
              <dd>Git, Docker</dd>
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
              Workshop props and surfaces from <a href="https://polyhaven.com" target="_blank" rel="noopener">Poly Haven</a> (CC0).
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
