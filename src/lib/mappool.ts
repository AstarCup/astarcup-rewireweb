/**
 * 公开图池（MapSelection）→ 裁判房间 playlist 的 mod 配置。
 * modRawJson 为 osu! 标准 mod 数组，直接作为 required mods。
 */
import type { MapSelection } from "@/lib/types";
import { expandModsText, type RefMod } from "@/lib/ref";
import { site } from "@/lib/site";
import { getDifficultyColor } from "@/lib/difficultyColor";
import { CATEGORY_LABEL, MODS_ORDER } from "@/lib/types";
import { MOD_DISPLAY, modBase } from "@/lib/mods";
import { fmtMmss } from "@/lib/utils";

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

// ============ 图池展示公共 helper（原先在公开页 / 后台 / 裁判面板各复制一份） ============

export function starColor(stars: number | null | undefined): string {
  return getDifficultyColor(stars ?? 0);
}

/** 谱面时长 mm:ss */
export function fmtLength(seconds: number | null | undefined): string {
  return fmtMmss(seconds);
}

export function osuLink(m: MapSelection): string {
  return m.url ?? site.urls.osuBeatmap(m.beatmapId);
}

export function sayobotDownloadUrl(m: MapSelection): string {
  return site.urls.sayobot(m.beatmapsetId ?? m.beatmapId);
}

/** 按 MOD 分组，组内按 MOD 位 / 选图时间排序 */
export function groupMaps(list: MapSelection[]): { mod: string; items: MapSelection[] }[] {
  const map = new Map<string, MapSelection[]>();
  for (const m of list) {
    const key = modBase(m);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(m);
  }
  const order = MODS_ORDER as readonly string[];
  const keys = Array.from(map.keys()).sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  });
  return keys.map((mod) => ({
    mod,
    items: map
      .get(mod)!
      .slice()
      .sort((a, b) => {
        const pa = Number(a.modPosition ?? 0);
        const pb = Number(b.modPosition ?? 0);
        if (pa !== pb) return pa - pb;
        return (a.selectedAt ?? a.createdAt ?? "").localeCompare(b.selectedAt ?? b.createdAt ?? "");
      }),
  }));
}

/** MOD 筛选下拉选项（两种文案风格：后台“HD 3 张”/ 回放“Hidden (3)”） */
export function modFilterOptions(
  maps: MapSelection[],
  style: "count" | "display" = "count",
): { key: string; label: string }[] {
  const counts = new Map<string, number>();
  for (const m of maps) {
    const k = modBase(m);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const perMod =
    style === "count"
      ? (MODS_ORDER as readonly string[]).map((k) => ({ key: k, label: `${k} ${counts.get(k) ?? 0} 张` }))
      : Array.from(counts.entries()).map(([k, n]) => ({
          key: k,
          label: `${MOD_DISPLAY[k] ?? k} (${n})`,
        }));
  return [{ key: "全部", label: `全部 (${maps.length})` }, ...perMod];
}

/** MOD 标签：`HD1` / `NM` / `HD+HR1` */
export function modLabel(map: Pick<MapSelection, "modGroup" | "modPosition">): string {
  const group = (map.modGroup ?? "NM").toUpperCase() || "NM";
  const pos = Number(map.modPosition ?? 0);
  return pos > 0 ? `${group}${pos}` : group;
}

/** 图池打包文件名：mappool_s1_qua.zip */
export function mappoolZipName(season: string, category: string): string {
  const s = (season || "all").toLowerCase();
  const c = (CATEGORY_LABEL[category] ?? (category || "all")).toLowerCase();
  return `mappool_${s}_${c}.zip`;
}
