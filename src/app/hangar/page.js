import AircraftControls from "@/components/hangar/AircraftControls";
import HangarStage from "@/components/hangar/HangarStage";
import PlanGate from "@/components/hangar/PlanGate";
import css from "@/components/hangar/hangar.module.css";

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

function Stop({ id, children }) {
  return (
    <section id={id} className={css.stop}>
      <div className={css.pin}>
        <div className={css.panel}>{children}</div>
      </div>
    </section>
  );
}

const Case = ({ children }) => (
  <details>
    <summary>Read the case</summary>
    {children}
  </details>
);

export default function HangarPage() {
  return (
    <>
      <HangarStage />
      <PlanGate className={css.walk}>
        <Stop id="aircraft">
          <p className={css.role}>Backend Developer &amp; UAV Engineer</p>
          <h1>Muhammad Pramudito</h1>
          <p>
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
          <p>
            This is the aircraft my team flew. It takes off straight up like a drone, tilts its rotors
            forward, then cruises on its wings like a plane. I worked on the software side: flight
            controller parameters, the hover-to-cruise transition, and mission setup.
          </p>
          <AircraftControls />
          <p className={css.tech}>ArduPilot, Pixhawk, Mission Planner, MAVLink</p>
        </Stop>

        <Stop id="desk">
          <h2>Control Desk</h2>
          <p>Three systems I can walk you through in detail. Pick a screen.</p>
          <ul>
            <li>AI Ground Control Station</li>
            <li>Akasha Planner</li>
            <li>Human Resource Information System</li>
          </ul>
        </Stop>

        <Stop id="ai-gcs">
          <h2>AI Ground Control Station</h2>
          <p>Fly a quadplane from a browser, by voice or by text.</p>
          <h3>My part</h3>
          <p>I led the programming team and wrote the first version of the WebSocket bridge and the web interface.</p>
          <Case>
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
          </Case>
          <p className={css.tech}>Python, WebSocket, JavaScript, MAVLink, MAVProxy, OpenAI API</p>
        </Stop>

        <Stop id="akasha">
          <h2>Akasha Planner</h2>
          <p>A ground control station that fits on an Android device.</p>
          <h3>My part</h3>
          <p>I led development and wrote the MAVLink layer that sends commands to the aircraft and reads its telemetry back.</p>
          <Case>
            <h3>The problem</h3>
            <p>A laptop is awkward on a flying field. The team needed to monitor and command the aircraft from something they could hold.</p>
            <h3>Result</h3>
            <p>Registered as a copyrighted computer program in Indonesia (HAKI EC002024185112). It contributed to our 2nd place at KRTI 2024 Region 1.</p>
          </Case>
          <p className={css.tech}>Kotlin, Java, MAVLink, Android</p>
        </Stop>

        <Stop id="hris">
          <h2>Human Resource Information System</h2>
          <p>Daily HR work for more than 100 employees, in one system.</p>
          <h3>My part</h3>
          <p>Backend development in a 10-person intern team: database design, REST API, business rules, and role-based access.</p>
          <Case>
            <h3>The problem</h3>
            <p>PT Indarchi Architect Team needed one place for personnel records, attendance, project management, and reporting.</p>
            <h3>Result</h3>
            <p>The system went live and is used by more than 100 employees.</p>
          </Case>
          <p className={css.tech}>Laravel, Inertia.js, MySQL, REST API</p>
        </Stop>

        <Stop id="logbook">
          <h2>Logbook</h2>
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
        </Stop>

        <Stop id="toolbox">
          <h2>Toolbox</h2>
          <dl>
            <dt>Backend</dt>
            <dd>Laravel, Node.js with Next.js, Python, REST API, MySQL, PostgreSQL</dd>
            <dt>UAV</dt>
            <dd>ArduPilot, MAVLink, MAVProxy, Mission Planner</dd>
            <dt>Frontend and mobile</dt>
            <dd>JavaScript, TypeScript, Vue.js, Inertia.js, Kotlin, Java</dd>
            <dt>Tools</dt>
            <dd>Git, Docker</dd>
          </dl>
        </Stop>

        <Stop id="wall">
          <h2>The Wall</h2>
          <p>Competitions, research, and long nights getting the aircraft ready.</p>
          <ul>
            <li>2nd Place, KRTI 2024 Region 1</li>
            <li>Top 10 Finalist, Indonesia Aerospace Hackathon 2025</li>
            <li>Registered Software Copyright, Akasha Planner</li>
            <li>First-Author Publication, 2026</li>
          </ul>
        </Stop>

        <Stop id="photos">
          <h2>On the field</h2>
          <p>Test flights, judging days, and the team behind the aircraft, 2023 to 2025.</p>
        </Stop>

        <Stop id="contact">
          <h2>Cleared for takeoff</h2>
          <p>
            I&apos;m open to backend and UAV software roles, freelance projects, and collaborations. Tell me
            what you&apos;re building.
          </p>
          <div className={css.actions}>
            <a href="mailto:pramudito.work123@gmail.com">Email me</a>
            <a href={CV}>Download CV</a>
          </div>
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
              The hangar, the quadplane and the team&apos;s cases are my own models.
            </p>
          </details>
        </Stop>
      </PlanGate>
    </>
  );
}
