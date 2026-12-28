import data from "@/data/reference-results.json";
import team from "@/data/team.json";
import { checkpoints as stops, crewPositions, readingMinimums } from "./journey";
import {
  pythonNormalize,
  pythonValidate,
  pythonEda,
  sqlCounts,
  sqlRate,
} from "./excerpts";

export const source = "https://github.com/jo-dawoud/Depi_Final_Project";
export const evidence = data.source_root;
const assignments = new Map<
  string,
  { role: string; stage: string; lead: boolean }[]
>();
for (const scene of team.scenes) {
  for (const member of [scene.leader, ...scene.contributors]) {
    const roles = assignments.get(member.person) ?? [];
    roles.push({
      role: member.role,
      stage: scene.label,
      lead: member === scene.leader,
    });
    assignments.set(member.person, roles);
  }
}
const crew = Array.from(assignments, ([id, roles]) => ({
  ...team.people.find((person) => person.id === id)!,
  roles,
}));
const crewDescriptions: Record<string, string> = {
  "youssef-abdelrahman":
    "Project coordination, SQL implementation support, documentation and final delivery.",
  "ahmed-farag": "Data preparation, cleaning and exploratory analysis.",
  "abdelaziz-keshk": "Database, analytical queries and KPI development.",
  "youssef-ghoniem": "Reporting and dashboard design.",
  "khaled-kenawy": "Dashboard and visualization development support.",
  "ahmed-hany": "Documentation and presentation support.",
};
const story = [
  ["departure", -1, 0, "Departure"],
  ["q-a", 1, 1, "Carriers & airports"],
  ["q-b", -1, 1, "Calendar & clock"],
  ["q-c", 1, 1, "Routes & cancellations"],
  ["q-d", -1, 1, "Reasons & minutes"],
  ["scale", 1, 2, "The dataset"],
  ["audit", -1, 3, "The data anomaly"],
  ["normalize", 1, 4, "Normalize airport IDs"],
  ["validate", -1, 4, "Validate records"],
  ["processed", 1, 5, "Processed data"],
  ["sql", -1, 6, "Eligible flights"],
  ["sql-rate", 1, 6, "Arrival delay rate"],
  ["punctuality", -1, 7, "Punctuality"],
  ["months", 1, 7, "Seasonality"],
  ["carriers", -1, 7, "Carrier differences"],
  ["cancellations", 1, 7, "Cancellation reasons"],
  ["disruptions", -1, 7, "Reported delay minutes"],
  ["clarity", 1, 8, "The findings"],
] as const;
export const landmarks = [
  ...story.map(([id, side, chapter, label]) => ({
    id,
    u: stops[id],
    side,
    chapter: chapter === 0 ? 0 : chapter + 1,
    label,
    minimum: readingMinimums[id],
  })),
  ...crew.map((person, index) => ({
    id: `crew-${index}`,
    u: crewPositions[index],
    side: index % 2 ? 1 : -1,
    chapter: 1,
    label: person.display_name,
    crew: true,
    minimum: person.roles.length > 1 ? 5 : person.roles[0].lead ? 4 : 3.5,
  })),
  {
    id: "landing",
    u: stops.landing,
    side: -1,
    chapter: 10,
    label: "Arrival",
    arrival: true,
    minimum: readingMinimums.landing,
  },
].map((stop) => ({ crew: false, arrival: false, ...stop })).sort((a,b)=>a.u-b.u);
export const chapters = [
  ["Departure", "departure"],
  ["The Project Crew", "crew-0"],
  ["Questions", "q-a"],
  ["The scale", "scale"],
  ["Raw data", "audit"],
  ["Python", "normalize"],
  ["Processed data", "processed"],
  ["SQL", "sql"],
  ["Visual analysis", "punctuality"],
  ["Key findings", "clarity"],
  ["Arrival", "landing"],
].map(([name, id]) => ({
  name,
  id,
  index: landmarks.findIndex((stop) => stop.id === id),
}));
const overall = data.overall;
const format = (n: number) => n.toLocaleString("en-US");
const months = data.months.map((m, i) => ({
  ...m,
  x: 42 + i * 35,
  y: 148 - (m.arrival_delay_rate_pct - 10) * 8,
}));
const topCarriers = data.airlines
  .slice()
  .sort((a, b) => b.avg_arrival_delay_min - a.avg_arrival_delay_min)
  .slice(0, 3);
