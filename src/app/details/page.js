import DetailTabs from "@/components/hangar/DetailTabs";
import { CASES } from "@/components/hangar/cases";
import css from "@/components/hangar/hangar.module.css";
import { STOPS, ZONES } from "@/components/hangar/layout";
import { Big_Shoulders_Stencil } from "next/font/google";
import Link from "next/link";

// Bay numbers in the stencil face, as in the hangar (DESIGN.md).
const stencil = Big_Shoulders_Stencil({ subsets: ["latin"], weight: "700", variable: "--font-stencil", display: "swap", adjustFontFallback: false });

export const viewport = { viewportFit: "cover", themeColor: "#f3eee6" };

export const metadata = {
  title: "Project details, Muhammad Pramudito",
  description: "The quadplane and three systems from the hangar: the problem, my part, how it works and the stack.",
  robots: { index: false, follow: false }, // with the hangar, until the redesign replaces the old site
};

const ORDER = ["ai-gcs", "akasha", "hris", "quadplane"];

const bay = (id) => String(ZONES.findIndex((z) => z.id === STOPS.find((s) => s.id === id).zone) + 1).padStart(2, "0");

/** The hangar's cases on one page: the same tabs, each with a way back to its own stop in the hangar. */
export default function DetailsPage() {
  return (
    <div className={`${stencil.variable} ${css.doc}`}>
      <header className={css.doctop}>
        <Link href="/hangar">Muhammad Pramudito</Link>
        <Link href="/hangar#desk">Back to the hangar</Link>
      </header>
      <div className={css.docbody}>
        <h1>Project details</h1>
        <p>The three systems on the control desk and the aircraft on the hangar floor, one question per tab.</p>
        {ORDER.map((id) => {
          const c = CASES[id];
          return (
            <section key={id} id={id} className={css.doccase} aria-labelledby={`${id}-title`}>
              <p className={css.place}><b className={css.bay}>{bay(id)}</b> <span>{c.place}</span></p>
              <h2 id={`${id}-title`}>{c.title}</h2>
              <p className={css.lede}>{c.lede}</p>
              <DetailTabs name={`${c.title}: details`} tabs={c.tabs} paper />
              <Link className={css.back} href={`/hangar#${id}`}>See it in the hangar</Link>
            </section>
          );
        })}
      </div>
    </div>
  );
}
