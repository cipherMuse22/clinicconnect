import { useId } from "react";

export interface Point {
  label: string;
  value: number;
}

/** Smooth filled line chart. Hover a dot to see the value. */
export function AreaChart({ data, height = 190 }: { data: Point[]; height?: number }) {
  const gid = useId();
  const W = 640;
  const H = height;
  const pad = { l: 30, r: 12, t: 12, b: 24 };
  if (data.length === 0) return <p className="muted">No data for this period.</p>;
  const max = Math.max(1, ...data.map((d) => d.value));
  const top = Math.ceil(max / 4) * 4 || 4;
  const x = (i: number) => pad.l + (data.length === 1 ? (W - pad.l - pad.r) / 2 : (i * (W - pad.l - pad.r)) / (data.length - 1));
  const y = (v: number) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
  const pts = data.map((d, i) => [x(i), y(d.value)] as const);
  // gentle curve through the points
  const line = pts.map(([px, py], i) => (i === 0 ? `M${px},${py}` : `C${(pts[i - 1][0] + px) / 2},${pts[i - 1][1]} ${(pts[i - 1][0] + px) / 2},${py} ${px},${py}`)).join(" ");
  const area = `${line} L${pts[pts.length - 1][0]},${H - pad.b} L${pts[0][0]},${H - pad.b} Z`;
  const every = Math.max(1, Math.ceil(data.length / 8));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Line chart">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--primary)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--primary)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((g) => {
        const gv = (top / 4) * g;
        return (
          <g key={g}>
            <line x1={pad.l} x2={W - pad.r} y1={y(gv)} y2={y(gv)} stroke="var(--border)" strokeDasharray="3 4" />
            <text x={pad.l - 6} y={y(gv) + 4} textAnchor="end" className="axis">{Math.round(gv)}</text>
          </g>
        );
      })}
      <path d={area} fill={`url(#${gid})`} />
      <path d={line} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinecap="round" />
      {pts.map(([px, py], i) => (
        <g key={i}>
          <circle cx={px} cy={py} r="4" fill="var(--surface)" stroke="var(--primary)" strokeWidth="2">
            <title>{`${data[i].label}: ${data[i].value}`}</title>
          </circle>
          {i % every === 0 && <text x={px} y={H - 6} textAnchor="middle" className="axis">{data[i].label}</text>}
        </g>
      ))}
    </svg>
  );
}

export interface Slice {
  label: string;
  value: number;
  color: string;
}

export function Donut({ slices, centre, caption }: { slices: Slice[]; centre: string | number; caption: string }) {
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 52;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="donut">
      <svg viewBox="0 0 140 140" role="img" aria-label="Donut chart">
        <circle cx="70" cy="70" r={R} fill="none" stroke="var(--border)" strokeWidth="16" />
        {total > 0 &&
          slices.map((s) => {
            const len = (s.value / total) * C;
            const el = (
              <circle key={s.label} cx="70" cy="70" r={R} fill="none" stroke={s.color} strokeWidth="16" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-offset} transform="rotate(-90 70 70)">
                <title>{`${s.label}: ${s.value}`}</title>
              </circle>
            );
            offset += len;
            return el;
          })}
        <text x="70" y="68" textAnchor="middle" className="donut-num">{centre}</text>
        <text x="70" y="86" textAnchor="middle" className="axis">{caption}</text>
      </svg>
      <ul className="legend">
        {slices.map((s) => (
          <li key={s.label}>
            <i style={{ background: s.color }} /> {s.label} <strong>{s.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BarList({ rows }: { rows: { label: string; value: number }[] }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="barlist">
      {rows.map((r) => (
        <li key={r.label}>
          <span>{r.label}</span>
          <div className="track"><div style={{ width: `${(r.value / max) * 100}%` }} /></div>
          <strong>{r.value}</strong>
        </li>
      ))}
    </ul>
  );
}
