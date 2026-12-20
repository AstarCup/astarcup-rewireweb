import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useFetch } from "@/hooks/useFetch";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { EmptyState, PageHeader } from "@/components/paper/paper";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { StatusBadge } from "@/components/ui/StatusBadge";
import MatchupRow from "@/components/shared/MatchupRow";
import { api } from "@/lib/api";
import { wallClockParts } from "@/lib/utils";
import { stageLabelOf } from "@/lib/rooms";
import type { MatchSchedule } from "@/lib/types";

interface ScheduleRow {
  item: MatchSchedule;
  timeText: string;
  links: { label: string; href: string }[];
  winner: 1 | 2 | null;
}

const SCHEDULE_ACCENTS = [
  "var(--pc-teal)",
  "var(--pc-yellow)",
  "var(--pc-blue)",
  "var(--pc-primary)",
] as const;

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
      <PageHeader title="赛程与对阵" tag="SCHEDULE / 赛程" accent="var(--pc-teal)" />
      <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
        {loading && <LoadingBlock label="正在加载赛程…" />}
        {error && <ErrorBlock message={error} onRetry={() => void load()} />}

        {!loading && !error && seasons.length > 0 && (
          <div className="paper-toolbar mb-6 flex flex-wrap items-center gap-2 p-2.5">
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
          <div className="space-y-5">
            {rows.map(({ item, timeText, links, winner }, index) => {
              const stage = item.room ? stageLabelOf(item.room) : "—";
              const season = seasonOf(item).toUpperCase();
              const hasScore = item.redScore != null && item.blueScore != null;
              const accent = SCHEDULE_ACCENTS[index % SCHEDULE_ACCENTS.length];
              return (
                <article
                  key={item.id}
                  className="paper-ticket paper-ticket--lift reveal-on-scroll group relative"
                  style={
                    {
                      "--paper-accent": accent,
                      "--paper-tilt": index % 2 === 0 ? "-0.18deg" : "0.18deg",
                    } as CSSProperties
                  }
                >
                  <div className="flex flex-col md:flex-row">
                    {/* 左：票根存根 —— 赛季 / 阶段 / 时间 / 状态 */}
                    <div className="relative flex shrink-0 items-center justify-between gap-3 border-b-2 border-dashed border-(--pc-border) px-4 py-4 sm:px-5 md:w-44 md:flex-col md:items-start md:justify-center md:border-r-2 md:border-b-0 md:py-5">
                      <div>
                        <span className="text-[10px] font-black tracking-[0.18em] text-(--pc-faint) uppercase">
                          {season || "—"}
                        </span>
                        <div
                          className="font-display text-4xl leading-none font-black transition-transform duration-200 group-hover:-rotate-2 md:text-5xl"
                          style={{ color: accent }}
                        >
                          {stage}
                        </div>
                        <time className="mt-1.5 block font-sans text-xs text-(--pc-slate)">
                          {timeText}
                        </time>
                      </div>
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
                      <span
                        aria-hidden
                        className="paper-ticket__notch paper-ticket__notch--right top-1/2 hidden md:block"
                      />
                    </div>

                    {/* 右：对阵 + 链接 */}
                    <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:gap-4 sm:p-5">
                      {/* 移动端：两行紧凑对阵，头像 / 名字 / 比分 三列对齐 */}
                      <MatchupRow item={item} winner={winner} hasScore={hasScore} compact />

                      {/* 桌面端：横排居中对阵 */}
                      <MatchupRow item={item} winner={winner} hasScore={hasScore} />

                      <div className="flex items-center justify-end gap-2">
                        {links.length > 0 ? (
                          links.map((l) => (
                            <a
                              key={l.label}
                              href={l.href}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-[4px_4px_10px_4px] border-2 border-(--pc-border) bg-(--pc-white) px-2.5 py-1 text-[11px] font-bold text-(--pc-slate) shadow-[2px_2px_0_rgba(45,45,45,0.06)] transition-colors hover:border-pc-primary hover:text-pc-primary"
                            >
                              {l.label}
                            </a>
                          ))
                        ) : (
                          <span className="text-xs text-(--pc-faint)">—</span>
                        )}
                      </div>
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
