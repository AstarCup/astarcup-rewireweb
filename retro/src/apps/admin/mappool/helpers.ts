import { modBase } from "@/lib/mods";
import {
  CATEGORY_LABEL,
  CATEGORY_OPTIONS,
  seasonLabel,
  type BeatmapInfo,
  type MapSelection,
  type RawMod,
  type Settings,
} from "@/lib/types";

export const STAT_KEYS = [
  "star",
  "ar",
  "cs",
  "od",
  "hp",
  "bpm",
  "length",
  "maxCombo",
] as const;
export type StatKey = (typeof STAT_KEYS)[number];
export type StatForm = Record<StatKey, string>;

export interface StatFieldDef {
  key: StatKey;
  label: string;
  digits: number;
  step: string;
  min?: number;
  max?: number;
}

export const STAT_FIELDS: StatFieldDef[] = [
  { key: "star", label: "星数 ★", digits: 2, step: "0.01" },
  { key: "ar", label: "AR", digits: 2, step: "0.1", min: 0, max: 11 },
  { key: "cs", label: "CS", digits: 2, step: "0.1", min: 0, max: 11 },
  { key: "od", label: "OD", digits: 2, step: "0.1", min: 0, max: 11 },
  { key: "hp", label: "HP", digits: 2, step: "0.1", min: 0, max: 11 },
  { key: "bpm", label: "BPM", digits: 2, step: "0.01" },
  { key: "length", label: "时长 (s)", digits: 0, step: "1" },
  { key: "maxCombo", label: "MaxCombo", digits: 0, step: "1" },
];

const SOURCE_KEYS: Record<StatKey, string[]> = {
  star: ["starRating", "star_rating", "star"],
  ar: ["ar"],
  cs: ["cs"],
  od: ["od"],
  hp: ["hp"],
  bpm: ["bpm"],
  length: ["totalLength", "total_length", "length"],
  maxCombo: ["maxCombo", "max_combo"],
};

export function emptyStatForm(): StatForm {
  return { star: "", ar: "", cs: "", od: "", hp: "", bpm: "", length: "", maxCombo: "" };
}

/** 展示用数字：保留指定小数并去掉末尾 0，空值显示 - */
export function fmtNum(value: unknown, digits = 2): string {
  if (value === null || value === undefined || value === "") return "-";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "-";
  return parseFloat(num.toFixed(digits)).toString();
}

function toFormValue(value: unknown, digits: number): string {
  if (value === null || value === undefined || value === "") return "";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "";
  return parseFloat(num.toFixed(digits)).toString();
}

/** 从解析结果 / 选图 / mod-stats 结果生成 8 格表单 */
export function toStatForm(src: object | null | undefined): StatForm {
  const record = (src ?? {}) as Record<string, unknown>;
  const pick = (keys: string[]): unknown => {
    for (const key of keys) {
      const value = record[key];
      if (value !== null && value !== undefined && value !== "") return value;
    }
    return null;
  };
  const form = {} as StatForm;
  for (const field of STAT_FIELDS) {
    form[field.key] = toFormValue(pick(SOURCE_KEYS[field.key]), field.digits);
  }
  return form;
}

export type StatPayload = Record<
  "ar" | "cs" | "od" | "hp" | "bpm" | "totalLength" | "maxCombo" | "starRating",
  number | null | undefined
>;

/** 表单值 → moddedStats / PATCH 用的数值对象（空串 → undefined / null） */
export function statFormValues(form: StatForm, empty: null | undefined): StatPayload {
  const num = (key: StatKey): number | null | undefined => {
    const raw = form[key].trim();
    if (raw === "") return empty;
    const value = Number(raw);
    return Number.isFinite(value) ? value : empty;
  };
  return {
    ar: num("ar"),
    cs: num("cs"),
    od: num("od"),
    hp: num("hp"),
    bpm: num("bpm"),
    totalLength: num("length"),
    maxCombo: num("maxCombo"),
    starRating: num("star"),
  };
}

export type MapType = "normal" | "original" | "custom";

