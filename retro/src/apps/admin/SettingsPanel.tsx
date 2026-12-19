import { useCallback, useEffect, useMemo, useState } from "react";
import { ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import {
  CATEGORY_OPTIONS,
  REG_STATUS_LABEL,
  STAGE_TO_CATEGORY,
  seasonLabel,
  type AdminUserStub,
  type Settings,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

interface SeasonRow {
  id: string;
  name: string;
  status: string;
}

const STATUS_OPTIONS = [
  { value: "active", label: "进行中" },
  { value: "upcoming", label: "未开始" },
  { value: "finished", label: "已结束" },
];

const STAGE_OPTIONS = Object.entries(STAGE_TO_CATEGORY).map(([value, category]) => ({
  value,
  label: CATEGORY_OPTIONS.find((c) => c.value === category)?.label ?? category,
}));

const STATUS_BADGE: Record<string, string> = {
  active: "xp-badge--approved",
  upcoming: "xp-badge--registered",
  finished: "xp-badge--not_registered",
};

function str(value: unknown): string {
  return value == null ? "" : String(value);
}

function seasonsFromSettings(data: Settings): SeasonRow[] {
  return Object.entries(data.seasons ?? {}).map(([id, s]) => ({
    id,
    name: s?.name || id,
    status: s?.status || "active",
  }));
}

export default function SettingsPanel() {
  const { refreshSettings, settings } = useSystem();
  const { data, loading, error, reload } = useApi<Settings>("/api/settings");
  const [tournamentName, setTournamentName] = useState("");
  const [currentSeason, setCurrentSeason] = useState("");
  const [stage, setStage] = useState("");
  const [minPp, setMinPp] = useState("");
  const [maxPp, setMaxPp] = useState("");
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const [mappoolVisible, setMappoolVisible] = useState(true);
  const [useGv0, setUseGv0] = useState(false);
  const [seasons, setSeasons] = useState<SeasonRow[]>([]);
  const [newSeasonId, setNewSeasonId] = useState("");
  const [newSeasonName, setNewSeasonName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const [reviewSeason, setReviewSeason] = useState<string | null>(null);
  const [reviewUsers, setReviewUsers] = useState<AdminUserStub[] | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  const applyData = useCallback((d: Settings) => {
    setTournamentName(str(d.tournament_name));
    setCurrentSeason(str(d.current_season));
    setStage(str(d.current_season_stage));
    setMinPp(str(d.min_pp_for_registration));
    setMaxPp(str(d.max_pp_for_registration));
    setRegistrationEnabled(String(d.registration_enabled ?? true) !== "false");
    setMappoolVisible(String(d.mappool_visible ?? true) !== "false");
    setUseGv0(String(d.use_gv0 ?? false) === "true");
    setSeasons(seasonsFromSettings(d));
  }, []);

  // 服务端数据更新（首次加载 / 保存后 reload / 重置）时同步表单
  useEffect(() => {
    if (data) applyData(data);
  }, [data, applyData]);

  const initialSeasons = useMemo(() => (data ? seasonsFromSettings(data) : []), [data]);
  const dirty = useMemo(() => {
    if (!data) return false;
    return (
      tournamentName !== str(data.tournament_name) ||
      currentSeason !== str(data.current_season) ||
      stage !== str(data.current_season_stage) ||
      minPp !== str(data.min_pp_for_registration) ||
      maxPp !== str(data.max_pp_for_registration) ||
      registrationEnabled !== (String(data.registration_enabled ?? true) !== "false") ||
      mappoolVisible !== (String(data.mappool_visible ?? true) !== "false") ||
      useGv0 !== (String(data.use_gv0 ?? false) === "true") ||
      JSON.stringify(seasons) !== JSON.stringify(initialSeasons)
    );
  }, [
    data,
    tournamentName,
    currentSeason,
    stage,
    minPp,
    maxPp,
    registrationEnabled,
    mappoolVisible,
    useGv0,
    seasons,
    initialSeasons,
  ]);

  if (loading && !data) return <LoadingPane text="正在获取设置…" />;
  if (error && !loading) return <ErrorPane message={error} onRetry={reload} />;
  if (!data) return null;

  const statusCounts: Record<string, number> = { active: 0, upcoming: 0, finished: 0 };
  for (const season of seasons) {
    if (season.status in statusCounts) statusCounts[season.status] += 1;
  }
  const currentSeasonText =
    seasons.find((s) => s.id === currentSeason)?.name || currentSeason || "未设置";

  const addSeason = () => {
    const id = newSeasonId.trim().toLowerCase();
    if (!id) {
      setMessage("请填写赛季 ID");
      setMessageError(true);
      return;
    }
    if (seasons.some((s) => s.id === id)) {
      setMessage("该赛季已存在");
      setMessageError(true);
      return;
    }
    setSeasons((prev) => [
      ...prev,
      { id, name: newSeasonName.trim() || id.toUpperCase(), status: "upcoming" },
    ]);
    if (!currentSeason) setCurrentSeason(id);
    setNewSeasonId("");
    setNewSeasonName("");
    setMessage(null);
    setMessageError(false);
  };

  const removeSeason = (id: string) => {
    const remaining = seasons.filter((s) => s.id !== id);
    setSeasons(remaining);
    if (currentSeason === id) setCurrentSeason(remaining[remaining.length - 1]?.id ?? "");
  };

  const reset = () => {
    applyData(data);
    setMessage(null);
    setMessageError(false);
  };

  const openReview = async (season: string) => {
    setReviewSeason(season);
    setReviewUsers(null);
    setReviewError(null);
    setReviewBusy(true);
    const res = await api.get<AdminUserStub[]>("/api/admin/users");
    setReviewBusy(false);
    if (res.ok) {
      setReviewUsers(
        (res.data ?? []).filter(
          (u) =>
            (u.season ?? []).includes(season) &&
            (u.registrationStatus ?? "not_registered") !== "approved",
        ),
      );
    } else {
      setReviewError(res.error.message);
    }
  };

  const closeReview = () => {
    setReviewSeason(null);
    setReviewUsers(null);
    setReviewError(null);
    setReviewBusy(false);
  };

  const save = async () => {
    const min = minPp.trim();
    const max = maxPp.trim();
    if (min && max && Number(min) > Number(max)) {
      setMessage("最低 PP 不能大于最高 PP");
      setMessageError(true);
      return;
    }
    const seasonsDict: Record<string, { name: string; status: string }> = {};
    for (const s of seasons) {
      if (s.id.trim()) {
        seasonsDict[s.id.trim()] = { name: s.name.trim() || s.id.trim(), status: s.status };
      }
    }
    setBusy(true);
    setMessage(null);
    const res = await api.put<Settings>("/api/settings", {
      tournament_name: tournamentName,
      current_season: currentSeason,
      current_season_stage: stage,
      min_pp_for_registration: min,
      max_pp_for_registration: max,
      registration_enabled: String(registrationEnabled),
      mappool_visible: String(mappoolVisible),
      use_gv0: String(useGv0),
      seasons: seasonsDict,
    });
    setBusy(false);
    if (res.ok) {
      setMessageError(false);
      setMessage("已保存");
      await refreshSettings();
      reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  return (
    <div className="admin-panel">
      {message && (
        <div className={`admin-message${messageError ? " admin-message--error" : ""}`}>
          {message}
        </div>
      )}
      <div className="admin-form">
        <label className="admin-field">
          <span>赛事名称</span>
          <input
            className="xp-input"
            value={tournamentName}
            onChange={(e) => setTournamentName(e.target.value)}
          />
        </label>
        <label className="admin-field">
          <span>当前赛季</span>
          <select
            className="xp-select"
            value={currentSeason}
            onChange={(e) => setCurrentSeason(e.target.value)}
          >
            {seasons.length === 0 && <option value="">（无）</option>}
            {seasons.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}（{s.id}）
              </option>
            ))}
          </select>
        </label>
        <label className="admin-field">
          <span>当前阶段</span>
          <select className="xp-select" value={stage} onChange={(e) => setStage(e.target.value)}>
            <option value="">（未设置）</option>
            {STAGE_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-field">
          <span>最低 PP</span>
          <input
            className="xp-input"
            type="number"
            value={minPp}
            onChange={(e) => setMinPp(e.target.value)}
          />
          <span className="admin-hint">留空不限</span>
        </label>
        <label className="admin-field">
          <span>最高 PP</span>
          <input
            className="xp-input"
            type="number"
            value={maxPp}
            onChange={(e) => setMaxPp(e.target.value)}
          />
          <span className="admin-hint">留空不限</span>
        </label>
        <label className="admin-check">
          <input
            type="checkbox"
            checked={registrationEnabled}
            onChange={(e) => setRegistrationEnabled(e.target.checked)}
          />
          开放报名
        </label>
        <label className="admin-check">
          <input
            type="checkbox"
            checked={mappoolVisible}
            onChange={(e) => setMappoolVisible(e.target.checked)}
          />
          图池公开
        </label>
        <label className="admin-check">
          <input
            type="checkbox"
            checked={useGv0}
            onChange={(e) => setUseGv0(e.target.checked)}
          />
          使用 g0v0 比赛
          <span className="admin-hint">开启后报名需先绑定 g0v0</span>
        </label>
      </div>

      <div className="admin-sectionbar">
        <span>赛季</span>
        <span className="admin-season-meta">
          共 {seasons.length} 个赛季 · 当前 {currentSeasonText}
        </span>
      </div>
      {seasons.length === 0 && <div className="xp-muted">暂无赛季</div>}
      {seasons.length > 0 && (
        <div className="admin-season-stats">
          {STATUS_OPTIONS.map((opt) => (
            <span
              key={opt.value}
              className={`xp-badge ${STATUS_BADGE[opt.value] ?? "xp-badge--none"}`}
            >
              {opt.label} <strong>{statusCounts[opt.value] ?? 0}</strong>
            </span>
          ))}
        </div>
      )}
      <div className="admin-season-list">
        {seasons.map((season, index) => (
          <div key={season.id} className="admin-season-row">
            <span className="admin-season-id">{season.id}</span>
            <input
              className="xp-input"
              value={season.name}
              onChange={(e) =>
                setSeasons((prev) =>
                  prev.map((s, i) => (i === index ? { ...s, name: e.target.value } : s)),
                )
              }
            />
            <select
              className="xp-select"
              value={season.status}
              onChange={(e) =>
                setSeasons((prev) =>
                  prev.map((s, i) => (i === index ? { ...s, status: e.target.value } : s)),
                )
              }
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {season.id === currentSeason && (
              <span className="xp-badge xp-badge--approved">当前</span>
            )}
            {season.status === "finished" && (
              <button
                type="button"
                className="xp-btn xp-btn--small"
                title="查看该赛季未审核玩家"
                onClick={() => void openReview(season.id)}
              >
                未审核
              </button>
            )}
            <button
              type="button"
              className="xp-btn xp-btn--small"
              disabled={season.id === currentSeason}
              onClick={() => setCurrentSeason(season.id)}
            >
              设为当前
            </button>
            <button
              type="button"
              className="xp-btn xp-btn--small"
              onClick={() => removeSeason(season.id)}
            >
              删除
            </button>
          </div>
        ))}
      </div>
      <div className="admin-toolbar">
        <input
          className="xp-input"
          placeholder="新赛季 ID"
          value={newSeasonId}
          onChange={(e) => setNewSeasonId(e.target.value)}
        />
        <input
          className="xp-input"
          placeholder="显示名"
          value={newSeasonName}
          onChange={(e) => setNewSeasonName(e.target.value)}
        />
        <button type="button" className="xp-btn xp-btn--small" onClick={addSeason}>
          新增赛季
        </button>
        <span className="admin-toolbar__spacer" />
        {dirty && <span className="xp-badge xp-badge--registered">有未保存修改</span>}
        <button
          type="button"
          className="xp-btn xp-btn--small"
          disabled={!dirty || busy}
          onClick={reset}
        >
          重置
        </button>
        <button
          type="button"
          className="xp-btn xp-btn--primary"
          disabled={busy || !dirty}
          onClick={() => void save()}
        >
          {busy ? "保存中…" : "保存设置"}
        </button>
      </div>

      {reviewSeason !== null && (
        <div className="admin-modal-backdrop" onClick={closeReview}>
          <div
            className="admin-modal window"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-review-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="title-bar">
              <div className="title-bar-text" id="admin-review-title">
                未审核玩家 · {seasonLabel(settings, reviewSeason) || reviewSeason}
              </div>
              <div className="title-bar-controls">
                <button type="button" aria-label="关闭" title="关闭" onClick={closeReview} />
              </div>
            </div>
            <div className="admin-modal__body">
              <div className="admin-modal__meta">
                {reviewBusy
                  ? "加载中…"
                  : reviewError
                    ? `获取失败：${reviewError}`
                    : `共 ${reviewUsers?.length ?? 0} 人`}
              </div>
              {!reviewBusy && !reviewError && reviewUsers && reviewUsers.length > 0 && (
                <div className="admin-review-list">
                  {reviewUsers.map((u) => {
                    const status = u.registrationStatus ?? "not_registered";
                    return (
                      <div key={u.osuId} className="admin-review-user">
                        <UserAvatar
                          src={u.avatarUrl || site.urls.osuAvatar(u.osuId)}
                          size={24}
                          alt={u.username}
                        />
                        <span className="admin-review-user__name">{u.username}</span>
                        <a
                          className="admin-review-user__id"
                          href={site.urls.osuUser(u.osuId)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {u.osuId}
                        </a>
                        <span className={`xp-badge xp-badge--${status}`}>
                          {REG_STATUS_LABEL[status] ?? status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
              {!reviewBusy && !reviewError && reviewUsers && reviewUsers.length === 0 && (
                <div className="admin-review-empty xp-muted">没有符合条件的玩家</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
