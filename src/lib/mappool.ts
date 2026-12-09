/**
 * 公开图池（MapSelection）→ 裁判房间 playlist 的 mod 配置。
 * modRawJson 为 osu! 标准 mod 数组，直接作为 required mods。
 */
import type { MapSelection } from "@/lib/types";
import { expandModsText, type RefMod } from "@/lib/ref";
import { site } from "@/lib/site";

/** 直接从图池条目推导 required / allowed mod */
export function poolMapMods(map: MapSelection): { required: RefMod[]; allowed: RefMod[] } {
  const group = (map.modGroup ?? "NM").toUpperCase();
  const freeMod = group.split("+").some((s) => s.trim() === "FM");
  const allowed = freeMod ? expandModsText("FM", 0).allowed : [];
  const raw = map.modRawJson;
  return {
    required: Array.isArray(raw)
      ? raw
          .filter((m): m is RefMod => !!m && typeof m.acronym === "string" && m.acronym.length > 0)
          .map((m) => ({
            acronym: m.acronym.toUpperCase(),
            ...(m.settings ? { settings: m.settings } : {}),
          }))
      : [],
    allowed,
  };
}

/** Beatmapset id usable for /api/beatmaps/download (custom/original maps excluded). */
export function mapFileSid(m: MapSelection): number | null {
  return m.beatmapsetId != null && m.beatmapsetId > 0 ? m.beatmapsetId : null;
}

/** 谱面文件名（zip 打包用，过滤非法字符） */
export function mapFileName(m: MapSelection): string {
  const base = [m.artist, m.title, `[${m.version}]`].filter(Boolean).join(" - ");
  return (base.replace(/[\\/:*?"<>|]/g, "_") || `map_${m.beatmapId}`) + ".osz";
}

/** 生成 OPP 深链：opp://mappool/{tournament}?season=..&category=.. */
export function oppPoolLink(season: string, category: string): string {
  const params = new URLSearchParams();
  params.set("season", season);
  if (category && category !== "全部") params.set("category", category);
  const qs = params.toString();
  return `${site.opp.scheme}://mappool/${site.opp.tournament}${qs ? `?${qs}` : ""}`;
}
