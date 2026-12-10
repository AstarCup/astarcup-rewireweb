import modsEntries from "@/data/OsuModsEntries.json";
import type { MapSelection } from "@/lib/types";
import { cn } from "@/lib/utils";
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card";
import { ModIcon } from "@/components/referee/ModPicker";

interface ModSettingDef {
  Name: string;
  Label: string;
  Description?: string;
  Default: unknown;
}
interface ModDef {
  Acronym: string;
  Name: string;
  Description: string;
  Settings?: ModSettingDef[] | null;
}

const BY_ACRONYM = new Map(
  (modsEntries as unknown as ModDef[]).map((m) => [m.Acronym.toUpperCase(), m]),
);

interface Chip {
  key: string;
  acronym: string;
  def?: ModDef;
  values: string[];
  joiner: string;
  detail: ModSettingDef[];
  settings?: Record<string, unknown>;
}

/** 模块级组件：保持引用稳定，避免每次父级渲染都重挂所有 chip */
function ChipBody({ c, compact }: { c: Chip; compact: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex cursor-help items-center font-bold leading-none text-(--pc-slate)",
        compact ? "gap-0.5 text-[10px]" : "gap-1 text-xs",
      )}
    >
      <span
        className={cn(
          "inline-flex shrink-0 items-center justify-center",
          compact ? "h-3" : "h-3.5",
        )}
      >
        <ModIcon acronym={c.acronym} className={compact ? "h-3 w-auto" : "h-3.5 w-auto"} />
      </span>
      <span className="leading-none">{c.acronym}</span>
      {c.values.length > 0 && <span className="leading-none">({c.values.join(c.joiner)})</span>}
    </span>
  );
}

/** 与 OsuModsEntries.json 的默认值相同（或为空）时不视为 override */
function isModified(v: unknown, def: unknown): boolean {
  if (v == null || v === "" || v === false) return false;
  if (typeof v === "number" && typeof def === "number") {
    return Math.abs(v - def) > 1e-6;
  }
  return v !== def;
}

function showValue(v: unknown): string {
  if (typeof v === "boolean") return v ? "是" : "否";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

/** DA 参数的短名，显示为 cs9 ar9.6 这种形式 */
const DA_SHORT: Record<string, string> = {
  circle_size: "cs",
  approach_rate: "ar",
  overall_difficulty: "od",
  drain_rate: "hp",
  extended_limits: "el",
};

/**
 * 多 mod 展示：每个 mod 带官方图标 + 缩写(参数值)，hover 显示参数全名与说明。
 * 数据来自 modRawJson（RefMod[]）。
 */
export default function ModChips({
  map,
  className,
  compact = false,
}: {
  map: MapSelection;
  className?: string;
  /** 列表模式用：更小的图标与字号，单行更紧凑 */
  compact?: boolean;
}) {
  const raw = map.modRawJson;
  if (!Array.isArray(raw) || raw.length === 0) return null;

  // MOD组自带的默认 mod（无参数改动时不显示，只显示额外/被 override 的）
  const groupMods = new Set(
    (map.modGroup ?? "")
      .toUpperCase()
      .split("+")
      .map((s) => s.trim())
      .filter((s) => s && !["NM", "TB", "FM", "LZ"].includes(s)),
  );

  const chips = raw.flatMap((m, i) => {
    const acronym = (m.acronym ?? "").toUpperCase();
    if (!acronym) return [];
    const def = BY_ACRONYM.get(acronym);
    const settingsDef = def?.Settings ?? [];
    const modified = Object.entries(m.settings ?? {}).filter(([name, v]) => {
      const s = settingsDef.find((x) => x.Name === name);
      return isModified(v, s?.Default);
    });
    const isDA = acronym === "DA";
    const values = isDA
      ? modified.map(([name, v]) => `${DA_SHORT[name] ?? name}${showValue(v)}`)
      : modified.map(([, v]) => showValue(v));
    const joiner = isDA ? " " : ",";
    // 纯默认的组内 mod 不显示；带参数 override 或额外 mod 才显示
    if (values.length === 0 && groupMods.has(acronym)) return [];
    const detail = settingsDef.filter((s) => isModified(m.settings?.[s.Name], s.Default));
    return [
      {
        key: `${acronym}-${i}`,
        acronym,
        def,
        values,
        joiner,
        detail,
        settings: m.settings,
      },
    ];
  });

  // 全部被过滤掉时，不渲染空容器（否则会留下一个带背景色的小色块）
  if (chips.length === 0) return null;

  const containerClass = cn(
    "inline-flex items-center self-center leading-none",
    compact ? "flex-wrap gap-x-1 gap-y-0.5" : "flex-wrap gap-x-2 gap-y-1",
    className,
  );

  /** 表格/压缩视图用原生 title，避免每行创建 Radix HoverCard 实例 */
  if (compact) {
    return (
      <span className={containerClass}>
        {chips.map((c) => {
          const lines = [c.def?.Name ? `${c.acronym} · ${c.def.Name}` : c.acronym];
          if (c.def?.Description) lines.push(c.def.Description);
          for (const s of c.detail) {
            lines.push(`${s.Label}: ${showValue(c.settings?.[s.Name])}`);
          }
          return (
            <span key={c.key} title={lines.join("\n")}>
              <ChipBody c={c} compact={compact} />
            </span>
          );
        })}
      </span>
    );
  }

  return (
    <span className={containerClass}>
      {chips.map((c) => (
        <HoverCard key={c.key} openDelay={150} closeDelay={0}>
          <HoverCardTrigger asChild>
            <ChipBody c={c} compact={compact} />
          </HoverCardTrigger>
          <HoverCardContent side="top" align="start" className="w-auto max-w-64 p-3">
            <div className="grid gap-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-(--pc-ink)">
                <ModIcon acronym={c.acronym} className="h-4 w-auto" />
                {c.acronym}
                {c.def?.Name && (
                  <span className="font-normal text-(--pc-slate)">· {c.def.Name}</span>
                )}
              </div>
              {c.def?.Description && (
                <p className="text-[10px] leading-snug text-(--pc-faint)">{c.def.Description}</p>
              )}
              {c.detail.length > 0 && (
                <div className="grid gap-0.5 border-t border-(--pc-border) pt-1">
                  {c.detail.map((s) => (
                    <div key={s.Name} className="flex justify-between gap-4 text-[10px]">
                      <span className="text-(--pc-faint)" title={s.Description}>
                        {s.Label}
                      </span>
                      <span className="font-bold text-(--pc-ink)">
                        {showValue(c.settings?.[s.Name])}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </HoverCardContent>
        </HoverCard>
      ))}
    </span>
  );
}
