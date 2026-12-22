import { useId, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  ArrowUpRight as Arrow,
  MousePointerClick,
  Eye,
  Percent,
  ChartNoAxesColumn,
  ChevronDown,
  UsersRound,
  Goal,
  Check,
  ChartColumnIncreasing,
  Search,
} from "lucide-react";
import {
  type Report,
  type Stat,
  type T,
  type Lang,
  type Task,
  colors,
  dayLabel,
  fmt,
  shift,
  statusLabels,
  taskOrder,
} from "./model";

const sum = (data: Stat[]) =>
  data.reduce(
    (a, b) => ({
      clicks: a.clicks + b.clicks,
      impressions: a.impressions + b.impressions,
      weighted: a.weighted + b.weighted,
      sessions: a.sessions + b.sessions,
      events: a.events + b.events,
    }),
    { clicks: 0, impressions: 0, weighted: 0, sessions: 0, events: 0 },
  );
const values = (s: Stat) => [
  s.clicks,
  s.impressions,
  s.impressions ? (100 * s.clicks) / s.impressions : 0,
  s.impressions ? s.weighted / s.impressions : 0,
  s.sessions,
  s.events,
];
const palette = [
  "#3848ed",
  "#9252ed",
  "#0bb294",
  "#f79536",
  "#267cd8",
  "#e26591",
];
const icons = [
  MousePointerClick,
  Eye,
  Percent,
  ChartNoAxesColumn,
  UsersRound,
  Goal,
];
function metrics(t: T) {
  return [
    t("Kliknięcia", "Clicks", "Clics", "Klicks", "Clicuri"),
    t("Wyświetlenia", "Impressions", "Impresiones", "Impressionen", "Afișări"),
    t("Średni CTR", "Average CTR", "CTR medio", "Ø CTR", "CTR mediu"),
    t(
      "Średnia pozycja",
      "Avg. position",
      "Posición media",
      "Ø Position",
      "Poziție medie",
    ),
    t(
      "Sesje GA4",
      "GA4 sessions",
      "Sesiones GA4",
      "GA4 Sitzungen",
      "Sesiuni GA4",
    ),
    t(
      "Kluczowe zdarzenia",
      "Key events",
      "Eventos clave",
      "Schlüsselereignisse",
      "Evenimente cheie",
    ),
  ];
}
function curve(points: number[], max: number, min = 0) {
  const y = (n: number) => 98 - (96 * (n - min)) / (max - min || 1);
  const dx = 100 / (points.length - 1);
  return points
    .map((n, i) =>
      i === 0
        ? "M0 " + y(n)
        : `C${(i - 0.56) * dx} ${y(points[i - 1])} ${(i - 0.44) * dx} ${y(n)} ${i * dx} ${y(n)}`,
    )
    .join(" ");
}
function Line({
  points,
  max,
  min = 0,
  color,
  compare,
}: {
  points: number[];
  max: number;
  min?: number;
  color: string;
  compare?: number[];
}) {
  const id = useId(),
    path = curve(points, max, min);
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="line"
      aria-hidden
    >
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop stopColor={color} stopOpacity={compare?.length ? 0.24 : 0.22} />
          <stop offset="1" stopColor={color} stopOpacity=".005" />
        </linearGradient>
      </defs>
      <path d={path + "L100 100H0Z"} fill={"url(#" + id + ")"} />
      {compare && (
        <path
          d={curve(compare, max, min)}
          vectorEffect="non-scaling-stroke"
          fill="none"
          stroke="#a9b0ee"
          strokeWidth="2"
          strokeDasharray="5 5"
          strokeLinecap="round"
        />
      )}
      <path
        d={path}
        vectorEffect="non-scaling-stroke"
        fill="none"
        stroke={color}
        strokeWidth={compare ? 2.8 : 2}
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Trend({
  report,
  days,
  t,
  lang,
}: {
  report: Report;
  days: number;
  t: T;
  lang: Lang;
}) {
  const [metric, set] = useState(0),
    [hover, point] = useState<number>();
  const labels = metrics(t),
    rows = new Map(report.series.map((r) => [r.day, r]));
  const dates = Array.from({ length: days * 2 }, (_, i) =>
    shift(report.start, i),
  );
  const data = dates.map((d) => rows.get(d) || sum([]));
  const curr = data.slice(days),
    prev = data.slice(0, days);
  const now = values(sum(curr)),
    before = values(sum(prev));
  const format = (n: number, i: number) =>
    fmt(n, lang, i === 2 ? 2 : i === 3 ? 1 : 0) + (i === 2 ? "%" : "");
  const actual = curr.map((r) => values(r)[metric]),
    prior = prev.map((r) => values(r)[metric]);
  const high = Math.max(...actual, ...prior, 1);
  const unit = 10 ** Math.floor(Math.log10(high / 4));
  const max = Math.ceil(high / 4 / unit) * unit * 4;
  const color = palette[metric];
  const tick = (n: number) =>
    n >= 1000
      ? Number((n / 1000).toFixed(1)).toLocaleString(lang) + "k"
      : Number(n.toFixed(2)).toLocaleString(lang) + (metric === 2 ? "%" : "");
  const current = t(
    "Bieżący okres",
    "Current period",
    "Período actual",
    "Aktueller Zeitraum",
    "Perioada curentă",
  );
  const previous = t(
    "Poprzedni okres",
    "Previous period",
    "Período anterior",
    "Vorperiode",
    "Perioada anterioară",
  );
  const count = 4;
  return (
    <>
      <div className="stats">
        {labels.slice(0, count).map((label, i) => {
          const Icon = icons[i],
            delta = before[i] ? (now[i] / before[i] - 1) * 100 : 0;
          const good = i === 3 ? delta <= 0 : delta >= 0,
            Direction = delta >= 0 ? ArrowUpRight : ArrowDownRight;
          const spark = curr.slice(-15).map((r) => values(r)[i]);
          return (
            <button
              key={i}
              className="card stat"
              onClick={() => set(i)}
              title={previous + " · " + format(before[i], i)}
            >
              <div className="row">
                <i style={{ color: palette[i], background: palette[i] + "16" }}>
                  <Icon size={18} />
                </i>
                {label}
              </div>
              <strong>{report.totals.length ? format(now[i], i) : "—"}</strong>
              <div className="change">
                {before[i] > 0 && (
                  <span className={good ? "positive" : "negative"}>
                    <Direction size={14} />
                    {fmt(Math.abs(delta), lang, 1)}%
                  </span>
                )}
              </div>
              {!!now[i] && (
                <div className="spark">
                  <Line
                    color={palette[i]}
                    points={spark}
                    max={Math.max(...spark)}
                    min={Math.min(...spark)}
                  />
                </div>
              )}
            </button>
          );
        })}
      </div>
      <section className="card graph">
        <div className="split">
          <h2>
            {metric < 4
              ? t(
                  "Ruch organiczny",
                  "Organic traffic",
                  "Tráfico orgánico",
                  "Organischer Traffic",
                  "Trafic organic",
                )
              : "Google Analytics"}
          </h2>
          <label className="select">
            {labels[metric]}
            <ChevronDown size={15} />
            <select
              aria-label="KPI"
              value={metric}
              onChange={(e) => set(+e.target.value)}
            >
              {labels.map((v, i) => (
                <option value={i} key={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="legend row">
          <b style={{ background: color }} />
          {current}
          <b />
          {previous}
        </div>
        {!report.series.length ? (
          <div className="empty">
            {t(
              "Brak danych w tym okresie",
              "No data for this period",
              "Sin datos para este período",
              "Keine Daten",
              "Nu există date",
            )}
          </div>
        ) : (
          <div
            className="plot"
            onPointerLeave={() => point(undefined)}
            onPointerMove={(e) => {
              const b = e.currentTarget.getBoundingClientRect();
              point(
                Math.max(
                  0,
                  Math.min(
                    days - 1,
                    Math.round(((e.clientX - b.left) / b.width) * (days - 1)),
                  ),
                ),
              );
            }}
          >
            {[0, 1, 2, 3, 4].map((v) => (
              <div
                key={v}
                className="gridline"
                style={{ top: v * 24 + 2 + "%" }}
              >
                <span>{tick((max * (4 - v)) / 4)}</span>
              </div>
            ))}
            <Line points={actual} max={max} color={color} compare={prior} />
            <div className="axis">
              {[0, 1, 2, 3, 4, 5, 6].map((v) => (
                <span key={v}>
                  {dayLabel(
                    dates[days + Math.round((v * (days - 1)) / 6)],
                    lang,
                  )}
                </span>
              ))}
            </div>
            {hover !== undefined && hover < days && (
              <div
                className="marker"
                style={{ left: (hover / (days - 1)) * 100 + "%" }}
              >
                <i
                  style={{
                    background: color,
                    top: 98 - (96 * actual[hover]) / max + "%",
                  }}
                />
                <div className={"tip " + (hover > days / 2 ? "flip" : "")}>
                  {dayLabel(dates[days + hover], lang)}
                  <strong>{format(actual[hover], metric)}</strong>
                  {previous} · {format(prior[hover], metric)}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

type ChartProps = {
  report: Report;
  days: number;
  lang: Lang;
  t: T;
  source: "ga" | "gsc";
  active: number[];
  setActive: (ids: number[]) => void;
};

export function SourceChart({
  report,
  days,
  lang,
  t,
  source,
  active,
  setActive,
}: ChartProps) {
  const ga = source === "ga";
  const options = ga ? [4, 5] : [0, 1, 2, 3];

  const [hover, point] = useState<number>();
  const labels = metrics(t);
  const title = ga ? "Google Analytics 4" : "Google Search Console";
  const Icon = ga ? ChartColumnIncreasing : Search;
  const daysByDate = new Map(report.series.map((r) => [r.day, r]));
  const dates = Array.from({ length: days }, (_, i) =>
    shift(report.start, i + days),
  );
  const curr = dates.map((day) => daysByDate.get(day) || sum([]));
  const prev = report.series.filter((r) => r.day < dates[0]);
  const now = values(sum(curr)),
    before = values(sum(prev));
  const available =
    report.sources?.[source] !== false && report.totals.length > 0;
  const strokes = [
    "#3848ed",
    "#8a50dc",
    "#0a957c",
    "#d87820",
    "#e98720",
    "#3676dd",
  ];
  const format = (v: number, i: number) =>
    fmt(
      v,
      lang,
      i === 2 ? 2 : i === 3 || (i === 5 && !Number.isInteger(v)) ? 1 : 0,
    ) + (i === 2 ? "%" : "");
  const series = active.map((i) => {
    const points = curr.map((row) => values(row)[i]);
    const highest = Math.max(1, ...points);
    const step = 10 ** Math.floor(Math.log10(highest / 4));
    const max = Math.max(
      i === 3 ? 2 : 1,
      4 * Math.ceil(highest / 4 / step) * step,
    );
    // Search position starts at one, with the highest rank at the top.
    const scaled = points.map((n) =>
      i === 3 ? (n ? (max * (max - n)) / (max - 1) : 0) : n,
    );
    return { i, points, scaled, max };
  });
  function tick(value: number, i: number) {
    const n = Number((value >= 1000 ? value / 1000 : value).toFixed(2));
    return n.toLocaleString(lang) + (value >= 1000 ? "k" : i === 2 ? "%" : "");
  }
  const previous = t(
    "Poprzedni okres",
    "Previous period",
    "Período anterior",
    "Vorperiode",
    "Perioada anterioară",
  );
  return (
    <section className={"card graph source-chart " + source} aria-label={title}>
      <h2 className="row">
        <Icon color={ga ? "#e98720" : "#3848ed"} size={20} />
        {title}
      </h2>
      <div className="series-options">
        {options.map((i) => {
          const on = active.includes(i);
          const pct = before[i] ? (now[i] / before[i] - 1) * 100 : null;
          return (
            <button
              key={i}
              aria-pressed={on}
              aria-label={labels[i]}
              style={{ "--metric": strokes[i] } as React.CSSProperties}
              title={
                previous +
                " · " +
                (available && prev.length ? format(before[i], i) : "—")
              }
              onClick={() =>
                setActive(
                  on
                    ? active.length === 1
                      ? active
                      : active.filter((x) => x !== i)
                    : [...active, i],
                )
              }
            >
              <span>
                <i>{on && <Check size={11} />}</i>
                {labels[i]}
              </span>
              <strong>{available ? format(now[i], i) : "—"}</strong>
              {available && pct !== null && (
                <small>
                  {pct > 0 ? "+" : ""}
                  {fmt(pct, lang, 1)}%
                </small>
              )}
            </button>
          );
        })}
      </div>
      {!available ? (
        <div className="empty">
          {t(
            "Brak danych w tym okresie",
            "No data for this period",
            "Sin datos en este período",
            "Keine Daten",
            "Nu există date",
          )}
        </div>
      ) : (
        <div
          className="plot"
          tabIndex={0}
          aria-label={title}
          onBlur={() => point(undefined)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              point(
                Math.max(
                  0,
                  Math.min(
                    days - 1,
                    (hover ?? 0) + (e.key === "ArrowRight" ? 1 : -1),
                  ),
                ),
              );
            }
            if (e.key === "Escape") point(undefined);
          }}
          onPointerLeave={() => point(undefined)}
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            point(
              Math.max(
                0,
                Math.min(
                  days - 1,
                  Math.round(((e.clientX - b.left) / b.width) * (days - 1)),
                ),
              ),
            );
          }}
        >
          {[0, 1, 2, 3, 4].map((v) => (
            <div className="gridline" style={{ top: 2 + 24 * v + "%" }} key={v}>
              {series.length <= 2 &&
                series.map(({ i, max }, j) => (
                  <span
                    className={j ? "right-tick" : ""}
                    key={i}
                    style={{ color: strokes[i] }}
                  >
                    {tick(
                      i === 3 ? 1 + (v * (max - 1)) / 4 : (max * (4 - v)) / 4,
                      i,
                    )}
                  </span>
                ))}
            </div>
          ))}
          <svg
            className="line"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden
          >
            {series.map(({ i, scaled, max }) => (
              <path
                key={i}
                d={curve(scaled, max)}
                vectorEffect="non-scaling-stroke"
                strokeWidth="2.3"
                stroke={strokes[i]}
                fill="none"
                strokeLinecap="round"
              />
            ))}
          </svg>
          <div className="axis">
            {[0, 1, 2, 3, 4, 5, 6].map((v) => (
              <span key={v}>
                {dayLabel(dates[Math.round((v * (days - 1)) / 6)], lang)}
              </span>
            ))}
          </div>
          {hover !== undefined && hover < days && (
            <div
              className="marker"
              style={{ left: (hover / (days - 1)) * 100 + "%" }}
            >
              {series.map(({ i, scaled, max }) => (
                <i
                  key={i}
                  style={{
                    background: strokes[i],
                    top: 98 - (96 * scaled[hover]) / max + "%",
                  }}
                />
              ))}
              <div className={"tip " + (hover > days / 2 ? "flip" : "")}>
                {dayLabel(dates[hover], lang)}
                {series.map(({ i, points }) => (
                  <div key={i}>
                    <b style={{ background: strokes[i] }} />
                    {labels[i]} <span>{format(points[hover], i)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function Donut({
  tasks,
  t,
  open,
}: {
  tasks: Task[];
  t: T;
  open?: (status?: number) => void;
}) {
  const [focus, set] = useState<number>();
  const labels = statusLabels(t),
    total = tasks.length;
  const counts = labels.map(
    (_, i) => tasks.filter((k) => k.status === i).length,
  );
  let start = 0;
  return (
    <section className="card donut">
      <div className="split">
        <h2>
          {t(
            "Status zadań",
            "Task status",
            "Estado de tareas",
            "Aufgabenstatus",
            "Starea sarcinilor",
          )}
        </h2>
        {open && (
          <button
            className="circle"
            aria-label={labels.join(", ")}
            onClick={() => open()}
          >
            <Arrow size={18} />
          </button>
        )}
      </div>
      <div className="ring">
        <svg viewBox="0 0 200 200">
          {!total && (
            <circle
              cx="100"
              cy="100"
              r="85"
              fill="none"
              stroke="#eeeff4"
              strokeWidth="21"
            />
          )}
          {taskOrder.map((i) => {
            const n = counts[i];
            const len = (n / total) * 100,
              offset = start;
            start += len;
            if (!n) return null;
            const gap = n === total ? 0 : Math.min(1, len * 0.2);
            return (
              <circle
                key={i}
                pathLength="100"
                strokeDasharray={`${len - gap} ${100 - len + gap}`}
                strokeDashoffset={-offset - gap / 2}
                cx="100"
                cy="100"
                r="85"
                stroke={colors[i]}
                opacity={focus === undefined || focus === i ? 1 : 0.32}
                fill="none"
                strokeWidth="23"
                transform="rotate(-90 100 100)"
                onMouseEnter={() => set(i)}
                onMouseLeave={() => set(undefined)}
              />
            );
          })}
        </svg>
        <div>
          <strong>{focus === undefined ? total : counts[focus]}</strong>
          {focus === undefined
            ? t(
                "Wszystkie zadania",
                "All tasks",
                "Todas las tareas",
                "Alle Aufgaben",
                "Toate sarcinile",
              )
            : labels[focus]}
        </div>
      </div>
      <div className="keys">
        {taskOrder.map((i) => (
          <button
            disabled={!open}
            key={i}
            onMouseEnter={() => set(i)}
            onMouseLeave={() => set(undefined)}
            onClick={() => open?.(i)}
          >
            <i style={{ background: colors[i] }} />
            {labels[i]}
            <b>{counts[i]}</b>
          </button>
        ))}
      </div>
    </section>
  );
}
