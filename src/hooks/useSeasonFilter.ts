import { useMemo, useState } from "react";
import { useCurrentSeason, useSeasonOptions } from "@/lib/seasons";

export const ALL_SEASONS = "全部";

/** 后台表格共用的赛季筛选：选项合并系统设置与数据，默认当前赛季 */
export function useSeasonFilter<T>(
  items: readonly T[] | null | undefined,
  getSeason: (item: T) => string | null | undefined,
) {
  const current = useCurrentSeason();
  const options = useSeasonOptions((items ?? []).map(getSeason));
  const [season, setSeason] = useState<string>(ALL_SEASONS);

  const filtered = useMemo(() => {
    if (!items) return [];
    if (season === ALL_SEASONS) return [...items];
    return items.filter((item) => (getSeason(item) ?? "").toLowerCase() === season.toLowerCase());
  }, [items, season, getSeason]);

  return { season, setSeason, options, filtered, current, all: ALL_SEASONS };
}
