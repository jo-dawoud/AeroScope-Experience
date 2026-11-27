import data from "@/data/reference-results.json";
import team from "@/data/team.json";

export const source = "https://github.com/jo-dawoud/Depi_Final_Project";
export const evidence = data.source_root;
const phases = team.scenes.flatMap((scene) =>
  [scene.leader, ...scene.contributors].map((member, i) => ({
    ...member,
    ...team.people.find((person) => person.id === member.person)!,
    stage: scene.label,
    lead: i === 0,
  })),
);
const crewDescriptions = [
  "Coordinated the project from requirements to delivery.",
  "Prepared the data and led exploratory analysis.",
  "Built the database, queries and KPI definitions.",
  "Supported SQL implementation.",
  "Led reporting and dashboard design.",
  "Developed dashboard visuals.",
  "Led documentation and the final presentation.",
  "Supported documentation and presentation.",
];
const crewPositions = [0.742, 0.774, 0.806, 0.831, 0.858, 0.884, 0.911, 0.938];

export const landmarks = [
  { id: "departure", u: 0.015, side: -1, chapter: 0, label: "Departure" },
  { id: "q-a", u: 0.065, side: 1, chapter: 1, label: "Carriers & airports" },
  { id: "q-b", u: 0.114, side: -1, chapter: 1, label: "Calendar & clock" },
  { id: "q-c", u: 0.164, side: 1, chapter: 1, label: "Routes & cancellations" },
  { id: "q-d", u: 0.217, side: -1, chapter: 1, label: "Reasons & minutes" },
  { id: "scale", u: 0.271, side: 1, chapter: 2, label: "The dataset" },
  { id: "audit", u: 0.346, side: -1, chapter: 3, label: "The data anomaly" },
  { id: "pipeline", u: 0.408, side: 1, chapter: 3, label: "The pipeline" },
  { id: "punctuality", u: 0.475, side: -1, chapter: 4, label: "Punctuality" },
  { id: "months", u: 0.527, side: 1, chapter: 4, label: "Seasonality" },
  {
    id: "carriers",
    u: 0.582,
    side: -1,
    chapter: 4,
    label: "Carrier differences",
  },
  { id: "disruptions", u: 0.635, side: 1, chapter: 4, label: "Disruptions" },
  { id: "clarity", u: 0.69, side: -1, chapter: 5, label: "The findings" },
  ...phases.map((p, i) => ({
    id: `crew-${i}`,
    u: crewPositions[i],
    side: i % 2 ? 1 : -1,
    chapter: 6,
    label: p.display_name,
  })),
  { id: "landing", u: 1, side: -1, chapter: 7, label: "Arrival" },
];
export const chapters = [
  { name: "Departure", index: 0 },
  { name: "Questions", index: 1 },
  { name: "The scale", index: 5 },
  { name: "Turbulence", index: 6 },
  { name: "Intelligence", index: 8 },
  { name: "Clarity", index: 12 },
  { name: "Flight crew", index: 13 },
  { name: "Arrival", index: landmarks.length - 1 },
];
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

export function LandmarkContent({
  index,
  portraits,
}: {
  index: number;
  portraits: Record<string, string>;
}) {
  if (index === 0)
    return (
      <>
        {title("Beyond", "the Delay.")}
        <p data-detail>2015 U.S. domestic flights</p>
      </>
    );
  if (index === 1) return title("Which airlines?", "Which airports?");
  if (index === 2) return title("When do delays peak?", "Which hours?");
  if (index === 3)
    return title("Which routes struggle?", "How often cancelled?");
  if (index === 4)
    return title("Why cancellations?", "What drives delay minutes?");
  if (index === 5)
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
  if (index === 6)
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
  if (index === 7)
    return (
      <>
        {title("Clean data.", "Consistent metrics.")}
        <code className="source-line" data-detail>
          flights[col] = original.where(~numeric, mapped)
        </code>
        <p data-detail>
          <b>{format(overall.total_flights)}</b> rows retained
        </p>
        <div className="data-flow" data-detail>
          <span>Python</span>
          <i />
          <span>SQL</span>
          <i />
          <span>Power BI</span>
        </div>
      </>
    );
  if (index === 8)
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
  if (index === 9)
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
  if (index === 10)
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
  if (index === 11)
    return (
      <>
        {title("The disruption", "behind the delay.")}
        <div className="data-split disruptions-v3" data-detail>
          <span>
            <b>{number(data.cancellation_reasons[0].share_pct, 2)}%</b> of
            cancellations: weather
          </span>
          <span>
            <b>{number(data.delay_causes[0].reported_minutes / 1e6, 2)}M</b>{" "}
            minutes: late aircraft
          </span>
        </div>
      </>
    );
  if (index === 12)
    return (
      <>
        {title("From complexity", "to clarity.")}
        <p data-detail>
          June peaks. Weather leads cancellations. Late aircraft leads reported
          delay minutes.
        </p>
      </>
    );
  if (index === landmarks.length - 1)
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
  const crew = phases[index - 13];
  const url = portraits[crew.person] ?? team.placeholder;
  return (
    <div className={`portrait-stage ${crew.lead ? "is-lead" : ""}`}>
      <div className="portrait-frame" data-portrait>
        <img
          src={url}
          alt={
            url === team.placeholder
              ? "Portrait unavailable"
              : crew.display_name
          }
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(team.placeholder))
              e.currentTarget.src = team.placeholder;
          }}
        />
        <span className="micro">
          {crew.display_name
            .split(" ")
            .map((s) => s[0])
            .join("")}
        </span>
      </div>
      <div className="portrait-type">
        <p className="micro" data-role>
          {crew.stage}
        </p>
        <h2 data-word>
          {crew.display_name.split(" ").map((s, i) => (
            <span key={s} className={i === 1 ? "family" : ""}>
              {s}
            </span>
          ))}
        </h2>
        <p className="crew-role" data-role>
          {crew.role}
        </p>
        <p className="crew-detail" data-detail>
          {crewDescriptions[index - 13]}
        </p>
      </div>
    </div>
  );
}
