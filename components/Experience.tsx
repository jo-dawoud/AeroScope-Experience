"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import d from "@/data/reference-results.json";
import questions from "@/data/business-questions.json";
import team from "@/data/team.json";
import Dashboard from "./Dashboard";
import { MonthlyChart, Bars, fmt } from "./Charts";
const chapters = [
  ["intro", "The Departure"],
  ["questions", "The Questions"],
  ["dataset", "The Scale"],
  ["engineering", "The Turbulence"],
  ["dashboard", "The Intelligence"],
  ["answers", "The Clarity"],
  ["team", "The People"],
];
const source = "https://github.com/jo-dawoud/Depi_Final_Project";
function Eyebrow({ n, children }: { n: string; children: React.ReactNode }) {
  return (
    <div className="eyebrow">
      <span>{n} /</span>
      {children}
    </div>
  );
}
function Source({
  children = "Historical reference results",
}: {
  children?: React.ReactNode;
}) {
  return (
    <a
      className="source"
      href={`${source}/tree/main/SQL/Results`}
      target="_blank"
      rel="noreferrer"
    >
      ↗ {children}
    </a>
  );
}
function Code({ text, name }: { text: string; name: string }) {
  return (
    <div className="code-panel">
      <div className="code-heading">
        <span className="status-dot" />
        {name}
        <span>ORIGINAL EXCERPT</span>
      </div>
      <pre tabIndex={0} aria-label={`${name}, authentic project excerpt`}>
        <code>
          {text.split("\n").map((line, i) => (
            <span
              className={`code-line ${/assert|COUNT_BIG|ELIGIBLE|ge\(15\)|default=/.test(line) ? "highlight" : ""}`}
              key={i}
            >
              <i>{String(i + 1).padStart(2, "0")}</i>
              {line
                .split(
                  /('.*?'|\b(?:SELECT|FROM|WHERE|CASE|WHEN|THEN|END|AS|WITH|GROUP BY|import|for|in|assert|print|default)\b)/g,
                )
                .map((s, j) => (
                  <span
                    className={
                      s.startsWith("'")
                        ? "string"
                        : /^[A-Z ]+$/.test(s)
                          ? "keyword"
                          : ""
                    }
                    key={j}
                  >
                    {s}
                  </span>
                ))}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
function useAmbience(active: number) {
  const [sound, setSound] = useState(false);
  const tracks = useRef<HTMLAudioElement[]>([]);
  useEffect(() => {
    if (!sound) return;
    const files = ["flight", "storm", "clear"];
    tracks.current = files.map((f) => {
      const a = new Audio(`/audio/${f}.mp3`);
      a.loop = true;
      a.volume = 0;
      return a;
    });
    return () => {
      tracks.current.forEach((a) => {
        gsap.killTweensOf(a);
        a.pause();
      });
      tracks.current = [];
    };
  }, [sound]);
  useEffect(() => {
    if (!sound) return;
    const target = active === 6 ? -1 : active === 3 ? 1 : active >= 4 ? 2 : 0;
    tracks.current.forEach((a, i) => {
      gsap.killTweensOf(a);
      if (i === target) {
        a.play().catch(() => setSound(false));
        gsap.to(a, { volume: 0.12, duration: 1 });
      } else
        gsap.to(a, { volume: 0, duration: 1, onComplete: () => a.pause() });
    });
    const hidden = () => {
      if (document.hidden) setSound(false);
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [active, sound]);
  return {
    sound,
    toggle: () => {
      if (sound)
        tracks.current.forEach((a) => {
          a.pause();
          a.volume = 0;
        });
      setSound(!sound);
    },
  };
}
export default function Experience({
  codes,
  portraits,
}: {
  codes: string[];
  portraits: Record<string, string>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [index, setIndex] = useState(false);
  const indexButton = useRef<HTMLButtonElement>(null);
  const { sound, toggle } = useAmbience(active);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIndex(false);
        indexButton.current?.focus();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate: (s) => {
          if (progress.current)
            progress.current.style.transform = `scaleX(${s.progress})`;
          let current = 0;
          chapters.forEach(([id], i) => {
            if (
              (document.getElementById(id)?.getBoundingClientRect().top ?? 0) <=
              innerHeight * 0.4
            )
              current = i;
          });
          setActive(current);
        },
      });
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(".aircraft", {
          yPercent: -27,
          scale: 1.18,
          rotation: -2,
          ease: "none",
          scrollTrigger: {
            trigger: "#intro",
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
        gsap.to(".far-clouds", {
          yPercent: 12,
          ease: "none",
          scrollTrigger: {
            trigger: "#intro",
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
        gsap.to(".hero-clouds", {
          yPercent: 28,
          scale: 1.15,
          ease: "none",
          scrollTrigger: {
            trigger: "#intro",
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
        gsap.to(".hero-title", {
          yPercent: 32,
          opacity: 0.15,
          ease: "none",
          scrollTrigger: {
            trigger: "#intro",
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
        gsap.utils.toArray<HTMLElement>(".reveal").forEach((el) =>
          gsap.fromTo(
            el,
            { y: 45, opacity: 0.15 },
            {
              y: 0,
              opacity: 1,
              ease: "none",
              scrollTrigger: {
                trigger: el,
                start: "top 96%",
                end: "top 67%",
                scrub: true,
              },
            },
          ),
        );
        gsap.utils.toArray<HTMLElement>(".team-scene").forEach((el) => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: el,
              start: "top 88%",
              end: "top 15%",
              scrub: true,
            },
          });
          tl.fromTo(
            el.querySelector(".leader"),
            { y: 50, opacity: 0.15 },
            { y: 0, opacity: 1, duration: 0.6 },
          );
          const contributor = el.querySelector(".contributor");
          if (contributor)
            tl.fromTo(
              contributor,
              { y: 50, opacity: 0.15 },
              { y: 0, opacity: 1, duration: 0.4 },
              0.35,
            );
        });
        gsap.utils.toArray<HTMLElement>(".code-panel").forEach((el) =>
          gsap.fromTo(
            el.querySelectorAll(".highlight"),
            { backgroundColor: "rgba(255,92,0,0)" },
            {
              backgroundColor: "rgba(255,92,0,.13)",
              stagger: 0.1,
              scrollTrigger: {
                trigger: el,
                start: "top 85%",
                end: "top 20%",
                scrub: true,
              },
            },
          ),
        );
        const counter = document.querySelector(".flight-count");
        const state = { value: 0 };
        gsap.to(state, {
          value: d.overall.total_flights,
          ease: "none",
          onUpdate: () => {
            if (counter) counter.textContent = fmt(Math.round(state.value));
          },
          scrollTrigger: {
            trigger: "#dataset",
            start: "top 90%",
            end: "top 20%",
            scrub: true,
          },
        });
        gsap.utils
          .toArray<SVGPolylineElement>(".engineering-chart .chart-line")
          .forEach((el) => {
            const len = el.getTotalLength();
            gsap.fromTo(
              el,
              { strokeDasharray: len, strokeDashoffset: len },
              {
                strokeDashoffset: 0,
                ease: "none",
                scrollTrigger: {
                  trigger: el,
                  start: "top 85%",
                  end: "top 35%",
                  scrub: true,
                },
              },
            );
          });
      });
    }, root);
    document.fonts.ready.then(() => ScrollTrigger.refresh());
    return () => {
      mm.revert();
      ctx.revert();
    };
  }, []);
  return (
    <div ref={root} className={`experience scene-${active}`}>
      <a href="#main" className="skip-link">
        Skip to story
      </a>
      <header
        className={`hud ${active === 1 || active === 2 || active === 5 ? "light-hud" : ""}`}
      >
        <a className="wordmark" href="#intro">
          AEROSCOPE<span>.</span>
        </a>
        <span className="hud-center">FLIGHT DATA / A NEW PERSPECTIVE</span>
        <div>
          <button
            onClick={toggle}
            aria-pressed={sound}
            aria-label={sound ? "Mute ambience" : "Enable ambience"}
          >
            <span className="sound-icon">{sound ? "▥" : "▱"}</span> SOUND{" "}
            {sound ? "ON" : "OFF"}
          </button>
          <button
            ref={indexButton}
            onClick={() => setIndex(!index)}
            aria-expanded={index}
            aria-controls="chapter-index"
          >
            {index ? "CLOSE −" : "INDEX +"}
          </button>
        </div>
      </header>
      {index && (
        <nav
          id="chapter-index"
          className="index-panel"
          aria-label="Chapter index"
        >
          <span className="eyebrow">YOUR FLIGHT PLAN</span>
          {chapters.map(([id, name], i) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={() => {
                setIndex(false);
                requestAnimationFrame(() =>
                  document.getElementById(id)?.focus({ preventScroll: true }),
                );
              }}
            >
              <span>0{i + 1}</span>
              {name}
              <b>↗</b>
            </a>
          ))}
        </nav>
      )}
      <div className="bottom-hud">
        <span>
          0{active + 1} / {chapters[active][1].toUpperCase()}
        </span>
        <span>AEROSCOPE — 2015</span>
        <div ref={progress} className="progress" />
      </div>
      <main id="main">
        <section id="intro" tabIndex={-1} className="hero chapter">
          <img
            className="hero-atmosphere"
            src="/images/atmosphere/opening.svg"
            alt=""
          />
          <div className="hero-grid" />
          <img
            className="far-clouds"
            src="/images/atmosphere/clouds-far.svg"
            alt=""
          />
          <div className="hero-topline">
            <span>DEPI • DATA ANALYSIS TRACK</span>
            <span>2015 · UNITED STATES</span>
          </div>
          <div className="hero-title">
            <p className="eyebrow">
              <span>01 /</span> THE DEPARTURE
            </p>
            <h1>
              BEYOND
              <br />
              THE DELAY<span>.</span>
            </h1>
          </div>
          <div className="raw-field field-a">
            ORIGIN_AIRPORT
            <br />
            DESTINATION_AIRPORT
          </div>
          <div className="raw-field field-b">
            ARRIVAL_DELAY
            <br />
            FLIGHT_STATUS
          </div>
          <img
            className="aircraft"
            src="/images/atmosphere/aircraft.svg"
            alt="Original front-view airliner illustration"
            fetchPriority="high"
          />
          <img
            className="hero-clouds"
            src="/images/atmosphere/clouds-near.svg"
            alt=""
          />
          <div className="altitude" aria-hidden="true">
            <span>—</span>
            <span>—</span>
            <span>────</span>
            <span>—</span>
            <span>—</span>
          </div>
          <div className="hero-bottom">
            <a href="#questions" className="scroll-cue">
              ↓ <span>SCROLL TO BEGIN</span>
            </a>
            <p>
              5,819,079 flights.
              <br />
              <span>One clearer perspective.</span>
            </p>
            <span className="flight-stamp">
              US DOMESTIC
              <br />
              HISTORICAL FLIGHTS ↗
            </span>
          </div>
        </section>
        <section
          id="questions"
          tabIndex={-1}
          className="chapter questions light"
        >
          <Eyebrow n="02">THE QUESTIONS</Eyebrow>
          <div className="section-intro reveal">
            <h2>
              Eight questions.
              <br />
              <span>One analytical journey.</span>
            </h2>
            <p>
              What can historical flight data tell us about operational
              performance?
            </p>
          </div>
          <div className="question-list">
            {questions.map((q, i) => (
              <article className="question reveal" key={q.id}>
                <span className="question-number">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <span className="mono">{q.id}</span>
                  <h3>{q.question}</h3>
                </div>
                <span className="question-arrow" aria-hidden="true">
                  ↗
                </span>
              </article>
            ))}
          </div>
          <p className="category-line">
            Airlines <span>·</span> Airports <span>·</span> Time <span>·</span>{" "}
            Routes <span>·</span> Disruptions
          </p>
        </section>
        <section id="dataset" tabIndex={-1} className="chapter dataset">
          <Eyebrow n="03">THE SCALE</Eyebrow>
          <div className="reveal">
            <h2>
              The scale of
              <br />
              the journey.
            </h2>
            <p>2015 U.S. domestic flights</p>
          </div>
          <div className="scale-count" aria-label="5,819,079 flights">
            <span className="flight-count" aria-hidden="true">
              5,819,079
            </span>
            <span className="mono">FLIGHTS / ONE YEAR</span>
          </div>
          <div className="dataset-stats reveal">
            <div>
              <b>14</b>
              <span>AIRLINES</span>
            </div>
            <div>
              <b>322</b>
              <span>AIRPORT REFERENCE ROWS</span>
            </div>
            <div>
              <b>31</b>
              <span>RAW FLIGHT COLUMNS</span>
            </div>
          </div>
          <div className="file-heading reveal">
            <h3>
              Three source files.
              <br />
              One analytical foundation.
            </h3>
            <a
              className="source"
              href="https://www.kaggle.com/datasets/usdot/flight-delays/data"
            >
              ↗ Original DOT dataset / Kaggle
            </a>
          </div>
          <div className="files reveal">
            {[
              [
                "flights.csv",
                "5,819,079 × 31",
                "AIRLINE / ORIGIN_AIRPORT / DESTINATION_AIRPORT",
              ],
              ["airlines.csv", "14 × 2", "IATA_CODE / AIRLINE"],
              ["airports.csv", "322 × 7", "IATA_CODE / AIRPORT / CITY / STATE"],
            ].map(([name, size, fields]) => (
              <div className="file" key={name}>
                <span className="mono">↗ SOURCE FILE</span>
                <h4>{name}</h4>
                <b>{size}</b>
                <p>{fields}</p>
              </div>
            ))}
          </div>
          <div className="relation reveal">
            <span>AIRLINES</span>
            <i>← AIRLINE →</i>
            <b>FLIGHTS</b>
            <i>← ORIGIN / DESTINATION →</i>
            <span>AIRPORTS</span>
          </div>
          <p className="dataset-note">
            Shared-key relationship illustration · 12 months · Historical,
            descriptive and diagnostic. No live tracking or prediction.
          </p>
        </section>
        <section id="engineering" tabIndex={-1} className="chapter engineering">
          <Eyebrow n="04">THE TURBULENCE</Eyebrow>
          <div className="engineering-audit">
            <div className="reveal">
              <span className="mono orange">01 / DATA AUDIT</span>
              <h2>
                Real data
                <br />
                is rarely
                <br />
                <em>ready.</em>
              </h2>
              <p>
                Before a pattern can be trusted,
                <br />
                the foundation must be questioned.
              </p>
            </div>
            <div className="audit-list reveal">
              {[
                [
                  "486,165",
                  "October rows affected by an identifier format switch.",
                ],
                [
                  "628 → 322",
                  "Raw origin identifiers vs. reference airports · initial EDA.",
                ],
                ["33", "Extreme delay records flagged, not deleted."],
                ["28", "Provisional mapping rows retained for review."],
              ].map(([v, l]) => (
                <div key={v}>
                  <strong>{v}</strong>
                  <p>{l}</p>
                </div>
              ))}
              <p>
                Structural NULLs are meaningful. Negative delays preserve early
                arrivals. Two records share a potential duplicate key but have
                different destinations; all rows are retained.
              </p>
            </div>
          </div>
          <div className="engineering-scene">
            <div className="engineering-heading reveal">
              <span className="mono orange">02 / PYTHON · CLEANING</span>
              <h2>
                Make the data
                <br />
                <span>trustworthy.</span>
              </h2>
            </div>
            <div className="engineering-split">
              <Code text={codes[0]} name="python-cleaning.py" />
              <div className="transformation reveal">
                <span className="mono">PRESERVE. NORMALIZE. FLAG.</span>
                <div className="mapping">
                  <span>15497</span>
                  <b>↓</b>
                  <span>provisional mapping</span>
                </div>
                <p>
                  Normalize identifiers. Keep the original. Flag uncertainty.
                </p>
                <div className="retained">
                  <strong>5,819,079</strong>
                  <span>ROWS RETAINED</span>
                </div>
                <p>
                  28 provisional mapping rows. Historical mappings are not all
                  verified.
                </p>
                <div className="chips">
                  {[
                    "FLIGHT_DATE",
                    "DEPARTURE_HOUR",
                    "TIME_OF_DAY",
                    "ROUTE",
                    "ARRIVAL_KPI_ELIGIBLE",
                  ].map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="engineering-scene">
            <div className="engineering-heading reveal">
              <span className="mono orange">03 / EXPLORATORY ANALYSIS</span>
              <h2>
                Patterns begin
                <br />
                <span>to emerge.</span>
              </h2>
            </div>
            <div className="engineering-split">
              <div className="engineering-chart reveal">
                <MonthlyChart volume={false} />
                <div className="finding-pair">
                  <div>
                    <b>23.48%</b>
                    <span>JUNE / ARRIVAL DELAY RATE</span>
                  </div>
                  <div>
                    <b>12.44%</b>
                    <span>OCTOBER / ARRIVAL DELAY RATE</span>
                  </div>
                </div>
                <p>
                  Eligible completed arrivals · delayed ≥15 min. Full-year
                  cancellations: 1.54% of scheduled flights.
                </p>
                <Source />
              </div>
              <Code text={codes[1]} name="python-eda.py" />
            </div>
          </div>
          <div className="engineering-scene">
            <div className="engineering-heading reveal">
              <span className="mono orange">04 / SQL · METRIC CONSISTENCY</span>
              <h2>
                From clean records
                <br />
                <span>to consistent metrics.</span>
              </h2>
            </div>
            <div className="engineering-split">
              <Code text={codes[2]} name="sql-kpi.sql" />
              <div className="sql-results reveal">
                {[
                  ["81.39%", "ON-TIME ARRIVALS"],
                  ["18.61%", "ARRIVAL DELAY RATE"],
                  ["1.54%", "CANCELLATION RATE"],
                  ["4.41 min", "SIGNED AVG. ARRIVAL"],
                  ["9.29 min", "SIGNED AVG. DEPARTURE"],
                ].map(([v, l]) => (
                  <div key={l}>
                    <span>{l}</span>
                    <strong>{v}</strong>
                  </div>
                ))}
                <p>
                  Eligibility → threshold ≥15 → denominator.
                  <br />A consistent definition at every step.
                </p>
              </div>
            </div>
            <div className="pipeline reveal">
              Python <span>→</span> Analysis-ready CSV <span>→</span> SQL Server{" "}
              <span>→</span> Power BI
            </div>
            <p className="small-note">
              Authentic source excerpts, displayed without execution. SQL is an
              analysis layer, not a standalone database installer.
            </p>
          </div>
        </section>
        <section id="dashboard" tabIndex={-1} className="chapter dashboard">
          <Eyebrow n="05">THE INTELLIGENCE</Eyebrow>
          <div className="section-intro reveal">
            <h2>
              From analysis
              <br />
              <span>to intelligence.</span>
            </h2>
            <p>
              AeroScope | Flight Performance
              <br />
              2015 domestic flights · Full-year snapshot
            </p>
          </div>
          <Dashboard />
        </section>
        <section id="answers" tabIndex={-1} className="chapter answers light">
          <Eyebrow n="06">THE CLARITY</Eyebrow>
          <div className="section-intro reveal">
            <h2>
              Eight questions.
              <br />
              <span>Evidence in sight.</span>
            </h2>
            <p>
              The findings.
              <br />
              Historical observations. Clear limits.
            </p>
          </div>
          {questions.map((q, i) => (
            <article className="answer reveal" key={q.id}>
              <div className="answer-question">
                <span className="mono">
                  {q.id} /{" "}
                  <b>
                    {q.status === "supported"
                      ? "SUPPORTED"
                      : "PARTIAL COVERAGE"}
                  </b>
                </span>
                <h3>{q.question}</h3>
              </div>
              <div className="answer-evidence">
                <p className="answer-headline">{q.reference_answer}</p>
                {i === 0 && (
                  <Bars
                    title="Signed average arrival delay · minutes"
                    rows={d.airlines.slice(0, 2).map((a) => ({
                      label: a.code,
                      value: a.avg_arrival_delay_min,
                    }))}
                    unit=" min"
                  />
                )}
                {i === 1 && (
                  <Bars
                    title="Busiest origins · cleaned EDA, excludes provisional rows"
                    rows={d.cleaned_eda.busiest_origin_airports_excluding_provisional.map(
                      (a) => ({ label: a.code, value: a.flights }),
                    )}
                    unit=""
                  />
                )}
                {i === 2 && <MonthlyChart volume={false} />}
                {i === 4 && (
                  <div className="answer-stat">
                    4,698 <span>DIRECTIONAL ROUTES</span>
                  </div>
                )}
                {i === 5 && (
                  <div className="answer-stat">
                    1.54% <span>OF ALL SCHEDULED FLIGHTS</span>
                  </div>
                )}
                {i === 6 && (
                  <Bars
                    title="Cancellation reasons · share of cancelled flights"
                    rows={d.cancellation_reasons.map((a) => ({
                      label: a.reason,
                      value: a.share_pct,
                    }))}
                  />
                )}
                {i === 7 && (
                  <Bars
                    title="Reported delay minutes · non-exclusive causes"
                    rows={d.delay_causes.map((a) => ({
                      label: a.reason,
                      value: a.reported_minutes,
                    }))}
                    unit=""
                  />
                )}
                {q.missing && (
                  <p className="missing">
                    <b>Coverage note</b> {q.missing}
                  </p>
                )}
                <p className="recommendation">
                  <span>PROPOSED ACTION ↗</span>
                  {q.recommendation}
                </p>
                <Source>
                  {i === 1
                    ? "Cleaned EDA · source project"
                    : "Reference evidence · source project"}
                </Source>
              </div>
            </article>
          ))}
          <div className="clarity-end reveal">
            From complexity
            <br />
            <em>to clarity.</em>
          </div>
        </section>
        <section id="team" tabIndex={-1} className="chapter team">
          <Eyebrow n="07">THE PEOPLE</Eyebrow>
          <div className="section-intro reveal">
            <h2>
              The people
              <br />
              behind AeroScope.
            </h2>
            <p>
              Built through collaboration.
              <br />
              DEPI · Data Analysis Track · Round 5
            </p>
          </div>
          {team.scenes.map((scene, i) => (
            <div className="team-scene" id={`team-${scene.id}`} key={scene.id}>
              <div className="team-scene-title">
                <span className="mono">CREW / 0{i + 1}</span>
                <h3>{scene.label}</h3>
              </div>
              <div
                className={`crew ${scene.contributors.length ? "" : "solo"}`}
              >
                {[scene.leader, ...scene.contributors].map((member, j) => {
                  const person = team.people.find(
                    (p) => p.id === member.person,
                  )!;
                  return (
                    <article
                      className={`person ${j === 0 ? "leader" : "contributor"}`}
                      key={member.person}
                    >
                      <div className="portrait">
                        <img
                          src={portraits[person.id]}
                          alt={`Portrait placeholder for ${person.display_name}`}
                          loading="lazy"
                          width="900"
                          height="1200"
                          onError={(e) => {
                            if (!e.currentTarget.src.endsWith(team.placeholder))
                              e.currentTarget.src = team.placeholder;
                          }}
                        />
                        <span className="portrait-caption">
                          {person.display_name
                            .split(" ")
                            .map((n) => n[0])
                            .join("")}{" "}
                          / PORTRAIT FORTHCOMING
                        </span>
                      </div>
                      <span className="person-role">{member.role}</span>
                      <h4>{person.display_name}</h4>
                      <p>{member.description}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          ))}
          <div className="credits">
            <span className="mono orange">
              FINAL APPROACH / PROJECT DELIVERY
            </span>
            <div className="delivery-files" aria-hidden="true">
              <span>PYTHON</span>
              <span>SQL</span>
              <span>POWER BI</span>
              <span>DOCUMENTATION</span>
            </div>
            <h2>
              AEROSCOPE<span>.</span>
            </h2>
            <p className="credits-tagline">Beyond the Delay</p>
            <p>DEPI · Data Analysis Track · Round 5</p>
            <div className="qr-block">
              <a
                href={source}
                aria-label="Explore the full AeroScope project on GitHub"
              >
                <img
                  src="/assets/AeroScope_GitHub_QR.svg"
                  alt="QR code linking to the original AeroScope GitHub project"
                  width="190"
                  height="190"
                />
              </a>
              <div>
                <h3>Explore the full project ↗</h3>
                <p>Source code · Documentation · Analytics report</p>
                <a href={source}>github.com/jo-dawoud/Depi_Final_Project</a>
              </div>
            </div>
            <div className="footer-links">
              <a href={`${source}/blob/main/SQL/KPI_Definitions.md`}>
                KPI definitions ↗
              </a>
              <a href={`${source}/tree/main/Python/Reports`}>
                Python evidence ↗
              </a>
              <a
                href={`${source}/blob/main/Documentation/Project_Documentation.pdf`}
              >
                Documentation ↗
              </a>
              <a href={`${source}/tree/main/Power_BI`}>Original report ↗</a>
              <a href="#intro">Back to top ↑</a>
            </div>
            <p className="footer-note">
              Historical 2015 results · Presentation-first showcase · Portraits
              intentionally use equal-size placeholders.
              <br />
              Primary assignments shown; collaboration extends beyond these
              roles.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