const carrierNames: Record<string, string> = {
  NK: "Spirit",
  F9: "Frontier",
  B6: "JetBlue",
};
const number = (value: number, decimal = 0) => (
  <span data-number={value} data-decimal={decimal}>
    {decimal ? value.toFixed(decimal) : format(value)}
  </span>
);
const title = (first: string, last?: string) => (
  <h2 data-word>
    <span>{first}</span>
    {last && <em>{last}</em>}
  </h2>
);

const reasonColors = ["#286589", "#568fb0", "#80adbf", "#aecbd6"];
function CodeMoment({
  language,
  lines,
}: {
  language: string;
  lines: string[];
}) {
  const tokens =
    /(\b(?:assert|CASE|WHEN|THEN|END|AS|AND|COUNT_BIG|NULLIF|CAST|decimal|len)\b|\[[^\]]+\]|r?'[^']*'|\b\d+(?:\.\d+)?\b)/g;
  return (
    <figure className="code-moment" data-detail>
      <figcaption>
        <span className="signal" />
        {language} · Source {language === "Python" ? "excerpts" : "excerpt"}
      </figcaption>
      <code>
        {lines.map((line) => (
          <span
            className={`code-row ${language === "Python" && line.startsWith("assert len") ? "code-break" : ""}`}
            data-code-line
            key={line}
          >
            {line
              .split(tokens)
              .map((token, index) =>
                index % 2 ? <b key={index}>{token}</b> : token,
              )}
          </span>
        ))}
      </code>
    </figure>
  );
}