export interface MapFieldsValue {
  season: string;
  category: string;
  modGroup: string;
  modPosition: string;
  comment: string;
  mapType: MapType;
  stats: StatForm;
  baseStats: StatForm;
  modRawJson: RawMod[];
  approved: boolean;
}

export function mapTypeOf(map: MapSelection): MapType {
  if (map.isCustome) return "custom";
  if (map.isOrigin) return "original";
  return "normal";
}

export function mapTypeLabel(type: MapType): string {
  return type === "custom" ? "定制图" : type === "original" ? "原创图" : "普通谱面";
}


export function categoryLabel(value?: string | null): string {
  if (!value) return "-";
  return CATEGORY_LABEL[value] ?? value;
}

export function categoryOptionsFor(current?: string | null): { value: string; label: string }[] {
  const list = [...CATEGORY_OPTIONS];
  if (current && !list.some((item) => item.value === current)) {
    list.push({ value: current, label: CATEGORY_LABEL[current] ?? current });
  }
  return list;
}

/** 解析后的谱面与当前已加载选图比较，提示重复位置 */
export function duplicateInfo(
  beatmap: BeatmapInfo,
  maps: MapSelection[],
  settings: Settings | null | undefined,
): string | null {
  const sameBid = maps.filter((m) => m.beatmapId === beatmap.id);
  const sameSid =
    beatmap.beatmapsetId != null
      ? maps.filter((m) => m.beatmapsetId === beatmap.beatmapsetId)
      : [];
  const sameTitle = maps.filter((m) => beatmap.title && m.title === beatmap.title);
  const parts: string[] = [];
  if (sameBid.length > 0) parts.push(`BID 重复 ${sameBid.length} 张`);
  if (sameSid.length > 0) parts.push(`SID 重复 ${sameSid.length} 张`);
  if (sameTitle.length > 0) parts.push(`歌曲重复 ${sameTitle.length} 张`);
  if (parts.length === 0) return null;

  const sourceOf = (m: MapSelection) =>
    [m.season ? seasonLabel(settings, m.season) : "", m.category ? categoryLabel(m.category) : ""]
      .filter(Boolean)
      .join(" ");
  const sources = Array.from(
    new Set([...sameBid, ...sameSid, ...sameTitle].map(sourceOf).filter(Boolean)),
  );
  if (sources.length > 0) parts.push(`来源 ${sources.join("、")}`);
  return parts.join("，");
}

export interface MapFilterState {
  search: string;
  modFilter: string;
  paddingFilter: string;
}

const PARAM_RE = /^(cs|ar|od|hp|bpm|length|时长|maxcombo|star)\s*([><=]+)\s*([\d.]+)$/;
const KEY_RE = /^(bid|sid)\s*[:：]\s*([\d]+)$/;
const SEASON_RE = /^season\s*[:：]\s*([\w]+)$/;

function fieldOf(key: string, map: MapSelection): number | null | undefined {
  switch (key) {
    case "cs":
      return map.cs;
    case "ar":
      return map.ar;
    case "od":
      return map.od;
    case "hp":
      return map.hp;
    case "bpm":
      return map.bpm;
    case "length":
    case "时长":
      return map.totalLength;
    case "maxcombo":
      return map.maxCombo;
    case "star":
      return map.starRating;
    default:
      return null;
  }
}

function compare(value: number, op: string, target: number): boolean {
  switch (op) {
    case ">":
      return value > target;
    case "<":
      return value < target;
    case ">=":
      return value >= target;
    case "<=":
      return value <= target;
    case "=":
    case "==":
      return value === target;
    default:
      return false;
  }
}

