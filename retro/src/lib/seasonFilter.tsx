import { useEffect, useMemo, useState } from "react";
import { useSystem } from "@/lib/system";
import { seasonOptions } from "@/lib/types";

export const ALL_SEASONS = "all";

export interface SeasonOption {
  value: string;
  label: string;
  status?: string;
}

/**
 * 后台表格共用的赛季筛选：选项 = 设置里的赛季 + 数据中出现过的赛季，
 * 默认跟随当前赛季，用户手动切换后保留其选择。
 */
export function useSeasonFilter<T>(
  items: readonly T[] | null | undefined,
  getSeason: (item: T) => string | null | undefined,
  extraSeen?: readonly (string | null | undefined)[],
) {
  const { settings } = useSystem();
  const currentSeason = useMemo(() => {
    const cur = (settings?.current_season ?? "").trim().toLowerCase();
    if (cur) return cur;
    return (settings?.availableSeasons?.[0]?.value ?? "").trim().toLowerCase();
  }, [settings]);
  const [season, setSeason] = useState<string>(ALL_SEASONS);
  const [picked, setPicked] = useState(false);

  useEffect(() => {
    if (!picked && currentSeason) setSeason(currentSeason);
  }, [currentSeason, picked]);

  const options = useMemo(() => {
    const seen = items ? items.map(getSeason) : [];
    return seasonOptions(settings, [...seen, ...(extraSeen ?? [])], true);
  }, [settings, items, getSeason, extraSeen]);

  const filtered = useMemo(() => {
    if (!items) return [];
    if (season === ALL_SEASONS) return [...items];
    return items.filter((item) => (getSeason(item) ?? "").trim().toLowerCase() === season);
  }, [items, season, getSeason]);

  const changeSeason = (value: string) => {
    setPicked(true);
    setSeason(value === ALL_SEASONS ? ALL_SEASONS : value.toLowerCase());
  };

  return {
    season,
    setSeason: changeSeason,
    options,
    filtered,
    all: ALL_SEASONS,
    currentSeason,
  };
}

export function SeasonFilter({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (value: string) => void;
  options: readonly SeasonOption[];
}) {
  return (
    <select
      className="xp-select"
      value={value}
      aria-label="按赛季筛选"
      onChange={(event) => onChange(event.target.value)}
    >
      <option value={ALL_SEASONS}>全部赛季</option>
      {options.map((option) => (
        <option key={option.value} value={option.value.toLowerCase()}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
