import { useId } from "react";

export interface RadarSkill {
  label: string;
  value: number;
}

const CENTER = 100;
const RADIUS = 78;
const RINGS = 5;

function axisAngle(index: number, count: number): number {
  return (Math.PI * 2 * index) / count - Math.PI / 2;
}

function pointAt(angle: number, radius: number) {
  return { x: CENTER + Math.cos(angle) * radius, y: CENTER + Math.sin(angle) * radius };
}

function dataPoint(skill: RadarSkill, index: number, count: number, radius: number) {
  const base = axisAngle(index, count);
  const negative = skill.value < 0;
  return {
    ...pointAt(negative ? base + Math.PI : base, radius * (Math.abs(skill.value) / 10)),
    negative,
  };
}

export default function RadarChart({
  skills,
  size = 220,
  className,
}: {
  skills: RadarSkill[];
  size?: number;
  className?: string;
}) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const safe = skills.map((skill) => {
    const value = Number(skill.value);
    return {
      label: skill.label,
      value: Number.isFinite(value) ? Math.max(-10, Math.min(10, value)) : 0,
    };
  });
  if (safe.length === 0) return null;

  const points = (values: { value: number }[], radius: number) =>
    values
      .map((item, index) => {
        const p = dataPoint(item as RadarSkill, index, safe.length, radius);
        return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
      })
      .join(" ");

  return (
    <svg
      className={className ? `radar-chart ${className}` : "radar-chart"}
      viewBox="-20 -20 240 240"
      width={size}
      height={size}
      role="img"
      aria-label="技能雷达图"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2f7fe0" />
          <stop offset="0.55" stopColor="#4fa4f5" />
          <stop offset="1" stopColor="#8cc8ff" />
        </linearGradient>
      </defs>

      {Array.from({ length: RINGS }, (_, ring) => {
        const radius = (RADIUS * (ring + 1)) / RINGS;
        return (
          <polygon
            key={ring}
            points={points(safe, radius)}
            fill={ring === 0 ? "rgba(36, 94, 219, 0.05)" : "none"}
            stroke="#b8c8dd"
            strokeWidth="1"
          />
        );
      })}

      {safe.map((_, index) => {
        const end = pointAt(axisAngle(index, safe.length), RADIUS);
        return (
          <line
            key={index}
            x1={CENTER}
            y1={CENTER}
            x2={end.x}
            y2={end.y}
            stroke="#c6d3e3"
            strokeWidth="1"
          />
        );
      })}

      <polygon
        points={points(safe, RADIUS)}
        fill="rgba(47, 127, 224, 0.22)"
        stroke={`url(#${gradientId})`}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {safe.map((skill, index) => {
        const p = dataPoint(skill, index, safe.length, RADIUS);
        return (
          <circle
            key={`dot-${index}`}
            cx={p.x}
            cy={p.y}
            r="3"
            fill={p.negative ? "#0a4fbf" : "#2f7fe0"}
            stroke="#fff"
            strokeWidth="1"
          />
        );
      })}

      {safe.map((skill, index) => {
        const labelPos = pointAt(axisAngle(index, safe.length), RADIUS + 20);
        return (
          <g key={`label-${index}`}>
            <text
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="11"
              fontWeight="700"
              fill="#0a3d91"
            >
              {skill.label}
            </text>
            <text
              x={labelPos.x}
              y={labelPos.y + 14}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="10"
              fontWeight="700"
              fill="#44546a"
            >
              {skill.value.toFixed(1)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
