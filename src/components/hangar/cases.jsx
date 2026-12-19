import css from "./hangar.module.css";

// The longer notes of the stops that have them, one tab per question a reader asks: what was the
// problem, what did I do, how does it work or what came of it, what is it built with. Shared by the
// hangar's captions and the /details page, so the two never drift apart. Copy: docs/naskah-hanggar.md.
export const CASES = {
  quadplane: {
    title: "Quadplane Tiltrotor",
    place: "Hangar floor",
    lede: "The aircraft my team flew. I worked on its software: flight controller parameters, the hover-to-cruise transition, and mission setup.",
    tabs: [
      ["How it flies", <p key="a">It takes off straight up like a drone, tilts its rotors forward, then cruises on its wings like a plane.</p>],
      ["Stack", <p key="b" className={css.tech}>ArduPilot, Pixhawk, Mission Planner, MAVLink</p>],
    ],
  },
  "ai-gcs": {
    title: "AI Ground Control Station",
    place: "Control desk, left screen",
    lede: "Fly a quadplane from a browser, by voice or by text.",
    tabs: [
      ["Problem", <p key="a">During a flight, a pilot has to watch the aircraft and work the ground station at the same time. We wanted the pilot to ask for data or give a command without hunting through menus.</p>],
      ["My part", <p key="b">I led the programming team and wrote the first version of the WebSocket bridge and the web interface.</p>],
      ["How it works", (
        <ul key="c">
          <li>The browser shows the map, flight display, and waypoints. It requests the aircraft&apos;s state ten times a second.</li>
          <li>A Python bridge runs inside MAVProxy and translates between the browser and the aircraft.</li>
          <li>Spoken commands such as arm, disarm, take off, and land go straight to the aircraft. They never wait for the AI.</li>
        </ul>
      )],
      ["Stack", <p key="d" className={css.tech}>Python, WebSocket, JavaScript, MAVLink, MAVProxy, OpenAI API</p>],
    ],
  },
  akasha: {
    title: "Akasha Planner",
    place: "Control desk, middle screen",
    lede: "A ground control station that fits on an Android device.",
    tabs: [
      ["Problem", <p key="a">A laptop is awkward on a flying field. The team needed to monitor and command the aircraft from something they could hold.</p>],
      ["My part", <p key="b">I led development and wrote the MAVLink layer that sends commands to the aircraft and reads its telemetry back.</p>],
      ["Result", <p key="c">Registered as a copyrighted computer program in Indonesia (HAKI EC002024185112). It contributed to our 2nd place at KRTI 2024 Region 1.</p>],
      ["Stack", <p key="d" className={css.tech}>Kotlin, Java, MAVLink, Android</p>],
    ],
  },
  hris: {
    title: "Human Resource Information System",
    place: "Control desk, right screen",
    lede: "Daily HR work for more than 100 employees, in one system.",
    tabs: [
      ["Problem", <p key="a">PT Indarchi Architect Team needed one place for personnel records, attendance, project management, and reporting.</p>],
      ["My part", <p key="b">Backend development in a 10-person intern team: database design, REST API, business rules, and role-based access.</p>],
      ["Result", <p key="c">The system went live and is used by more than 100 employees.</p>],
      ["Stack", <p key="d" className={css.tech}>Laravel, Inertia.js, MySQL, REST API</p>],
    ],
  },
};

// The toolbox's four groups, as on the pegboard's own labels (Board.jsx GROUPS), with what hangs in each.
export const STACK = [
  ["backend", "Backend", "Laravel, Node.js with Next.js, Python, REST API, MySQL, PostgreSQL"],
  ["uav", "UAV", "ArduPilot, MAVLink, MAVProxy, Mission Planner"],
  ["frontend", "Frontend & mobile", "JavaScript, TypeScript, Vue.js, Inertia.js, Kotlin, Java"],
  ["tools", "Tools", "Git, Docker"],
];
