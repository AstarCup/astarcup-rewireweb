import type { LucideIcon } from "lucide-react";
import {
  BadgeCheck,
  CalendarClock,
  ClipboardList,
  DoorOpen,
  Eye,
  Flag,
  Gauge,
  Globe,
  History,
  MapPin,
  UserCog,
  UserX,
} from "lucide-react";
import { useFetch } from "@/hooks/useFetch";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { api } from "@/lib/api";
import { useApp } from "@/lib/app-context";
import { EmptyHint } from "@/components/staff/EmptyHint";
import UserAvatar from "@/components/UserAvatar";
import { fmt, fmtInt, fmtRank } from "@/lib/utils";
import { seasonLabel } from "@/lib/types";
import type { StaffStats, SeasonPlayerStat } from "@/lib/types";

type StampTone = "rose" | "teal" | "yellow" | "blue";

const SEASON_METRICS: {
  key: keyof SeasonPlayerStat;
  label: string;
  tone: StampTone;
  Icon: LucideIcon;
}[] = [
  { key: "totalRegistrations", label: "总报名", tone: "rose", Icon: ClipboardList },
  { key: "approvedPlayers", label: "已过审选手", tone: "teal", Icon: BadgeCheck },
  { key: "unapprovedPlayers", label: "没过审选手", tone: "yellow", Icon: UserX },
  { key: "replayCount", label: "回放数", tone: "blue", Icon: History },
];

function IssueHead({ no, title }: { no: string; title: string }) {
  return (
    <header className="staff-issue-head">
      <span className="staff-issue-head__no" aria-hidden="true">
        {no}
      </span>
      <div className="staff-issue-head__copy">
        <h2 className="staff-issue-head__title">{title}</h2>
      </div>
      <span className="staff-issue-head__rule" aria-hidden="true" />
    </header>
  );
}

