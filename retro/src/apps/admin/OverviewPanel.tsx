import { ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { fmtInt } from "@/lib/format";
import { useSystem } from "@/lib/system";
import {
  seasonLabel,
  type SeasonMappoolStat,
  type StaffStats,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

/** 赛事设置里的 PP 值可能是字符串，这里统一按原样显示并保留小数。 */
function fmtPp(value: unknown): string {
  const n = Number(value);
  if (value == null || value === "" || !Number.isFinite(n)) return value ? String(value) : "-";
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

function fmtAvg(value: number | null | undefined, digits = 2): string {
  if (value == null || !Number.isFinite(value) || value === 0) return "-";
  return String(Number(value.toFixed(digits)));
}

function fmtDuration(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "-";
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

const METRICS: { key: "totalRegistrations" | "approvedPlayers" | "unapprovedPlayers" | "replayCount"; label: string; tone: string }[] = [
  { key: "totalRegistrations", label: "总报名", tone: "blue" },
  { key: "approvedPlayers", label: "已过审选手", tone: "green" },
  { key: "unapprovedPlayers", label: "没过审选手", tone: "amber" },
  { key: "replayCount", label: "回放数", tone: "cyan" },
];

function StageRow({ row }: { row: SeasonMappoolStat }) {
  const total = row.count + row.testingCount + row.pendingCount;
  return (
    <div className="admin-stage-row">
      <span className="admin-stage-row__label">{row.label}</span>
      <span className="admin-stage-row__count">{fmtInt(total)} 张</span>
      <span className="admin-stage-row__meta">
        <span className="admin-stage-row__ok">已通过 {fmtInt(row.count)}</span>
        <span className="admin-stage-row__test">测图 {fmtInt(row.testingCount)}</span>
        <span className="admin-stage-row__pending">待审 {fmtInt(row.pendingCount)}</span>
      </span>
      <span className="admin-stage-row__stats">
        ★ {fmtAvg(row.avgStarRating)} · AR {fmtAvg(row.avgAr)} · CS {fmtAvg(row.avgCs)} · OD{" "}
        {fmtAvg(row.avgOd)} · HP {fmtAvg(row.avgHp)} · {fmtDuration(row.avgLength)} ·{" "}
        {fmtAvg(row.avgBpm, 0)} BPM
      </span>
    </div>
  );
}

export default function OverviewPanel() {
  const { settings, user, permissions } = useSystem();
  const { data, loading, error, reload } = useApi<StaffStats>("/api/staff/stats");

  if (loading && !data) return <LoadingPane text="正在获取统计…" />;
  if (error && !loading) return <ErrorPane message={error} onRetry={reload} />;
  if (!data) return null;

  const ts = data.tournamentSettings;
  const seasons = Array.from(
    new Set([
      ...Object.keys(data.seasonStats ?? {}),
      ...Object.keys(data.seasonMappoolStats ?? {}),
    ]),
  ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  const cards = [
    { label: "总报名", value: data.totalRegistrations },
    { label: "已通过选手", value: data.approvedPlayers },
    { label: "比赛预约", value: data.totalSchedules },
    { label: "房间数", value: data.matchRooms },
    { label: "回放数", value: data.replayCount },
    { label: "图池赛季", value: data.mappoolSeasons },
  ];

  return (
    <div className="admin-panel">
      <div className="admin-welcome">
        <UserAvatar
          src={user?.avatarUrl}
          size={48}
          alt={user?.username ?? ""}
        />
        <div className="admin-welcome__text">
          <strong>欢迎回来，{user?.username ?? "Staff"}</strong>
          <div className="admin-welcome__badges">
            {permissions?.isadmin && <span className="admin-badge admin-badge--admin">管理员</span>}
            {permissions?.isplayer && <span className="admin-badge admin-badge--player">选手</span>}
          </div>
        </div>
      </div>

      <div className="admin-stat-grid">
        {cards.map((card) => (
          <div key={card.label} className="admin-stat">
            <span>{card.label}</span>
            <strong>{fmtInt(card.value)}</strong>
          </div>
        ))}
      </div>

      <div className="admin-sectionbar">当前设置</div>
      <div className="admin-kv">
        <span>当前赛季：{seasonLabel(settings, ts.currentSeason) || "-"}</span>
        <span>当前阶段：{ts.currentSeasonStage ? ts.currentSeasonStage.toUpperCase() : "-"}</span>
        <span>
          PP 门槛：{fmtPp(ts.minPp)} ~ {fmtPp(ts.maxPp)}
        </span>
        <span>
          报名开放：
          <em className={ts.registrationEnabled ? "admin-flag admin-flag--on" : "admin-flag"}>
            {ts.registrationEnabled ? "开放" : "关闭"}
          </em>
        </span>
        <span>
          图池可见：
          <em className={ts.mappoolVisible ? "admin-flag admin-flag--on" : "admin-flag"}>
            {ts.mappoolVisible ? "可见" : "隐藏"}
          </em>
        </span>
        <span>管理员数量：{fmtInt(ts.adminCount)}</span>
      </div>

      <div className="admin-sectionbar">赛季统计</div>
      {seasons.length === 0 ? (
        <div className="xp-muted">暂无数据</div>
      ) : (
        <div className="admin-season-cards">
          {seasons.map((key) => {
            const stat = data.seasonStats?.[key] ?? {
              totalRegistrations: 0,
              approvedPlayers: 0,
              unapprovedPlayers: 0,
              replayCount: 0,
            };
            const stageRows = data.seasonMappoolStats?.[key] ?? [];
            const totalMappool = stageRows.reduce(
              (acc, row) => acc + row.count + row.testingCount + row.pendingCount,
              0,
            );
            const approvedTotal = stageRows.reduce((acc, row) => acc + row.count, 0);
            const testingTotal = stageRows.reduce((acc, row) => acc + row.testingCount, 0);
            const pendingTotal = stageRows.reduce((acc, row) => acc + row.pendingCount, 0);
            return (
              <section key={key} className="admin-season-card">
                <div className="admin-season-card__head">
                  <span className="admin-season-card__name">
                    {seasonLabel(settings, key) || key}
                  </span>
                  <span className="xp-muted">{key}</span>
                </div>
                <div className="admin-metric-grid">
                  {METRICS.map((metric) => (
                    <div
                      key={metric.key}
                      className={`admin-metric admin-metric--${metric.tone}`}
                    >
                      <span>{metric.label}</span>
                      <strong>{fmtInt(stat[metric.key])}</strong>
                    </div>
                  ))}
                </div>
                <div className="admin-mappool-sum">
                  <span className="admin-mappool-sum__label">总图池</span>
                  <strong>{fmtInt(totalMappool)}</strong>
                  {stageRows.length > 0 && (
                    <>
                      <span className="admin-chip admin-chip--ok">
                        已审核 {fmtInt(approvedTotal)}
                      </span>
                      <span className="admin-chip admin-chip--test">
                        测图中 {fmtInt(testingTotal)}
                      </span>
                      <span className="admin-chip admin-chip--pending">
                        待审核 {fmtInt(pendingTotal)}
                      </span>
                    </>
                  )}
                  <span className="admin-mappool-sum__bar">
                    {stageRows.length > 0 ? (
                      stageRows.map((row) => (
                        <span key={row.category} className="admin-chip">
                          {row.label} {fmtInt(row.count + row.testingCount + row.pendingCount)}
                        </span>
                      ))
                    ) : (
                      <span className="xp-muted">暂无图池</span>
                    )}
                  </span>
                </div>
                {stageRows.length > 0 && (
                  <div className="admin-stage-list">
                    {stageRows.map((row) => (
                      <StageRow key={row.category} row={row} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
