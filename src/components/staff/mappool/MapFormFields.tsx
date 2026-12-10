import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { CATEGORY_OPTIONS } from "@/lib/types";
import type { SeasonOption } from "@/lib/seasons";
import type { RefMod } from "@/lib/ref";
import { cn } from "@/lib/utils";
import ModPicker from "@/components/referee/ModPicker";
import ModPositionPicker from "./ModPositionPicker";
import ModToggle from "./ModToggle";
import { STAT_FIELDS } from "./stats";
import { MapStatsGrid } from "./MapDetailParts";
import type { StatForm, StatFormKey } from "./helpers";

export type MapType = "normal" | "original" | "custom";

/** 四个难度属性的输入范围；其余字段保持任意数值 */
const DIFFICULTY_LIMITS: Partial<Record<"cs" | "ar" | "od" | "hp", { min: number; max: number }>> = {
  cs: { min: 0, max: 11 },
  ar: { min: 0, max: 11 },
  od: { min: 0, max: 11 },
  hp: { min: 0, max: 11 },
};

/** 输入格顺序与原有表单一致：CS / AR / OD / HP / 时长 / MaxCombo / BPM / 星数 */
const STAT_INPUT_ORDER: readonly StatFormKey[] = [
  "cs",
  "ar",
  "od",
  "hp",
  "length",
  "maxCombo",
  "bpm",
  "star",
];

interface MapFormProps {
  seasonOptions: SeasonOption[];
  season: string;
  onSeason: (v: string) => void;
  category: string;
  onCategory: (v: string) => void;
  mapType: MapType;
  onMapType: (v: MapType) => void;
  modGroup: string;
  onModGroup: (v: string) => void;
  modPosition: string;
  onModPosition: (v: string) => void;
  modRaw: RefMod[];
  onModRaw: (v: RefMod[]) => void;
  stats: StatForm;
  baseStats: StatForm;
  onStatChange: (key: StatFormKey, value: string) => void;
  showCalcLoading?: boolean;
  selectTriggerClassName?: string;
}

/** 赛季 / 阶段 / 类型：添加弹窗在解析谱面前也要显示，故单独导出 */
export function MapMetaFields({
  seasonOptions,
  season,
  onSeason,
  category,
  onCategory,
  mapType,
  onMapType,
  selectTriggerClassName,
}: Pick<
  MapFormProps,
  | "seasonOptions"
  | "season"
  | "onSeason"
  | "category"
  | "onCategory"
  | "mapType"
  | "onMapType"
  | "selectTriggerClassName"
>) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-3 min-[768px]:grid-cols-3">
      <div className="grid min-w-0 gap-1.5">
        <Label>赛季</Label>
        <Select value={season} onValueChange={onSeason}>
          <SelectTrigger className={selectTriggerClassName}>
            <SelectValue placeholder="选择赛季" />
          </SelectTrigger>
          <SelectContent>
            {seasonOptions.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid min-w-0 gap-1.5">
        <Label>阶段</Label>
        <Select value={category} onValueChange={onCategory}>
          <SelectTrigger className={selectTriggerClassName}>
            <SelectValue placeholder="选择阶段" />
          </SelectTrigger>
          <SelectContent>
            {CATEGORY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid min-w-0 gap-1.5">
        <Label>类型</Label>
        <Select value={mapType} onValueChange={(v) => onMapType(v as MapType)}>
          <SelectTrigger className={selectTriggerClassName}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="normal">普通谱面</SelectItem>
            <SelectItem value="original">原创图</SelectItem>
            <SelectItem value="custom">定制图</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

/** MOD 组 / 位 / 选择器 + 8 个数值输入：解析出谱面后才显示 */
export function MapModStatsFields({
  modGroup,
  onModGroup,
  modPosition,
  onModPosition,
  modRaw,
  onModRaw,
  stats,
  baseStats,
  onStatChange,
  showCalcLoading = false,
}: Pick<
  MapFormProps,
  | "modGroup"
  | "onModGroup"
  | "modPosition"
  | "onModPosition"
  | "modRaw"
  | "onModRaw"
  | "stats"
  | "baseStats"
  | "onStatChange"
  | "showCalcLoading"
>) {
  return (
    <>
      <div className="grid min-w-0 grid-cols-1 gap-3 min-[768px]:grid-cols-2">
        <div className="grid min-w-0 gap-1.5">
          <Label>MOD组</Label>
          <ModToggle value={modGroup} onChange={onModGroup} loading={showCalcLoading} />
        </div>
        <div className="grid min-w-0 gap-1.5">
          <Label>MOD位</Label>
          <ModPositionPicker value={modPosition} onChange={onModPosition} />
        </div>
      </div>
      <div className="grid min-w-0 gap-1.5">
        <Label>MOD选择器</Label>
        <ModPicker value={modRaw} onChange={onModRaw} />
      </div>
      <MapStatsGrid className="min-w-0 grid-cols-2 gap-1.5 min-[768px]:grid-cols-4">
        {STAT_INPUT_ORDER.map((key) => {
          const field = STAT_FIELDS.find((f) => f.key === key)!;
          const limit = DIFFICULTY_LIMITS[key as keyof typeof DIFFICULTY_LIMITS];
          return (
            <label
              key={key}
              className="block min-w-0 rounded-lg bg-(--pc-border)/40 px-2 py-1.5"
            >
              <span className="flex items-center justify-between gap-1 text-left text-[10px] leading-none text-(--pc-faint)">
                {field.label}
                {baseStats[key] && baseStats[key] !== stats[key] && (
                  <span className="shrink-0 font-bold text-pc-primary">
                    {baseStats[key]} → {stats[key] || "-"}
                  </span>
                )}
              </span>
              <input
                aria-label={field.label}
                type="number"
                step={limit ? "0.1" : "any"}
                {...(limit ? { min: limit.min, max: limit.max } : {})}
                value={stats[key]}
                onChange={(e) => {
                  const raw = e.target.value;
                  if (limit && raw !== "") {
                    const n = Number(raw);
                    if (Number.isFinite(n)) {
                      if (n < limit.min) {
                        onStatChange(key, String(limit.min));
                        return;
                      }
                      if (n > limit.max) {
                        onStatChange(key, String(limit.max));
                        return;
                      }
                    }
                  }
                  onStatChange(key, raw);
                }}
                className={cn(
                  "mt-1 block w-full min-w-0 border-0 bg-transparent p-0 text-right font-sans text-sm font-bold leading-none text-(--pc-ink) outline-none focus:border-0 focus:shadow-none",
                  baseStats[key] && baseStats[key] !== stats[key] && "text-pc-primary",
                )}
              />
            </label>
          );
        })}
      </MapStatsGrid>
    </>
  );
}

/** 添加选图 / 调整参数弹窗共用的全部字段 */
export function MapFormFields(props: MapFormProps) {
  return (
    <>
      <MapMetaFields {...props} />
      <MapModStatsFields {...props} />
    </>
  );
}