export function LandmarkContent({
  id,
  portraits,
}: {
  id: string;
  portraits: Record<string, string>;
}) {
  if (id === "departure")
    return (
      <>
        {title("Beyond", "the Delay.")}
        <p data-detail>2015 U.S. domestic flights</p>
      </>
    );
  if (id === "q-a") return title("Which airlines?", "Which airports?");
  if (id === "q-b") return title("When do delays peak?", "Which hours?");
  if (id === "q-c")
    return title("Which routes struggle?", "How often cancelled?");
  if (id === "q-d")
    return title("Why cancellations?", "What drives delay minutes?");
  if (id === "scale")
    return (
      <>
        <h2
          className="large-count"
          data-word
          aria-label={format(overall.total_flights)}
        >
          {number(overall.total_flights)}
        </h2>
        <p data-detail>Scheduled flights</p>
        <div className="data-split" data-detail>
          <span>
            <b>{overall.airline_count}</b> airlines
          </span>
          <span>
            <b>{overall.origin_airport_count}</b> airports
          </span>
          <span>
            <b>{format(overall.route_count)}</b> directional routes
          </span>
        </div>
      </>
    );
  if (id === "audit")
    return (
      <>
        {title("October changed", "the codes.")}
        <p data-detail>
          <b>486,165</b> records affected by an identifier format switch
        </p>
        <div className="field-drift" data-detail aria-hidden="true">
          {["AIRLINE", "ORIGIN_AIRPORT", "DESTINATION_AIRPORT"].map(
            (field, i) => (
              <span data-token={i} key={field}>
                {field}
              </span>
            ),
          )}
        </div>
      </>
    );
  if (id === "normalize")
    return (
      <>
        {title("Normalize", "airport IDs.")}
        <CodeMoment
          language="Python"
          lines={[...pythonNormalize, ...pythonValidate]}
        />
        <div className="data-flow" data-detail>
          Raw identifiers <i /> Airport codes
        </div>
      </>
    );
  if (id === "validate")
    return (
      <>
        {title("Check every", "record.")}
        <div
          className="validation-checks"
          data-detail
          aria-label="Validation checks"
        >
          <span data-chart-label>✓ Row count</span>
          <span data-chart-label>✓ Flight dates</span>
        </div>
        <p data-detail>28 provisional matches remain flagged for review.</p>
      </>
    );
  if (id === "processed")
    return (
      <>
        <h2
          className="large-count"
          data-word
          aria-label={format(overall.total_flights)}
        >
          {number(overall.total_flights)}
        </h2>
        <p data-detail>Rows retained after cleaning</p>
        <CodeMoment language="Python · EDA" lines={pythonEda} />
        <div className="data-flow" data-detail>
          Python <i /> SQL <i /> Power BI
        </div>
      </>
    );
  if (id === "sql")
    return (
      <>
        {title("Count eligible", "arrivals.")}
        <CodeMoment language="SQL" lines={sqlCounts} />
        <div className="data-flow" data-detail>
          Eligible flights <i /> Delays of 15+ minutes
        </div>
      </>
    );
  if (id === "sql-rate")
    return (
      <>
        {title("One consistent", "delay rate.")}
        <CodeMoment language="SQL" lines={sqlRate} />
        <div className="kpi-excerpt" data-detail>
          <b>{number(overall.arrival_delay_rate_pct, 2)}%</b>{" "}
          <span>of eligible completed arrivals delayed 15+ min</span>
        </div>
      </>
    );
  if (id === "punctuality")
    return (
      <div className="punctuality-v3" data-detail>
        <div className="ring-v3">
          <svg
            viewBox="0 0 160 160"
            role="img"
            aria-label="81.39% on time among eligible arrivals"
          >
            <circle
              cx="80"
              cy="80"
              r="72"
              fill="none"
              stroke="#84acc858"
              strokeWidth="5"
            />
            <circle
              data-arc
              cx="80"
              cy="80"
              r="72"
              pathLength="100"
              strokeDasharray={overall.on_time_arrival_rate_pct + " 100"}
              fill="none"
              stroke="currentColor"
              strokeWidth="7"
              transform="rotate(-90 80 80)"
            />
          </svg>
          <div>
            <strong>{number(overall.on_time_arrival_rate_pct, 2)}%</strong>
            <small>ON TIME</small>
          </div>
        </div>
        <div className="ring-notes">
          <b>{overall.arrival_delay_rate_pct.toFixed(2)}%</b>
          <p>Arrival delay ≥15 min</p>
          <small>Eligible completed flights</small>
          <hr />
          <b>{overall.cancellation_rate_pct.toFixed(2)}%</b>
          <p>Cancelled</p>
          <small>All scheduled flights</small>
        </div>
      </div>
    );
  if (id === "months")
    return (
      <>
        {title("June peaks.")}
        <figure className="trend-v3" data-detail>
          <figcaption>Monthly arrival delay rate</figcaption>
          <svg
            viewBox="0 0 448 185"
            role="img"
            aria-label="June arrival delay rate 23.48%. October 12.44%."
          >
            {[10, 15, 20, 25].map((y) => (
              <g key={y}>
                <line
                  x1="40"
                  x2="431"
                  y1={148 - (y - 10) * 8}
                  y2={148 - (y - 10) * 8}
                />
                <text x="0" y={152 - (y - 10) * 8}>
                  {y}%
                </text>
              </g>
            ))}
            {months.map((m) => (
              <text key={m.month} x={m.x} y="175" textAnchor="middle">
                {m.month_name}
              </text>
            ))}
            <path
              data-trend
              pathLength="1"
              d={months
                .map((m, i) => (i ? "L" : "M") + m.x + " " + m.y)
                .join(" ")}
            />
            <circle data-dot r="4" cx={months[0].x} cy={months[0].y} />
            {[months[5], months[9]].map((m, i) => (
              <g data-pin={i} key={m.month}>
                <circle cx={m.x} cy={m.y} r="4" />
                <text
                  className="callout"
                  x={m.x}
                  y={m.y + (i ? 18 : -10)}
                  textAnchor="middle"
                >
                  {m.arrival_delay_rate_pct.toFixed(2)}%
                </text>
              </g>
            ))}
          </svg>
        </figure>
      </>
    );
  if (id === "carriers")
    return (
      <>
        {title("A different", "arrival.")}
        <figure className="bar-chart-v3" data-detail>
          <figcaption>Highest signed average arrival delays</figcaption>
          {topCarriers.map((a, i) => (
            <div className="bar-v3" key={a.code}>
              <span>{carrierNames[a.code] ?? a.name}</span>
              <b>{a.avg_arrival_delay_min.toFixed(2)} min</b>
              <span className="bar-track-v3">
                <i
                  data-bar={i}
                  style={{
                    width:
                      (a.avg_arrival_delay_min /
                        topCarriers[0].avg_arrival_delay_min) *
                        100 +
                      "%",
                  }}
                />
              </span>
            </div>
          ))}
        </figure>
      </>
    );
  if (id === "cancellations")
    return (
      <>
        {title("Why flights", "were cancelled.")}
        <figure className="reason-chart" data-detail>
          <figcaption>
            {format(overall.cancelled_flights)} cancelled flights
          </figcaption>
          <div className="reason-strip" aria-hidden="true">
            {data.cancellation_reasons.map((reason, index) => (
              <span
                key={reason.code}
                style={{
                  width: `${(reason.flights / overall.cancelled_flights) * 100}%`,
                  color: reasonColors[index],
                }}
              >
                <i data-bar={index} />
              </span>
            ))}
          </div>
          <dl>
            {data.cancellation_reasons.map((reason, index) => (
              <div key={reason.code} data-chart-label>
                <dt>
                  <i style={{ background: reasonColors[index] }} />
                  {reason.reason}
                </dt>
                <dd>
                  {format(reason.flights)} <b>{reason.share_pct.toFixed(2)}%</b>
                </dd>
              </div>
            ))}
          </dl>
        </figure>
      </>
    );
  if (id === "disruptions")
    return (
      <>
        {title("Where delay", "minutes add up.")}
        <figure className="bar-chart-v3" data-detail>
          <figcaption>Reported delay minutes · top 3 causes</figcaption>
          {data.delay_causes.slice(0, 3).map((cause, index) => (
            <div className="bar-v3" key={cause.reason}>
              <span>{cause.reason}</span>
              <b title={format(cause.reported_minutes) + " minutes"}>
                {number(cause.reported_minutes / 1e6, 2)}M
              </b>
              <span className="bar-track-v3">
                <i
                  data-bar={index}
                  style={{
                    width: `${(cause.reported_minutes / data.delay_causes[0].reported_minutes) * 100}%`,
                  }}
                />
              </span>
            </div>
          ))}
        </figure>
      </>
    );
  if (id === "clarity")
    return (
      <>
        {title("From complexity", "to clarity.")}
        <p data-detail>
          June peaks. Weather leads cancellations. Late aircraft leads reported
          delay minutes.
        </p>
      </>
    );
  if (id === "landing")
    return (
      <>
        {title("AeroScope", "Beyond the Delay.")}
        <p data-detail>DEPI · Data Analysis Track · Round 5</p>
        <a href={source} className="arrival-qr" data-detail>
          <img
            src="/assets/AeroScope_GitHub_QR.svg"
            width="180"
            height="180"
            alt="QR code for the original AeroScope project"
          />
          <span>
            Explore the original project <b>↗</b>
          </span>
        </a>
      </>
    );
  const crewIndex = Number(id.slice("crew-".length));
  const member = crew[crewIndex];
  const url = portraits[member.id] ?? team.placeholder;
  return (
    <div className={`portrait-stage ${member.roles[0].lead ? "is-lead" : ""}`}>
      <div className="portrait-frame" data-portrait data-compose="portrait">
        <img
          src={url}
          width={900}
          height={1200}
          decoding="async"
          loading="eager"
          alt={
            url === team.placeholder
              ? "Portrait unavailable"
              : member.display_name
          }
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(team.placeholder))
              e.currentTarget.src = team.placeholder;
          }}
        />
        <span className="micro">
          {member.display_name
            .split(" ")
            .map((s) => s[0])
            .join("")}
        </span>
      </div>
      <div className="portrait-type" data-person={member.id} data-compose="crew text">
        <p className="micro" data-detail>
          {member.roles[0].stage}
        </p>
        <h2 data-word>
          {member.display_name.split(" ").map((s, i) => (
            <span key={s} className={i === 1 ? "family" : ""}>
              {s}
            </span>
          ))}
        </h2>
        <ul className="crew-roles">
          {member.roles.map(({ role }) => (
            <li key={role} className="crew-role" data-role>
              {role}
            </li>
          ))}
        </ul>
        <p className="crew-detail" data-detail>
          {crewDescriptions[member.id]}
        </p>
      </div>
    </div>
  );
}
