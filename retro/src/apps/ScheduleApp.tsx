import { useMemo, useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { EmptyPane, ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { fmtDateTime } from "@/lib/format";
import { stageLabelOf } from "@/lib/roomStage";
import { site } from "@/lib/site";
import {
  SCHEDULE_STATUS_LABEL,
  type MatchSchedule,
  type Settings,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useSystem } from "@/lib/system";

/** 房间所属赛季：自身没标时跟随房间 */
function seasonOf(item: MatchSchedule): string {
  return (item.season ?? item.room?.season ?? "").toLowerCase();
}

function seasonName(settings: Settings | null, id: string): string {
  const s = settings?.seasons?.[id];
  return (s && s.name) || id.toUpperCase();
}

function externalLinks(item: MatchSchedule): { label: string; href: string }[] {
  return [
    { label: "房间", href: item.matchLink ?? "" },
    { label: "直播", href: item.streamLink ?? "" },
    { label: "回放", href: item.replayLink ?? "" },
  ].filter((l) => l.href);
}

export default function ScheduleApp() {
  const { settings } = useSystem();
  const { data, loading, error, reload } = useApi<MatchSchedule[]>("/api/schedules");
  // null = 还没手动选过，默认跟随「最新赛季」
  const [season, setSeason] = useState<string | null>(null);

  const all = useMemo(() => data ?? [], [data]);
  const seasons = useMemo(() => {
    const set = new Set<string>();
    for (const row of all) {
      const s = seasonOf(row);
      if (s) set.add(s);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [all]);

  const activeSeason = season ?? seasons[seasons.length - 1] ?? "all";
  const rows = useMemo(() => {
    const visible =
      activeSeason === "all" ? all : all.filter((s) => seasonOf(s) === activeSeason);
    return [...visible].sort((a, b) =>
      (b.room?.matchTime ?? b.room?.matchDate ?? "").localeCompare(
        a.room?.matchTime ?? a.room?.matchDate ?? "",
      ),
    );
  }, [all, activeSeason]);

  return (
    <div className="app schedule-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="schedule" size={16} />
          比赛赛程
        </span>
        <span className="app-toolbar__spacer" />
        <span className="app-toolbar__count">共 {rows.length} 场</span>
        <label className="xp-field-inline">
          赛季：
          <select
            className="xp-select"
            value={activeSeason}
            onChange={(e) => setSeason(e.target.value)}
            disabled={seasons.length === 0}
          >
            <option value="all">全部赛季</option>
            {seasons.map((s) => (
              <option key={s} value={s}>
                {seasonName(settings, s)}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="xp-btn xp-btn--small" onClick={reload}>
          刷新
        </button>
      </div>
      <div className="app-scroll">
        {loading && !data && <LoadingPane text="正在获取赛程…" />}
        {error && !loading && <ErrorPane message={error} onRetry={reload} />}
        {!loading && !error && rows.length === 0 && <EmptyPane text="该赛季暂无赛程" />}
        {rows.length > 0 && (
          <table className="xp-table schedule-table">
            <thead>
              <tr>
                <th>时间</th>
                <th>赛季</th>
                <th>阶段</th>
                <th>红方</th>
                <th>蓝方</th>
                <th className="xp-table__num">比分</th>
                <th>状态</th>
                <th>链接</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const redWin =
                  row.redScore != null && row.blueScore != null && row.redScore > row.blueScore;
                const blueWin =
                  row.redScore != null && row.blueScore != null && row.blueScore > row.redScore;
                const links = externalLinks(row);
                const season = seasonOf(row);
                const name1 = row.player1Username || `#${row.player1OsuId ?? "-"}`;
                const name2 = row.player2Username || `#${row.player2OsuId ?? "-"}`;
                return (
                  <tr key={row.id}>
                    <td className="xp-nowrap">
                      {fmtDateTime(row.room?.matchTime ?? row.room?.matchDate)}
                    </td>
                    <td className="xp-nowrap">{seasonName(settings, season) || "—"}</td>
                    <td className="xp-nowrap">
                      {row.room ? stageLabelOf(row.room) : "—"}
                    </td>
                    <td>
                      <div
                        className={`schedule-player schedule-player--red${
                          redWin ? " is-winner" : ""
                        }`}
                      >
                        <UserAvatar
                          src={
                            row.player1OsuId
                              ? site.urls.osuAvatar(row.player1OsuId)
                              : null
                          }
                          size={22}
                          alt={name1}
                        />
                        <span className="schedule-player__name">{name1}</span>
                        {redWin && <span className="schedule-win">WIN</span>}
                      </div>
                    </td>
                    <td>
                      <div
                        className={`schedule-player schedule-player--blue${
                          blueWin ? " is-winner" : ""
                        }`}
                      >
                        <UserAvatar
                          src={
                            row.player2OsuId
                              ? site.urls.osuAvatar(row.player2OsuId)
                              : null
                          }
                          size={22}
                          alt={name2}
                        />
                        <span className="schedule-player__name">{name2}</span>
                        {blueWin && <span className="schedule-win">WIN</span>}
                      </div>
                    </td>
                    <td className="xp-table__num xp-nowrap">
                      <span className={redWin ? "schedule-table__winner" : undefined}>
                        {row.redScore ?? "-"}
                      </span>
                      <span className="xp-muted"> : </span>
                      <span className={blueWin ? "schedule-table__winner" : undefined}>
                        {row.blueScore ?? "-"}
                      </span>
                    </td>
                    <td className="xp-nowrap">
                      <span className={`schedule-status schedule-status--${row.status}`}>
                        {SCHEDULE_STATUS_LABEL[row.status] ?? (row.status || "未知")}
                      </span>
                    </td>
                    <td className="xp-nowrap">
                      {links.length === 0 ? (
                        <span className="xp-muted">—</span>
                      ) : (
                        links.map((l) => (
                          <a
                            key={l.label}
                            className="xp-link"
                            href={l.href}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {l.label}
                          </a>
                        ))
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
