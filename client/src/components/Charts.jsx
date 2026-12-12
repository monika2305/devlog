/* Small plain-SVG charts (no chart library). Colours come from CSS classes so they follow the theme. */

/**
 * Multi-line chart. series: [{ key, label, className, values: number[] }]
 * labels: x-axis labels, one per value.
 */
export function LineChart({ series, labels, height = 220 }) {
  const width = 640;
  const pad = { top: 16, right: 16, bottom: 28, left: 32 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = Math.max(4, ...series.flatMap((s) => s.values));
  const niceMax = Math.ceil(max / 4) * 4;
  const x = (i) => pad.left + (labels.length === 1 ? innerW / 2 : (i / (labels.length - 1)) * innerW);
  const y = (v) => pad.top + innerH - (v / niceMax) * innerH;
  const ticks = [0, 1, 2, 3, 4].map((t) => (niceMax / 4) * t);

  return (
    <div className="chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Line chart: ${series.map((s) => s.label).join(' vs ')}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line className="chart-grid" x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} />
            <text className="chart-axis" x={pad.left - 8} y={y(t) + 4} textAnchor="end">{t}</text>
          </g>
        ))}
        {labels.map((l, i) => (
          <text key={l} className="chart-axis" x={x(i)} y={height - 8} textAnchor="middle">{l}</text>
        ))}
        {series.map((s) => {
          const points = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
          const area = `${x(0)},${y(0)} ${points} ${x(s.values.length - 1)},${y(0)}`;
          return (
            <g key={s.key} className={s.className}>
              <polygon className="chart-area" points={area} />
              <polyline className="chart-line" points={points} />
              {s.values.map((v, i) => (
                <circle key={labels[i]} className="chart-dot" cx={x(i)} cy={y(v)} r={3.5}>
                  <title>{`${s.label}, week of ${labels[i]}: ${v}`}</title>
                </circle>
              ))}
            </g>
          );
        })}
      </svg>
      <div className="chart-legend">
        {series.map((s) => (
          <span key={s.key} className={s.className}>
            <i className="legend-swatch" /> {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Vertical bar chart. bars: [{ key, label, value, className, display }] */
export function ColumnChart({ bars, height = 200, emptyText = 'No data yet' }) {
  const max = Math.max(1, ...bars.map((b) => b.value));
  if (bars.every((b) => !b.value)) return <p className="muted chart-empty">{emptyText}</p>;
  return (
    <div className="column-chart" style={{ height }}>
      {bars.map((b) => (
        <div key={b.key} className="column">
          <span className="column-value">{b.display ?? b.value}</span>
          <div className="column-track">
            <div className={`column-bar ${b.className || ''}`} style={{ height: `${(b.value / max) * 100}%` }} title={`${b.label}: ${b.display ?? b.value}`} />
          </div>
          <span className="column-label">{b.label}</span>
        </div>
      ))}
    </div>
  );
}
