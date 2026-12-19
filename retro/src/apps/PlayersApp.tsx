import { useEffect, useMemo, useState, type ReactNode } from "react";
import RadarChart from "@/components/RadarChart";
import SeasonBadge from "@/components/SeasonBadge";
import { XpIcon } from "@/components/icons/XpIcon";
import { EmptyPane, ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { fmtInt, fmtRank } from "@/lib/format";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import {
  REG_STATUS_LABEL,
  seasonLabel,
  seasonOptions,
  type SessionUser,
  type Settings,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

type FilterKey = "all" | "approved" | "registered";
type ViewMode = "cards" | "table";

const ALL_SEASONS = "all";
const TABS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "approved", label: "已审核" },
  { key: "registered", label: "待审核" },
];
const VIEWS: { key: ViewMode; label: string }[] = [
  { key: "cards", label: "卡片" },
  { key: "table", label: "表格" },
];

function coverOf(player: SessionUser): string | null {
  return player.cover?.customUrl || player.cover?.url || null;
}

function displayName(player: SessionUser): string {
  return player.username || `#${player.osuId}`;
}

function radarSkills(player: SessionUser) {
  const skills = [
    { label: "准度", value: Number(player.accuracy) || 0 },
    { label: "体力", value: Number(player.stamina) || 0 },
    { label: "初见力", value: Number(player.firstSight) || 0 },
    { label: "策略", value: Number(player.strategy) || 0 },
    { label: "经验", value: Number(player.experience) || 0 },
  ];
  if (player.customKey && player.customValue != null) {
    skills.push({ label: player.customKey, value: Number(player.customValue) || 0 });
  }
  return skills;
}

function PlayerCard({
  player,
  settings,
  onSelect,
}: {
  player: SessionUser;
  settings: Settings | null;
  onSelect: (player: SessionUser) => void;
}) {
  const cover = coverOf(player);
  const name = displayName(player);
  const seasons = player.season ?? [];
  const status = player.registrationStatus;
  const gv0Name = player.guServerUsername || player.guServerUserId;
  return (
    <button type="button" className="player-card" onClick={() => onSelect(player)}>
      <span
        className={`player-card__cover${cover ? "" : " player-card__cover--empty"}`}
        style={cover ? { backgroundImage: `url("${cover}")` } : undefined}
      >
        <span className="player-card__ranks">
          <span title="世界排名">世界 {fmtRank(player.globalRank)}</span>
          <span title="地区排名">地区 {fmtRank(player.countryRank)}</span>
        </span>
        {status && status !== "not_registered" && (
          <span className="player-card__status">
            <span className={`xp-badge xp-badge--${status}`}>
              {REG_STATUS_LABEL[status] ?? status}
            </span>
          </span>
        )}
      </span>
      <span className="player-card__body">
        <span className="player-card__avatar">
          <UserAvatar
            src={player.avatarUrl || site.urls.osuAvatar(player.osuId)}
            size={46}
            alt={name}
          />
        </span>
        <span className="player-card__text">
          <strong>{name}</strong>
          <span>
            {player.country || "未知地区"} · {fmtInt(player.pp)} PP
          </span>
        </span>
      </span>
      <span className="player-card__footer">
        {seasons.length > 0 ? (
          seasons.map((s) => (
            <SeasonBadge key={s} season={s} label={seasonLabel(settings, s)} />
          ))
        ) : (
          <span className="xp-muted">未参加过赛季</span>
        )}
        {gv0Name && <span className="player-card__gv0">g0v0：{gv0Name}</span>}
      </span>
    </button>
  );
}

