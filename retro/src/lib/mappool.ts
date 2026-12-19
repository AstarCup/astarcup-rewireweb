import { getDifficultyColor } from "@/lib/difficultyColor";
import { MOD_DISPLAY, modBase } from "@/lib/mods";
import { MODS_ORDER, type MapSelection } from "@/lib/types";

/** 难度星数颜色（与图池页一致） */
export function starColor(stars: number | null | undefined): string {
  return getDifficultyColor(stars ?? 0);
}

/** 谱面时长 mm:ss */
export function fmtLength(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return "-";
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** 按 MOD 分组，组内按 MOD 位 / 选图时间排序 */
export function groupMaps(list: MapSelection[]): { mod: string; items: MapSelection[] }[] {
  const map = new Map<string, MapSelection[]>();
  for (const m of list) {
    const key = modBase(m);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(m);
  }
  const order = MODS_ORDER;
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
      ? MODS_ORDER.map((k) => ({ key: k, label: `${k} ${counts.get(k) ?? 0} 张` }))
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
