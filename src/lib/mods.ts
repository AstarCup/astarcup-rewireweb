import type { MapSelection, RawMod } from "@/lib/types";
import modsEntries from "@/data/OsuModsEntries.json";

/** 每个 mod 的默认参数（与 referee ModPicker 的 defaultSettings 一致） */
const MOD_DEFAULTS = new Map<string, Record<string, unknown>>(
  (
    modsEntries as unknown as {
      Acronym: string;
      Settings?: { Name: string; Default: unknown }[] | null;
    }[]
  ).map((e) => [
    e.Acronym,
    Object.fromEntries((e.Settings ?? []).map((s) => [s.Name, s.Default])),
  ]),
);

/** Mod 主色（与 Paper Craft 主题一致） */
export const MOD_COLORS: Record<string, string> = {
  NM: "#6b7fb5",
  HD: "#f5c040",
  HR: "#e85d75",
  DT: "#a78bfa",
  FM: "#5cb8a5",
  LZ: "#ec6ba8",
  TB: "#2d2d2d",
};

/** Mod 显示名 */
export const MOD_DISPLAY: Record<string, string> = {
  NM: "No Mod",
  HD: "Hidden",
  HR: "Hard Rock",
  DT: "Double Time",
  FM: "Free Mod",
  LZ: "Lazer Mod",
  TB: "Tiebreaker",
};

/** 取选图的主 Mod（如 "HD+HR" -> "HD"），默认 NM。 */
export function modBase(m: MapSelection): string {
  return (m.modGroup ?? "NM").split("+")[0].toUpperCase() || "NM";
}

/**
 * 由 mod 组构造 osu! 标准 mod 数组，参数取 OsuModsEntries.json 的默认值。
 * LZ 的实际 lazer mod 完全由 MOD选择器指定，这里不预置。
 */
export function buildModRawJson(group: string): RawMod[] {
  const arr: RawMod[] = [];
  for (const part of (group ?? "").split("+")) {
    const token = part.trim().toUpperCase();
    if (!token || token === "NM" || token === "TB" || token === "FM" || token === "LZ") continue;
    const settings = MOD_DEFAULTS.get(token) ?? {};
    arr.push({
      acronym: token,
      ...(Object.keys(settings).length ? { settings } : {}),
    });
  }
  return arr;
}

/**
 * 用 modRawJson 生成简洁的 mod 文本（支持多 mod）。
 * 有自定义参数的 mod 用括号包起来，如 `DT(1.3)` / `DA(10,10)`。
 * null / false / 空串视为未改动的默认值，不显示。
 */
export function modRawText(map: MapSelection): string {
  return formatMods(map.modRawJson, "values");
}

type ModLike = { acronym?: string | null; settings?: Record<string, unknown> | null };

const stringifySetting = (v: unknown) => (typeof v === "object" ? JSON.stringify(v) : String(v));

/** mod 设置 → `k=v k=v`（裁判面板用） */
export function modSettingEntries(m: ModLike): string {
  return Object.entries(m.settings ?? {})
    .map(([k, v]) => `${k}=${stringifySetting(v)}`)
    .join(" ");
}

/**
 * mod 数组的统一文本序列化：
 * - acronyms：`HD DT`（裁判面板 modsText）
 * - settings：`DT(speed_change=1.3)`（带设置名）
 * - values：`DT(1.3)`（图池卡片 modRawText，省略设置名）
 */
export function formatMods(
  mods: ModLike[] | null | undefined,
  style: "acronyms" | "settings" | "values" = "acronyms",
): string {
  if (!Array.isArray(mods)) return "";
  return mods
    .map((m) => {
      const acronym = (m.acronym ?? "").toUpperCase();
      if (!acronym) return "";
      if (style === "acronyms") return acronym;
      const entries = Object.entries(m.settings ?? {}).filter(
        ([, v]) => v != null && v !== "" && v !== false,
      );
      if (!entries.length) return acronym;
      const text =
        style === "settings"
          ? entries.map(([k, v]) => `${k}=${stringifySetting(v)}`).join(" ")
          : entries.map(([, v]) => stringifySetting(v)).join(",");
      return `${acronym}(${text})`;
    })
    .filter(Boolean)
    .join(" ");
}

/** Mod 徽章浅色底上使用的深色字（固定值，避免暗色主题下 --pc-ink 变亮后与亮底撞色） */
const MOD_DARK_TEXT = "#2d2d2d";

/** WCAG 相对亮度（0 = 黑，1 = 白） */
function relativeLuminance(hex: string): number {
  const raw = hex.replace("#", "");
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  if (!/^[0-9a-f]{6}$/i.test(full)) return 0;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Mod 色块上的文字色：浅色底（如 HD 的黄色）用深色字，其余用白字。
 * 白字在 #f5c040 上对比度仅 1.68，几乎不可读，所以按亮度自动切换。
 */
export function modFg(color: string): string {
  return relativeLuminance(color) > 0.5 ? MOD_DARK_TEXT : "#ffffff";
}

/** Mod 徽章样式：模块底色 + 可读文字色（全局统一，禁止各处再写死 text-white） */
export function modBadgeStyle(color?: string | null): {
  backgroundColor: string;
  color: string;
} {
  const bg = color || "#666";
  return { backgroundColor: bg, color: modFg(bg) };
}

/**
 * 没有底色的 mod 文字（纸面直接上色，如表格里的 HD1 / TB1）：
 * 过亮（HD 黄）和过暗（TB 近黑）的 mod 色都与主题文字色混合 ——
 * 亮色主题下分别是暗黄 / 深灰，暗色主题下自动变成浅黄 / 浅灰，两种主题都可读。
 */
export function modTextOnPaper(color: string): string {
  const l = relativeLuminance(color);
  return l > 0.5 || l < 0.1 ? `color-mix(in srgb, ${color} 55%, var(--pc-ink))` : color;
}