export default function OverviewManagement() {
  const { user, permissions, settings } = useApp();
  const { data, loading, error, load } = useFetch<StaffStats>(() => api.get("/api/staff/stats"));

  if (loading) return <LoadingBlock label="加载统计中…" />;
  if (error || !data) return <ErrorBlock message={error || "没有数据"} onRetry={load} />;

  const stats = data;
  const seasonKeys = Object.keys(stats.seasonStats ?? {}).sort((a, b) =>
    a.localeCompare(b, undefined, { numeric: true }),
  );
  const ts = stats.tournamentSettings;
  const username = user?.username ?? "Staff";
  const cover = user?.cover?.customUrl || user?.cover?.url || null;

  const settingFields: {
    label: string;
    Icon: LucideIcon;
    tone: StampTone;
    value: string;
    status?: boolean;
  }[] = [
    {
      label: "当前赛季",
      Icon: CalendarClock,
      tone: "rose",
      value: seasonLabel(settings, ts.currentSeason) || "-",
    },
    {
      label: "当前阶段",
      Icon: Flag,
      tone: "blue",
      value: ts.currentSeasonStage || "-",
    },
    {
      label: "PP 门槛",
      Icon: Gauge,
      tone: "yellow",
      value: `${fmt(ts.minPp)} ~ ${fmt(ts.maxPp)}`,
    },
    {
      label: "管理员数量",
      Icon: UserCog,
      tone: "teal",
      value: fmtInt(ts.adminCount),
    },
    {
      label: "报名开放",
      Icon: DoorOpen,
      tone: "teal",
      value: ts.registrationEnabled ? "开放" : "关闭",
      status: ts.registrationEnabled,
    },
    {
      label: "图池可见",
      Icon: Eye,
      tone: "blue",
      value: ts.mappoolVisible ? "可见" : "隐藏",
      status: ts.mappoolVisible,
    },
  ];

  return (
    <div className="staff-overview">
      {/* 工作人员卡片 */}
      <section className="staff-cover paper-texture" aria-labelledby="staff-cover-title">
        <div className="staff-cover__copy">
          <span className="staff-cover__eyebrow">AstarCup · 工作人员</span>
          <h2 id="staff-cover-title" className="staff-cover__title">
            <span className="staff-cover__hello">欢迎回来，</span>
            {username}
          </h2>
          <div className="staff-cover__roles">
            {permissions?.isadmin && <span className="staff-cover__role">管理员</span>}
            {permissions?.isplayer && (
              <span className="staff-cover__role staff-cover__role--player">选手</span>
            )}
            {user?.osuId && <span className="staff-cover__serial">ID {user.osuId}</span>}
          </div>
          {(user?.pp != null || user?.globalRank != null || user?.countryRank != null) && (
            <dl className="staff-cover__stats">
              <div className="staff-cover__stat">
                <dt>
                  <span className="staff-cover__stat-dot" aria-hidden="true" />
                  PP
                </dt>
                <dd>{user?.pp != null ? fmtInt(user.pp) : "—"}</dd>
              </div>
              <div className="staff-cover__stat">
                <dt>
                  <Globe className="h-3 w-3" aria-hidden="true" />
                  世界
                </dt>
                <dd>{user?.globalRank != null ? fmtRank(user.globalRank) : "—"}</dd>
              </div>
              <div className="staff-cover__stat">
                <dt>
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  地区
                </dt>
                <dd>{user?.countryRank != null ? fmtRank(user.countryRank) : "—"}</dd>
              </div>
            </dl>
          )}
        </div>

        <div className="staff-cover__stamp-area" aria-hidden="true">
          <div className="stamp-button staff-id-stamp staff-tone-yellow">
            <span className="staff-id-stamp__brand">AstarCup</span>
            <div className="staff-id-stamp__art">
              {cover && (
                <img
                  src={cover}
                  alt=""
                  className="staff-id-stamp__cover"
                  loading="eager"
                  decoding="async"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
            </div>
            <span className="staff-id-stamp__avatar-wrap">
              <UserAvatar
                username={user?.username}
                avatarUrl={user?.avatarUrl}
                osuId={user?.osuId}
                className="staff-id-stamp__avatar"
                fallbackClassName="bg-pc-yellow/40 text-xl font-black text-(--pc-on-light)"
                uppercase
              />
            </span>
            <span className="staff-id-stamp__role">
              {permissions?.isadmin ? "管理员" : "工作人员"}
            </span>
          </div>
        </div>
      </section>

      {/* 赛事设置：六枚邮票式信息格 */}
      <section className="staff-block">
        <IssueHead no="01" title="赛事设置" />
        <div className="staff-settings-sheet paper-texture">
          <div className="staff-settings-grid">
            {settingFields.map((field, index) => (
              <div
                key={field.label}
                className={`stamp-button staff-specimen staff-tone-${field.tone}`}
                data-on={field.status === undefined ? undefined : String(field.status)}
              >
                <div className="staff-specimen__top" aria-hidden="true">
                  <span className="staff-specimen__no">{String(index + 1).padStart(2, "0")}</span>
                  <field.Icon className="staff-specimen__icon" />
                </div>
                <span className="staff-specimen__label">{field.label}</span>
                <div className="staff-specimen__value">
                  {field.status !== undefined && (
                    <span className="staff-specimen__dot" aria-hidden="true" />
                  )}
                  {field.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 赛季统计：每季一组四枚指标邮票 */}
      <section className="staff-block">
        <IssueHead no="02" title="赛季统计" />

        {seasonKeys.length === 0 ? (
          <EmptyHint>暂无赛季数据</EmptyHint>
        ) : (
          <div className="staff-season-grid">
            {seasonKeys.map((season) => {
              const player = stats.seasonStats?.[season] ?? {
                totalRegistrations: 0,
                approvedPlayers: 0,
                unapprovedPlayers: 0,
                replayCount: 0,
              };
              const stageRows = stats.seasonMappoolStats?.[season] ?? [];
              const totalMappool = stageRows.reduce(
                (acc, r) => acc + r.count + r.testingCount + r.pendingCount,
                0,
              );
              const label = seasonLabel(settings, season) || season;

              return (
                <article key={season} className="staff-season-sheet paper-texture">
                  <header className="staff-season-sheet__head">
                    <div className="min-w-0">
                      <h3 className="staff-season-sheet__season">
                        {label}
                        {label !== season && (
                          <span className="staff-season-sheet__raw">{season}</span>
                        )}
                      </h3>
                    </div>
                  </header>

                  <div className="staff-season-sheet__metrics">
                    {SEASON_METRICS.map((metric, metricIndex) => (
                      <div
                        key={metric.key}
                        className={`stamp-button staff-metric-stamp staff-tone-${metric.tone}`}
                      >
                        <div className="staff-metric-stamp__top" aria-hidden="true">
                          <span>{String(metricIndex + 1).padStart(2, "0")}</span>
                          <metric.Icon className="staff-metric-stamp__icon" />
                        </div>
                        <span className="staff-metric-stamp__label">{metric.label}</span>
                        <span className="staff-metric-stamp__value">
                          {fmtInt(player[metric.key])}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="staff-mappool-strip">
                    <div className="staff-mappool-strip__top">
                      <span className="staff-mappool-strip__label">总图池数</span>
                      <span className="staff-mappool-strip__total">{fmtInt(totalMappool)}</span>
                    </div>
                    <div className="staff-stage-tags">
                      {stageRows.length > 0 ? (
                        stageRows.map((r) => (
                          <span key={r.category} className="staff-stage-tag">
                            <span>{r.label}</span>
                            <strong>{fmtInt(r.count + r.testingCount + r.pendingCount)}</strong>
                          </span>
                        ))
                      ) : (
                        <span className="staff-mappool-strip__empty">暂无图池</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
