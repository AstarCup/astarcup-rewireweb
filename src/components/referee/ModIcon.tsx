/**
 * mod 元数据 + osu! 官方 mod 图标（ppy/osu-resources 的 Mods 图标，已下载到
 * public/assets/osuModIcons）。原先都在 ModPicker 内部，抽到独立模块后
 * ModBadge 与 ModPicker 共用同一个 ModIcon，不会产生循环依赖。
 */
import modsEntries from "@/data/OsuModsEntries.json";
import { cn } from "@/lib/utils";

export interface OsuModSetting {
  Name: string;
  Type: "number" | "boolean" | "enum";
  Label: string;
  Description?: string;
  Default: number | boolean | string;
  IsInteger?: boolean;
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

export const MODS = modsEntries as unknown as OsuModEntry[];
export const MOD_BY_ACRONYM = new Map(MODS.map((m) => [m.Acronym, m]));

/** 图标是白色字形：浅色底反色成黑，暗色底直接显示 */
export function ModIcon({
  acronym,
  className,
  onColor,
}: {
  acronym: string;
  className?: string;
  /** 背景是彩色/深色时为 true（图标保持白色） */
  onColor?: boolean;
}) {
  const entry = MOD_BY_ACRONYM.get(acronym);
  if (!entry) return null;
  const file = `mod-${entry.Name.toLowerCase().replace(/\s+/g, "-")}.png`;
  return (
    <img
      src={`/assets/osuModIcons/${file}`}
      alt=""
      className={cn(className ?? "h-3.5 w-auto", !onColor && "brightness-0 dark:invert")}
    />
  );
}