export default function PlayersApp() {
  const { settings, settingsLoaded } = useSystem();
  const currentSeason = (settings?.current_season ?? "").trim().toLowerCase();
  const seasonChoices = useMemo(() => seasonOptions(settings, undefined, true), [settings]);
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);
  const activeSeason =
    selectedSeason ?? currentSeason ?? seasonChoices[seasonChoices.length - 1]?.value ?? ALL_SEASONS;
  const isFinished =
    activeSeason !== ALL_SEASONS &&
    settings?.seasons?.[activeSeason]?.status === "finished";

  // 与旧站一致：进行中赛季只取已报名/已审核选手；已结束赛季取全部参赛过的玩家。
  const path = settingsLoaded ? (isFinished ? "/api/users?status=all" : "/api/users") : null;
  const { data, loading, error, reload } = useApi<SessionUser[]>(path);

  const [filter, setFilter] = useState<FilterKey>("all");
  const [search, setSearch] = useState("");
  const [view, setView] = useState<ViewMode>("cards");
  const [selected, setSelected] = useState<SessionUser | null>(null);
  const [copied, setCopied] = useState(false);

  const players = data ?? [];
  const bySeason = useMemo(() => {
    if (activeSeason === ALL_SEASONS) return players;
    return players.filter((player) =>
      (player.season ?? []).some((season) => season.toLowerCase() === activeSeason),
    );
  }, [players, activeSeason]);

  const counts = useMemo(
    () => ({
      all: bySeason.length,
      approved: bySeason.filter((u) => u.registrationStatus === "approved").length,
      registered: bySeason.filter((u) => u.registrationStatus === "registered").length,
    }),
    [bySeason],
  );

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return bySeason
      .filter((player) => {
        if (isFinished || filter === "all") return true;
        return player.registrationStatus === filter;
      })
      .filter((player) => {
        if (!query) return true;
        return (
          displayName(player).toLowerCase().includes(query) ||
          player.osuId.toLowerCase().includes(query)
        );
      });
  }, [bySeason, filter, isFinished, search]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected]);

  const copyOsuId = async () => {
    if (!selected) return;
    try {
      await navigator.clipboard.writeText(selected.osuId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const openDetail = (player: SessionUser) => {
    setCopied(false);
    setSelected(player);
  };

  const renderDetail = (player: SessionUser): ReactNode => {
    const name = displayName(player);
    const status = player.registrationStatus;
    const cover = coverOf(player);
    const gv0Name = player.guServerUsername || player.guServerUserId;
    const gv0Id = player.guServerUserId;
    return (
      <div
        className="player-modal-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) setSelected(null);
        }}
      >
        <div
          className="player-modal window"
          role="dialog"
          aria-modal="true"
          aria-label={`${name} 的选手详情`}
        >
          <div className="title-bar">
            <div className="title-bar-text player-modal__title">
              <XpIcon name="players" size={15} />
              <span>选手详情</span>
            </div>
            <div className="title-bar-controls">
              <button
                type="button"
                aria-label="关闭"
                title="关闭"
                onClick={() => setSelected(null)}
              />
            </div>
          </div>
          <div className="player-modal__body">
            <div
              className="player-detail__cover"
              style={
                cover
                  ? { backgroundImage: `url("${cover}")` }
                  : undefined
              }
            />
            <div className="player-detail__head">
              <span className="player-detail__avatar">
                <UserAvatar
                  src={player.avatarUrl || site.urls.osuAvatar(player.osuId)}
                  size={64}
                  alt={name}
                />
              </span>
              <div className="player-detail__name">
                <strong>{name}</strong>
                <span>
                  {player.country || "未知地区"}
                  {status && status !== "not_registered" && (
                    <>
                      {" · "}
                      <span className={`xp-badge xp-badge--${status}`}>
                        {REG_STATUS_LABEL[status] ?? status}
                      </span>
                    </>
                  )}
                </span>
              </div>
            </div>

            <div className="player-detail__grid">
              <div className="player-detail__left">
                <div className="player-detail__stats">
                  <div>
                    <span>PP</span>
                    <strong>{fmtInt(player.pp)}</strong>
                  </div>
                  <div>
                    <span>世界排名</span>
                    <strong>{fmtRank(player.globalRank)}</strong>
                  </div>
                  <div>
                    <span>地区排名</span>
                    <strong>{fmtRank(player.countryRank)}</strong>
                  </div>
                  <button
                    type="button"
                    className="player-detail__osuid"
                    title="点击复制 osuID"
                    onClick={() => void copyOsuId()}
                  >
                    <span>osuID{copied ? " · 已复制" : ""}</span>
                    <strong>{player.osuId}</strong>
                  </button>
                </div>

                <div className="player-detail__row">
                  <span className="player-detail__label">参加过的赛季</span>
                  <div className="player-detail__seasons">
                    {(player.season ?? []).length > 0 ? (
                      (player.season ?? []).map((season) => (
                        <SeasonBadge
                          key={season}
                          season={season}
                          label={seasonLabel(settings, season)}
                        />
                      ))
                    ) : (
                      <span className="xp-muted">—</span>
                    )}
                  </div>
                </div>

                {gv0Name && (
                  <div className="player-detail__row">
                    <span className="player-detail__label">g0v0 服务器玩家</span>
                    <div className="player-detail__gv0">
                      {gv0Id && (
                        <img
                          src={site.urls.g0v0Avatar(gv0Id)}
                          alt=""
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                        />
                      )}
                      <span>{gv0Name}</span>
                    </div>
                  </div>
                )}

                <a
                  className="xp-btn player-detail__profilelink"
                  href={site.urls.osuUser(player.osuId)}
                  target="_blank"
                  rel="noreferrer"
                >
                  osu! 主页
                </a>
              </div>

              <div className="player-detail__radar">
                <RadarChart skills={radarSkills(player)} size={218} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="app players-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="players" size={16} />
          参赛选手
        </span>
        <span className="app-toolbar__spacer" />
        {settingsLoaded && !error && (
          <span className="app-toolbar__count">共 {visible.length} 名</span>
        )}
        <input
          className="xp-input"
          type="search"
          aria-label="搜索选手名或 osuId"
          placeholder="搜索选手名 / osuId…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <button type="button" className="xp-btn xp-btn--small" onClick={reload}>
          刷新
        </button>
      </div>

      <div className="players-tabs">
        {!isFinished &&
          TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              className={`players-tab ${filter === tab.key ? "is-active" : ""}`}
              onClick={() => setFilter(tab.key)}
            >
              {tab.label}（{counts[tab.key]}）
            </button>
          ))}
        {isFinished && (
          <span className="players-tabs__note">已结束赛季，展示全部参赛选手</span>
        )}
        <span className="players-tabs__spacer" />
        <div className="players-tabs__right">
          <label className="xp-field-inline">
            赛季：
            <select
              className="xp-select"
              value={activeSeason}
              aria-label="按赛季筛选"
              onChange={(event) => setSelectedSeason(event.target.value)}
              disabled={!settingsLoaded || seasonChoices.length === 0}
            >
              <option value={ALL_SEASONS}>全部赛季</option>
              {seasonChoices.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <div className="players-views">
            {VIEWS.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`players-viewbtn ${view === item.key ? "is-active" : ""}`}
                aria-pressed={view === item.key}
                onClick={() => setView(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="app-scroll players-body">
        {!settingsLoaded && <LoadingPane text="正在读取赛季信息…" />}
        {settingsLoaded && loading && <LoadingPane text="正在获取选手列表…" />}
        {settingsLoaded && error && !loading && <ErrorPane message={error} onRetry={reload} />}
        {settingsLoaded && !loading && !error && visible.length === 0 && (
          <EmptyPane
            text={
              isFinished
                ? "该赛季暂无参赛选手"
                : activeSeason === ALL_SEASONS
                  ? "暂无已报名选手"
                  : "当前赛季暂无已报名选手，可切换赛季查看往届选手"
            }
          />
        )}
        {settingsLoaded && !loading && !error && visible.length > 0 && view === "cards" && (
          <div className="players-grid">
            {visible.map((player) => (
              <PlayerCard
                key={player.osuId}
                player={player}
                settings={settings}
                onSelect={openDetail}
              />
            ))}
          </div>
        )}
        {settingsLoaded && !loading && !error && visible.length > 0 && view === "table" && (
          <table className="xp-table players-table">
            <thead>
              <tr>
                <th>选手</th>
                <th>地区</th>
                <th className="xp-table__num">PP</th>
                <th className="xp-table__num">世界排名</th>
                <th className="xp-table__num">地区排名</th>
                <th>赛季</th>
                <th>报名状态</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((player) => {
                const name = displayName(player);
                return (
                  <tr key={player.osuId}>
                    <td>
                      <div className="player-cell">
                        <UserAvatar
                          src={player.avatarUrl || site.urls.osuAvatar(player.osuId)}
                          size={30}
                          alt={name}
                        />
                        <div className="player-cell__text">
                          <button
                            type="button"
                            className="xp-linkbtn player-cell__name"
                            onClick={() => openDetail(player)}
                          >
                            {name}
                          </button>
                          <span className="xp-muted">osu!id: {player.osuId}</span>
                        </div>
                      </div>
                    </td>
                    <td>{player.country || "—"}</td>
                    <td className="xp-table__num">{fmtInt(player.pp)}</td>
                    <td className="xp-table__num">{fmtRank(player.globalRank)}</td>
                    <td className="xp-table__num">{fmtRank(player.countryRank)}</td>
                    <td>
                      {(player.season ?? []).length
                        ? (player.season ?? [])
                            .map((season) => seasonLabel(settings, season))
                            .join("、")
                        : "—"}
                    </td>
                    <td>
                      {player.registrationStatus &&
                      player.registrationStatus !== "not_registered" ? (
                        <span
                          className={`xp-badge xp-badge--${player.registrationStatus}`}
                        >
                          {REG_STATUS_LABEL[player.registrationStatus] ??
                            player.registrationStatus}
                        </span>
                      ) : (
                        <span className="xp-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {selected && renderDetail(selected)}
    </div>
  );
}
