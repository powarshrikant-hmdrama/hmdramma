import { useState } from 'react';
import type { DailyAnalyticsPoint } from '../types';
import { formatExactNumber } from '../lib/api';

interface AreaChartProps {
  data: DailyAnalyticsPoint[];
  metric: 'views' | 'estimatedMinutesWatched' | 'subscribersGained';
  accentColor?: string;
  unitLabel: string;
}

export function DailyMetricChart({
  data,
  metric,
  accentColor = '#6366F1',
  unitLabel,
}: AreaChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-56 flex flex-col items-center justify-center border border-dashed border-white/10 rounded-lg text-center px-4">
        <p className="text-sm text-slate-400">No daily analytics series available yet.</p>
        <p className="text-xs text-slate-500 mt-1">
          Daily data appears here once your connected YouTube channel records Analytics API activity.
        </p>
      </div>
    );
  }

  const width = 760;
  const height = 220;
  const padLeft = 48;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = data.map((d) => Number(d[metric] ?? 0));
  const maxVal = Math.max(...values, 1);

  const coords = data.map((d, idx) => {
    const x =
      data.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (data.length - 1)) * plotW;
    const y = padTop + plotH - (values[idx] / maxVal) * plotH;
    return { x, y, point: d, val: values[idx] };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(
    padTop + plotH
  ).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.5, 1].map((ratio) => ({
    y: padTop + plotH - ratio * plotH,
    label: formatExactNumber(Math.round(maxVal * ratio)),
  }));

  const hovered = hoverIdx !== null ? coords[hoverIdx] : null;

  return (
    <div className="relative w-full">
      {hovered && (
        <div className="mb-2 flex items-center justify-between text-xs text-slate-300 bg-[#171925] border border-white/10 rounded-md px-3 py-1.5">
          <span className="font-mono tabular-nums text-slate-400">{hovered.point.date}</span>
          <span className="font-mono tabular-nums font-medium text-white">
            {formatExactNumber(hovered.val)} {unitLabel}
          </span>
        </div>
      )}
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-56 overflow-visible select-none"
        role="img"
        aria-label={`Daily ${unitLabel} chart`}
      >
        <defs>
          <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.32" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {yTicks.map((t, i) => (
          <g key={i}>
            <line
              x1={padLeft}
              y1={t.y}
              x2={width - padRight}
              y2={t.y}
              stroke="rgba(255,255,255,0.07)"
              strokeDasharray="3 3"
            />
            <text
              x={padLeft - 8}
              y={t.y + 4}
              textAnchor="end"
              className="fill-slate-500 text-[10px] font-mono tabular-nums"
            >
              {t.label}
            </text>
          </g>
        ))}

        <path d={areaPath} fill={`url(#grad-${metric})`} />
        <path
          d={linePath}
          fill="none"
          stroke={accentColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {coords.map((c, idx) => (
          <g key={c.point.date}>
            <circle
              cx={c.x}
              cy={c.y}
              r={hoverIdx === idx ? 5 : 2.5}
              fill={hoverIdx === idx ? '#FFFFFF' : accentColor}
              stroke={accentColor}
              strokeWidth="1.5"
            />
            <rect
              x={c.x - Math.max(plotW / data.length / 2, 6)}
              y={padTop}
              width={Math.max(plotW / data.length, 12)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
            />
          </g>
        ))}

        {coords
          .filter((_, idx) => idx === 0 || idx === coords.length - 1 || idx === Math.floor(coords.length / 2))
          .map((c) => (
            <text
              key={`lbl-${c.point.date}`}
              x={c.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-mono tabular-nums"
            >
              {c.point.date.slice(5)}
            </text>
          ))}
      </svg>
    </div>
  );
}
