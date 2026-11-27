"use client";
import { useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import d from "@/data/reference-results.json";
import { Bars, Donut, MonthlyChart, Scatter, Metrics, fmt } from "./Charts";
const pages = [
  "Executive Overview",
  "Airline Performance",
  "Time Trends",
  "Airports & Geography",
  "Routes & Network",
  "Delay & Cancellation Reasons",
  "Insights & Methodology",
];
const source = "https://github.com/jo-dawoud/Depi_Final_Project";
export function Definitions() {
  return (
    <div className="definitions">
      <p>
        <b>On time:</b> eligible arrival delay &lt;15 min. <b>Delayed:</b> ≥15
        min. Arrival and departure eligibility are separate; each totals
        5,714,008.
      </p>
      <p>
        <b>Signed averages</b> retain early arrivals. Late-arrival mean includes
        eligible arrivals delayed ≥15 min only. Cancellation rate uses all
        5,819,079 scheduled flights; diversions are separate.
      </p>
      <p>
        <b>Reported causes:</b> positive reported minutes among eligible delayed
        arrivals. Multiple causes can occur per flight; reason counts are not
        mutually exclusive. 120+ min delays are a subset of 60+ min delays.
      </p>
      <p>
        Historical descriptive findings, not causal or predictive conclusions.
        Final baseline retains 28 provisional mapping rows; historical mapping
        is not fully verified.
      </p>
    </div>
  );
}
export default function Dashboard() {
  const [tab, setTab] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const c = gsap.context(() => {
        gsap.fromTo(
          ".horizontal-bar",
          { scaleX: 0 },
          {
            scaleX: 1,
            transformOrigin: "left",
            ease: "none",
            scrollTrigger: {
              trigger: root.current,
              start: "top 85%",
              end: "top 15%",
              scrub: true,
            },
          },
        );
        gsap.utils.toArray<SVGRectElement>(".chart-bar").forEach((el) => {
          const y = el.getAttribute("y")!,
            height = el.getAttribute("height")!;
          gsap.fromTo(
            el,
            { attr: { y: 225, height: 0 } },
            {
              attr: { y, height },
              ease: "none",
              scrollTrigger: {
                trigger: root.current,
                start: "top 85%",
                end: "top 15%",
                scrub: true,
              },
            },
          );
        });
        gsap.utils.toArray<SVGPolylineElement>(".chart-line").forEach((el) => {
          const length = el.getTotalLength();
          gsap.fromTo(
            el,
            { strokeDasharray: length, strokeDashoffset: length },
            {
              strokeDashoffset: 0,
              ease: "none",
              scrollTrigger: {
                trigger: root.current,
                start: "top 85%",
                end: "top 15%",
                scrub: true,
              },
            },
          );
        });
        gsap.utils.toArray<SVGCircleElement>(".donut-arc").forEach((el) => {
          const arc = el.getAttribute("stroke-dasharray")!;
          gsap.fromTo(
            el,
            { attr: { "stroke-dasharray": "0 351.86" } },
            {
              attr: { "stroke-dasharray": arc },
              ease: "none",
              scrollTrigger: {
                trigger: root.current,
                start: "top 85%",
                end: "top 15%",
                scrub: true,
              },
            },
          );
        });
      }, root);
      return () => c.revert();
    });
    ScrollTrigger.refresh();
    return () => mm.revert();
  }, [tab]);
  const arrival = d.airlines.map((a) => ({
    label: a.code,
    value: a.arrival_delay_rate_pct,
  }));
  return (
    <div className="report" ref={root}>
      <aside>
        <div className="report-logo">
          AeroScope<span>FLIGHT PERFORMANCE</span>
        </div>
        <div
          role="tablist"
          aria-label="Report pages"
          aria-orientation="vertical"
        >
          {pages.map((p, i) => (
            <button
              key={p}
              id={`tab-${i}`}
              role="tab"
              aria-selected={tab === i}
              aria-controls="report-panel"
              tabIndex={tab === i ? 0 : -1}
              onClick={() => setTab(i)}
              onKeyDown={(e) => {
                let n = i;
                if (e.key === "ArrowDown" || e.key === "ArrowRight")
                  n = (i + 1) % 7;
                else if (e.key === "ArrowUp" || e.key === "ArrowLeft")
                  n = (i + 6) % 7;
                else if (e.key === "Home") n = 0;
                else if (e.key === "End") n = 6;
                else return;
                e.preventDefault();
                setTab(n);
                document.getElementById(`tab-${n}`)?.focus();
              }}
            >
              <span>0{i + 1}</span>
              {p}
            </button>
          ))}
        </div>
        <span className="report-year">
          2015 / FULL YEAR
          <br />
          HISTORICAL SNAPSHOT
        </span>
      </aside>
      <div className="report-main">
        <div className="report-heading">
          <div>
            <h3>{pages[tab]}</h3>
            <p>US domestic flights · 2015 historical dataset</p>
          </div>
          <span className="snapshot">FULL YEAR ↗</span>
        </div>
        <div
          id="report-panel"
          role="tabpanel"
          aria-labelledby={`tab-${tab}`}
          tabIndex={0}
        >
          {tab === 0 && (
            <>
              <Metrics
                items={[
                  ["Total flights", fmt(d.overall.total_flights)],
                  ["On-time arrival", "81.39%"],
                  ["Arrival delay rate", "18.61%"],
                  ["Cancellation rate", "1.54%"],
                  ["Avg. arrival delay", "4.41 min"],
                  ["Avg. departure delay", "9.29 min"],
                ]}
              />
              <div className="report-grid">
                <MonthlyChart />
                <Donut />
                <Bars
                  title="Airline arrival delay ranking · eligible ≥100"
                  rows={arrival}
                />
                <div className="report-insight">
                  <span>KEY INSIGHTS / FULL YEAR</span>
                  <h4>
                    Disruption has
                    <br />a pattern.
                  </h4>
                  <p>
                    Weather led reported cancellations: <b>54.35%</b>.
                  </p>
                  <p>
                    Late aircraft led reported delay minutes: <b>24,961,931</b>.
                  </p>
                  <a href={`${source}/tree/main/SQL/Results`}>
                    Explore source results ↗
                  </a>
                </div>
              </div>
            </>
          )}
          {tab === 1 && (
            <>
              <Metrics
                items={[
                  ["On-time departure", "81.62%"],
                  ["Avg. late arrival", "58.91 min"],
                  ["Airlines", "14"],
                ]}
              />
              <div className="report-grid">
                <Bars
                  title="Average arrival delay · signed minutes"
                  rows={d.airlines.map((a) => ({
                    label: a.code,
                    value: a.avg_arrival_delay_min,
                  }))}
                  unit=" min"
                />
                <Scatter />
                <Bars
                  title="Airline cancellation rate · scheduled ≥100"
                  rows={[...d.airlines]
                    .sort(
                      (a, b) =>
                        b.cancellation_rate_pct - a.cancellation_rate_pct,
                    )
                    .map((a) => ({
                      label: a.code,
                      value: a.cancellation_rate_pct,
                    }))}
                />
                <p className="coverage">
                  Arrival signed averages are supplied. Per-airline departure
                  and late-departure averages are unavailable in this snapshot.
                </p>
              </div>
              <div className="table-scroll">
                <table>
                  <caption>Supported airline performance · full year</caption>
                  <thead>
                    <tr>
                      {[
                        "Airline",
                        "Flights",
                        "Eligible arrivals",
                        "Arrival delay %",
                        "Avg arrival min",
                        "Cancellation %",
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.airlines.map((a) => (
                      <tr key={a.code}>
                        <th>
                          {a.name} ({a.code})
                        </th>
                        <td>{fmt(a.total_flights)}</td>
                        <td>{fmt(a.arrival_eligible)}</td>
                        <td>{a.arrival_delay_rate_pct}</td>
                        <td>{a.avg_arrival_delay_min}</td>
                        <td>{a.cancellation_rate_pct}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {tab === 2 && (
            <>
              <MonthlyChart />
              <div className="table-scroll">
                <table>
                  <caption>
                    Monthly performance · final arrival eligibility
                  </caption>
                  <thead>
                    <tr>
                      {[
                        "Month",
                        "Flights",
                        "Eligible arrivals",
                        "Delayed arrivals",
                        "Delay %",
                        "Signed avg min",
                        "Cancelled",
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.months.map((m) => (
                      <tr key={m.month}>
                        <th>{m.month_name}</th>
                        <td>{fmt(m.total_flights)}</td>
                        <td>{fmt(m.arrival_eligible)}</td>
                        <td>{fmt(m.arrival_delayed)}</td>
                        <td>{m.arrival_delay_rate_pct}%</td>
                        <td>{m.avg_arrival_delay_min}</td>
                        <td>{fmt(m.cancelled_flights)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="coverage">
                Final departure monthly averages, hourly and weekday values are
                outside showcase scope. No heatmap is inferred.
              </p>
            </>
          )}
          {tab === 3 && (
            <>
              <Metrics
                items={[
                  ["Origin airports", "322"],
                  ["Destination airports", "322"],
                  ["Review-flagged rows", "28"],
                ]}
              />
              <Bars
                title="Busiest origins · cleaned EDA, excludes provisional rows"
                rows={d.cleaned_eda.busiest_origin_airports_excluding_provisional.map(
                  (a) => ({ label: a.code, value: a.flights }),
                )}
                unit=" flights"
              />
              <p className="coverage">
                Volume is not delay performance. Exact airport delay averages,
                cancellation rankings, state totals and geographic coordinates
                are unavailable here. Historical airport mappings retain a
                review flag.
              </p>
              <a href={`${source}/tree/main/Power_BI`}>
                View original Airports & Geography report ↗
              </a>
            </>
          )}
          {tab === 4 && (
            <>
              <Metrics
                items={[
                  ["Directional routes", "4,698"],
                  ["Origin airports", "322"],
                  ["Destination airports", "322"],
                ]}
              />
              <div className="network-visual" aria-hidden="true">
                <span>ORIGIN</span>
                <i />
                <b>→</b>
                <i />
                <span>DESTINATION</span>
              </div>
              <p className="coverage">
                A route is directional: origin → destination. Exact route
                volumes, average delays, distances and delay-rate rankings are
                not supplied. The diagram illustrates the relationship, not real
                geographic routes.
              </p>
              <a href={`${source}/tree/main/Power_BI`}>
                Explore original Routes & Network report ↗
              </a>
            </>
          )}
          {tab === 5 && (
            <>
              <Metrics
                items={[
                  ["Cancelled", fmt(d.overall.cancelled_flights)],
                  ["Cancellation rate", "1.54%"],
                  ["Arrival 60+ min", "325,591"],
                  ["Arrival 120+ min", "116,256"],
                ]}
              />
              <p>
                60+ delays:{" "}
                {(
                  (d.overall.arrival_delays_60plus /
                    d.overall.arrival_eligible) *
                  100
                ).toFixed(2)}
                % of eligible arrivals. 120+:{" "}
                {(
                  (d.overall.arrival_delays_120plus /
                    d.overall.arrival_eligible) *
                  100
                ).toFixed(2)}
                %; subset of 60+, not additive.
              </p>
              <div className="report-grid">
                <Bars
                  title="Reported delay minutes"
                  rows={d.delay_causes.map((a) => ({
                    label: a.reason,
                    value: a.reported_minutes,
                  }))}
                  unit=""
                />
                <Donut
                  value={54.35}
                  label="Weather · cancellation share"
                  remainder="Other reasons: 45.65%"
                />
                <Bars
                  title="Share of reported delay minutes"
                  rows={d.delay_causes.map((a) => ({
                    label: a.reason,
                    value: a.share_pct,
                  }))}
                />
                <Bars
                  title="Cancelled flights by reason"
                  rows={d.cancellation_reasons.map((a) => ({
                    label: a.reason,
                    value: a.flights,
                  }))}
                  unit=""
                />
                <Bars
                  title="Flights with a reported delay cause · non-exclusive"
                  rows={d.delay_causes.map((a) => ({
                    label: a.reason,
                    value: a.flights_with_reason,
                  }))}
                  unit=""
                />
              </div>
            </>
          )}
          {tab === 6 && (
            <>
              <Metrics
                items={[
                  ["On-time arrivals", "81.39%"],
                  ["Delayed arrivals", "18.61%"],
                  ["Cancellations", "1.54%"],
                ]}
              />
              <div className="report-grid">
                <div>
                  <h4>Read the signal.</h4>
                  <p>
                    Weather led cancellations. Late aircraft led reported delay
                    minutes. Arrival delay rate varied by month and airline.
                  </p>
                  <p>
                    Proposed action: review recovery procedures, turnaround
                    buffers and seasonal resources. These are investigation
                    priorities, not demonstrated causal effects.
                  </p>
                </div>
                <Definitions />
              </div>
              <a href={`${source}/blob/main/SQL/KPI_Definitions.md`}>
                Read official KPI definitions ↗
              </a>
            </>
          )}
        </div>
        <footer>
          Recreated web visualizations · original report available separately.{" "}
          <a href={`${source}/tree/main/Power_BI`}>Report gallery ↗</a>
          <br />
          Source: historical SQL results and cleaned EDA · No live connection or
          cross-filters.
        </footer>
      </div>
    </div>
  );
}
