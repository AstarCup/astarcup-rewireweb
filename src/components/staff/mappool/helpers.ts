import { fmt } from "@/lib/utils";

/** 图池展示 helper 统一走 lib/mappool（这里保留旧 import 路径，避免各文件各写一份） */
export {
  groupMaps,
  starColor,
  fmtLength,
  osuLink as osuMapUrl,
  sayobotDownloadUrl as sayobotUrl,
} from "@/lib/mappool";

/** 选图表单里的 8 个数值字段（字符串，空串表示未填） */
export const STAT_FORM_KEYS = ["star", "ar", "cs", "od", "hp", "bpm", "length", "maxCombo"] as const;
export type StatFormKey = (typeof STAT_FORM_KEYS)[number];
export type StatForm = Record<StatFormKey, string>;

/** 空表单工厂：每次调用返回全新对象，避免多个弹窗共享同一引用 */
export function emptyStatForm(): StatForm {
  return { star: "", ar: "", cs: "", od: "", hp: "", bpm: "", length: "", maxCombo: "" };
}

/** 兼容旧代码的常量形式（只作为模板读取，写入请用 emptyStatForm()） */
export const EMPTY_STAT_FORM: StatForm = emptyStatForm();

type StatSource = object | null | undefined;

/**
 * 从谱面信息 / 已选图 / mod-stats 接口结果生成表单值。
 * 同时接受下划线（star_rating / total_length）与驼峰（starRating / totalLength）字段。
 */
export function toStatForm(src: StatSource): StatForm {
  const record = (src ?? {}) as Record<string, unknown>;
  const pick = (...keys: string[]): unknown => {
    for (const key of keys) {
      const v = record[key];
      if (v != null && v !== "") return v;
    }
    return null;
  };
  const rounded = (v: unknown, digits: number) =>
    v == null ? "" : fmt(typeof v === "number" ? v : Number(v), digits);
  return {
    star: rounded(pick("starRating", "star_rating", "star"), 2),
    ar: rounded(pick("ar"), 2),
    cs: rounded(pick("cs"), 2),
    od: rounded(pick("od"), 2),
    hp: rounded(pick("hp"), 2),
    bpm: rounded(pick("bpm"), 2),
    length: rounded(pick("totalLength", "total_length", "length"), 0),
    maxCombo: rounded(pick("maxCombo", "max_combo"), 0),
  };
}

/** 表单值 → moddedStats / PATCH 用的数值对象（空串 → undefined / null） */
export function statFormValues(form: StatForm, empty: undefined | null) {
  const num = (v: string) => (v.trim() === "" ? empty : Number(v));
  return {
    ar: num(form.ar),
    cs: num(form.cs),
    od: num(form.od),
    hp: num(form.hp),
    bpm: num(form.bpm),
    totalLength: num(form.length),
    maxCombo: num(form.maxCombo),
    starRating: num(form.star),
  };
}
