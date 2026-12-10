import { useId } from "react";
import { cn } from "@/lib/utils";

export interface RadarSkill {
  label: string;
  value: number;
}

interface RadarChartProps {
  skills: RadarSkill[];
  size?: number;
  className?: string;
}

/** 雷达图中心（viewBox 坐标） */
const CENTER = 100;

/** 第 i 根轴的角度：从正上方起算 */
function axisAngle(i: number, count: number) {
  return (Math.PI * 2 * i) / count - Math.PI / 2;
}

/** 唯一的极坐标 → 笛卡尔坐标换算：网格环、轴线、数据点、标签共用 */
function vertexPos(angle: number, radius: number) {
  return { x: CENTER + Math.cos(angle) * radius, y: CENTER + Math.sin(angle) * radius };
}

/** 数据顶点：负值沿该轴反向绘制（绕中心旋转 180°） */
function dataVertex(s: RadarSkill, i: number, count: number, radius: number) {
  const base = axisAngle(i, count);
  const negative = s.value < 0;
  const angle = negative ? base + Math.PI : base;
  return { ...vertexPos(angle, radius * (Math.abs(s.value) / 10)), negative };
}

function polygonPoints(skills: RadarSkill[], radius: number) {
  return skills
    .map((s, i) => {
      const p = dataVertex(s, i, skills.length, radius);
      return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
    })
    .join(" ");
}

export default function RadarChart({ skills, size = 260, className }: RadarChartProps) {
  const gradId = useId();
  const radius = 78;
  const ringCount = 5;

  // 归一化：非数字 → 0，并夹到 [-10, 10]，避免 toFixed/NaN 崩溃或非法 points
  const safeSkills: RadarSkill[] = skills.map((s) => {
    const v = Number(s.value);
    return { label: s.label, value: Number.isFinite(v) ? Math.max(-10, Math.min(10, v)) : 0 };
  });

  if (safeSkills.length === 0) return null;

  return (
    <svg
      viewBox="-20 -20 240 240"
      width={size}
      height={size}
      className={cn("block h-auto max-w-full", className)}
      role="img"
      aria-label="技能雷达图"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="var(--pc-primary)" />
          <stop offset="100%" stopColor="var(--pc-blue)" />
        </linearGradient>
      </defs>

      {/* 网格环 */}
      {Array.from({ length: ringCount }, (_, i) => {
        const r = (radius * (i + 1)) / ringCount;
        return (
          <polygon
            key={i}
            points={safeSkills
              .map((_, j) => {
                const p = vertexPos(axisAngle(j, safeSkills.length), r);
                return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
              })
              .join(" ")}
            fill={i === 0 ? "rgba(0,0,0,0.03)" : "none"}
            stroke="#e0d8cc"
            strokeOpacity="0.3"
            strokeWidth="1"
          />
        );
      })}

      {/* 轴线 */}
      {safeSkills.map((_, i) => {
        const end = vertexPos(axisAngle(i, safeSkills.length), radius);
        return (
          <line
            key={i}
            x1={CENTER}
            y1={CENTER}
            x2={end.x}
            y2={end.y}
            stroke="#e0d8cc"
            strokeOpacity="0.2"
            strokeWidth="1"
          />
        );
      })}

      {/* 数据区域 */}
      <polygon
        points={polygonPoints(safeSkills, radius)}
        fill="rgba(232,93,117,0.25)"
        stroke={`url(#${gradId})`}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* 顶点：正值粉色，负值蓝色（反向绘制） */}
      {safeSkills.map((s, i) => {
        const p = dataVertex(s, i, safeSkills.length, radius);
        return (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r="3"
            fill={p.negative ? "var(--pc-blue)" : "var(--pc-primary)"}
          />
        );
      })}

      {/* 标签与数值（数值在标签下方，不画进雷达图内） */}
      {safeSkills.map((s, i) => {
        const labelPos = vertexPos(axisAngle(i, safeSkills.length), radius + 20);
        return (
          <g key={i}>
            <text
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="11"
              fontWeight="700"
              fill="var(--pc-ink)"
            >
              {s.label}
            </text>
            <text
              x={labelPos.x}
              y={labelPos.y + 14}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="10"
              fontWeight="700"
              fill="var(--pc-slate)"
            >
              {s.value.toFixed(1)}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