/** 搜索 / MOD 筛选 / 审图筛选（支持旧站参数语法） */
export function filterMaps(maps: MapSelection[], filters: MapFilterState): MapSelection[] {
  const q = filters.search.trim().toLowerCase();
  const modFilter = filters.modFilter;
  const paddingFilter = filters.paddingFilter;

  const matchedBase = (m: MapSelection): boolean => {
    if (modFilter !== "全部" && modBase(m) !== modFilter) return false;
    if (paddingFilter === "测图中" && !m.padding) return false;
    if (paddingFilter === "非测图" && m.padding) return false;
    return true;
  };

  if (!q) return maps.filter(matchedBase);

  const paramTokens: { key: string; op: string; val: number }[] = [];
  const keyTokens: { key: "bid" | "sid"; val: string }[] = [];
  const seasonTokens: string[] = [];
  const textTokens: string[] = [];
  for (const token of q.split(/[\s;]+/)) {
    if (!token) continue;
    const param = token.match(PARAM_RE);
    if (param) {
      paramTokens.push({ key: param[1], op: param[2], val: Number(param[3]) });
      continue;
    }
    const key = token.match(KEY_RE);
    if (key) {
      keyTokens.push({ key: key[1] as "bid" | "sid", val: key[2] });
      continue;
    }
    const season = token.match(SEASON_RE);
    if (season) {
      seasonTokens.push(season[1].toLowerCase());
      continue;
    }
    textTokens.push(token);
  }

  return maps.filter((m) => {
    if (!matchedBase(m)) return false;
    for (const p of paramTokens) {
      const value = fieldOf(p.key, m);
      if (value == null || !compare(value, p.op, p.val)) return false;
    }
    for (const k of keyTokens) {
      const value = k.key === "bid" ? String(m.beatmapId) : String(m.beatmapsetId ?? "");
      if (value !== k.val) return false;
    }
    for (const s of seasonTokens) {
      if ((m.season ?? "").toLowerCase() !== s) return false;
    }
    if (textTokens.length === 0) return true;
    const hay = [
      m.title,
      m.title_unicode,
      m.artist,
      m.artist_unicode,
      m.version,
      m.creator,
      m.modGroup,
      m.modPosition,
      `${modBase(m)}${m.modPosition ?? ""}`,
      m.modRawJson?.map((mod) => mod.acronym).join(" "),
      m.comment,
      String(m.beatmapId),
      String(m.beatmapsetId ?? ""),
      m.selectedByUsername,
      m.selectedBy,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return textTokens.every((token) => hay.includes(token));
  });
}

export interface GroupStats {
  count: number;
  testing: number;
  pending: number;
  avgStar: number;
  avgLen: number;
  avgBpm: number;
}

export function groupStats(items: MapSelection[]): GroupStats {
  const avg = (pick: (m: MapSelection) => number | null | undefined): number => {
    const values = items
      .map(pick)
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
  };
  return {
    count: items.length,
    testing: items.filter((m) => !m.approved && m.padding).length,
    pending: items.filter((m) => !m.approved && !m.padding).length,
    avgStar: avg((m) => m.starRating),
    avgLen: avg((m) => m.totalLength),
    avgBpm: avg((m) => m.bpm),
  };
}

export interface GroupStatusStat {
  key: "approved" | "testing" | "pending";
  label: string;
  count: number;
  avgStar: number;
  avgAr: number;
  avgCs: number;
  avgOd: number;
  avgHp: number;
  avgBpm: number;
  avgLen: number;
  avgMaxCombo: number;
}

/** 按审核状态拆分 MOD 组的平均值，供组头悬浮统计使用。 */
export function groupStatusStats(items: MapSelection[]): GroupStatusStat[] {
  const avg = (
    list: MapSelection[],
    pick: (map: MapSelection) => number | null | undefined,
  ): number => {
    const values = list
      .map(pick)
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
  };
  const toStat = (
    key: GroupStatusStat["key"],
    label: string,
    list: MapSelection[],
  ): GroupStatusStat => ({
    key,
    label,
    count: list.length,
    avgStar: avg(list, (map) => map.starRating),
    avgAr: avg(list, (map) => map.ar),
    avgCs: avg(list, (map) => map.cs),
    avgOd: avg(list, (map) => map.od),
    avgHp: avg(list, (map) => map.hp),
    avgBpm: avg(list, (map) => map.bpm),
    avgLen: avg(list, (map) => map.totalLength),
    avgMaxCombo: avg(list, (map) => map.maxCombo),
  });
  return [
    toStat("approved", "已审核", items.filter((map) => map.approved)),
    toStat("testing", "测图中", items.filter((map) => !map.approved && map.padding)),
    toStat("pending", "待审", items.filter((map) => !map.approved && !map.padding)),
  ];
}
