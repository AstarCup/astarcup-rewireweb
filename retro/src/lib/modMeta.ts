import modsEntries from "@/data/OsuModsEntries.json";
import { assetUrl } from "@/lib/assetUrl";

export interface OsuModSetting {
  Name: string;
  Type: "number" | "boolean" | "enum";
  Label: string;
  Description?: string;
  Default?: number | boolean | string | null;
  IsInteger?: boolean | null;
  DefaultPrecision?: number | null;
  EnumValues?: string[] | null;
}

export interface OsuModEntry {
  Acronym: string;
  Name: string;
  Description: string;
  Type: string;
  Settings?: OsuModSetting[] | null;
}

/** osu! MOD 定义（来源 OsuModsEntries.json） */
export const MODS = modsEntries as unknown as OsuModEntry[];
export const MOD_BY_ACRONYM = new Map(
  MODS.map((mod) => [mod.Acronym.toUpperCase(), mod]),
);

/** 按 MOD 缩写生成图标文件名（图标已放在 public/mod-icons） */
export function modIconUrl(acronym: string): string | null {
  const entry = MOD_BY_ACRONYM.get(acronym.toUpperCase());
  if (!entry) return null;
  return assetUrl(`mod-icons/mod-${entry.Name.toLowerCase().replace(/\s+/g, "-")}.png`);
}

/** 某 MOD 的默认参数（DA 这类 Default 为 null 的字段不填） */
export function defaultModSettings(entry: OsuModEntry): Record<string, unknown> | undefined {
  const settings = entry.Settings ?? [];
  if (settings.length === 0) return undefined;
  const values: Record<string, unknown> = {};
  for (const setting of settings) {
    if (setting.Default !== null && setting.Default !== undefined) {
      values[setting.Name] = setting.Default;
    }
  }
  return Object.keys(values).length > 0 ? values : undefined;
}

/** MOD 按游戏内类别分组展示的顺序 */
export const MOD_GROUP_ORDER = [
  "DifficultyReduction",
  "DifficultyIncrease",
  "Conversion",
  "Automation",
  "Fun",
  "System",
];

export const MOD_GROUP_LABEL: Record<string, string> = {
  DifficultyReduction: "减难",
  DifficultyIncrease: "增难",
  Conversion: "转换",
  Automation: "自动",
  Fun: "娱乐",
  System: "系统",
};
