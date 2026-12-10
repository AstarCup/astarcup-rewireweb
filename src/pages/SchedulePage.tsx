import { useMemo, useState } from "react";
import { useFetch } from "@/hooks/useFetch";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { EmptyState } from "@/components/paper/paper";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import MatchupRow from "@/components/shared/MatchupRow";
import { api } from "@/lib/api";
import { cn, wallClockParts } from "@/lib/utils";
import { stageLabelOf } from "@/lib/rooms";
import type { MatchSchedule } from "@/lib/types";

interface ScheduleRow {
  item: MatchSchedule;
  timeText: string;
  links: { label: string; href: string }[];
  winner: 1 | 2 | null;
}

/** 后端把本地墙钟时间按 UTC 序列化（+00:00），这里按 +08:00 墙钟解析，不做时区换算 */
function wallClock(iso?: string | null): string {
  const p = wallClockParts(iso);
  if (p) return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
  // 纯日期（无时间部分）按原样展示
  return iso ? iso.split("T")[0] : "-";
}

/** 赛程所属赛季：自身没标时跟随房间 */
const seasonOf = (s: MatchSchedule) => (s.season ?? s.room?.season ?? "").toLowerCase();

function toRow(item: MatchSchedule): ScheduleRow {
  const room = item.room ?? null;
  const red = item.redScore;
  const blue = item.blueScore;
  const hasScore = red != null && blue != null;
  const links = [
    { label: "room link", href: item.matchLink ?? "" },
    { label: "直播", href: item.streamLink ?? "" },
    { label: "回放", href: item.replayLink ?? "" },
  ].filter((l) => l.href);

  return {
    item,
    timeText: wallClock(room?.matchTime ?? room?.matchDate),
    links,
    winner: hasScore ? (red > blue ? 1 : blue > red ? 2 : null) : null,
  };
}

export default function SchedulePage() {
  const { data, loading, error, load } = useFetch<MatchSchedule[]>(() =>
    api.get<MatchSchedule[]>("/api/schedules"),
  );
  // null = 还没手动选过，默认跟随「最新赛季」
  const [season, setSeason] = useState<string | null>(null);

  const all = useMemo(() => data ?? [], [data]);
  const seasons = useMemo(() => {
    const set = new Set<string>();
    for (const s of all) {
      const se = seasonOf(s);
      if (se) set.add(se);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [all]);

  const activeSeason = season ?? seasons[seasons.length - 1] ?? "all";

  const rows = useMemo(() => {
    const visible = activeSeason === "all" ? all : all.filter((s) => seasonOf(s) === activeSeason);
    return (
      [...visible]
        // 时间倒序：晚的在前、早的在后
        .sort((a, b) => (b.room?.matchTime ?? "").localeCompare(a.room?.matchTime ?? ""))
        .map(toRow)
    );
  }, [all, activeSeason]);

  return (
    <div className="bg-(--pc-paper)">
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
        {loading && <LoadingBlock label="正在加载赛程…" />}
        {error && <ErrorBlock message={error} onRetry={() => void load()} />}

        {!loading && !error && seasons.length > 0 && (
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <FilterTabs
              options={seasons.map((s) => ({ value: s, label: s.toUpperCase() }))}
              value={activeSeason}
              onChange={setSeason}
            />
            <span className="ml-auto text-xs text-(--pc-faint)">共 {rows.length} 场</span>
          </div>
        )}

        {!loading && !error && rows.length === 0 && <EmptyState label="暂无赛程" />}

        {!loading && !error && rows.length > 0 && (
          <div className="overflow-hidden rounded-2xl bg-(--pc-white) shadow-[4px_4px_0px_rgba(0,0,0,0.08)]">
            {rows.map(({ item, timeText, links, winner }, index) => {
              const stage = item.room ? stageLabelOf(item.room) : "—";
              const season = seasonOf(item).toUpperCase();
              const hasScore = item.redScore != null && item.blueScore != null;
              return (
                <article
                  key={item.id}
                  className={cn(
                    "grid gap-5 px-4 py-5 sm:px-6 sm:py-7 md:grid-cols-[150px_minmax(0,1fr)] md:items-center",
                    index > 0 && "border-t border-(--pc-border)/50",
                  )}
                >
                  {/* 左：赛季 / 阶段 / 时间 / 状态 */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-(--pc-faint)">
                      {season || "—"}
                    </span>
                    <span className="font-display text-3xl sm:text-4xl font-black leading-none text-(--pc-ink)">
                      {stage}
                    </span>
                    <span className="font-sans text-sm text-(--pc-slate)">{timeText}</span>
                    <div className="w-fit">
                      <StatusBadge
                        domain="schedule"
                        status={item.status}
                        showUnknown
                        className={
                          item.status === "cancelled"
                            ? "border-pc-primary/40 text-pc-primary"
                            : undefined
                        }
                      />
                    </div>
                  </div>

                  {/* 右：对阵 + 链接 */}
                  <div className="flex flex-col gap-3 sm:gap-4">
                    {/* 移动端：两行紧凑对阵，头像 / 名字 / 比分 三列对齐 */}
                    <MatchupRow item={item} winner={winner} hasScore={hasScore} compact />

                    {/* 桌面端：横排居中对阵 */}
                    <MatchupRow item={item} winner={winner} hasScore={hasScore} />

                    <div className="flex items-center justify-end gap-4">
                      {links.length > 0 ? (
                        links.map((l) => (
                          <a
                            key={l.label}
                            href={l.href}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-bold text-(--pc-slate) underline underline-offset-4 transition-colors hover:text-pc-primary"
                          >
                            {l.label}
                          </a>
                        ))
                      ) : (
                        <span className="text-xs text-(--pc-faint)">—</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
