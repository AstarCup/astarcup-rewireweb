import { useMemo, useState } from "react";
import AdminConfirmBar from "@/components/admin/AdminConfirmBar";
import { ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { ROOM_STATUS_LABEL, stageLabelOf } from "@/lib/roomStage";
import { SeasonFilter, useSeasonFilter } from "@/lib/seasonFilter";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import {
  seasonLabel,
  type PlayerMatchup,
  type SessionUser,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

const STATUS_OPTIONS = [
  { value: "available", label: "可预约" },
  { value: "pending", label: "待确认" },
  { value: "scheduled", label: "已排期" },
  { value: "completed", label: "已完成" },
];

const STATUS_LABEL: Record<string, string> = Object.fromEntries(
  STATUS_OPTIONS.map((option) => [option.value, option.label]),
);

const matchupSeason = (matchup: PlayerMatchup) =>
  matchup.season ?? matchup.room?.season ?? null;

export default function MatchupsPanel() {
  const { settings } = useSystem();
  const matchupsApi = useApi<PlayerMatchup[]>("/api/matchups");
  const players = useApi<SessionUser[]>("/api/players?status=approved");
  const seasonFilter = useSeasonFilter(matchupsApi.data, matchupSeason);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [player1, setPlayer1] = useState("");
  const [player2, setPlayer2] = useState("");
  const [newSeason, setNewSeason] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<PlayerMatchup | null>(null);

  const seasonMatchups = seasonFilter.filtered;
  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const matchup of seasonMatchups) {
      counts.set(matchup.status, (counts.get(matchup.status) ?? 0) + 1);
    }
    return counts;
  }, [seasonMatchups]);
  const matchups = useMemo(
    () =>
      statusFilter === "all"
        ? seasonMatchups
        : seasonMatchups.filter((matchup) => matchup.status === statusFilter),
    [seasonMatchups, statusFilter],
  );
  const playerList = players.data ?? [];

  const create = async () => {
    const a = playerList.find((p) => p.osuId === player1);
    const b = playerList.find((p) => p.osuId === player2);
    if (!a || !b || a.osuId === b.osuId) {
      setMessageError(true);
      setMessage("请选择两位不同的选手");
      return;
    }
    setBusy("add");
    setMessage(null);
    const res = await api.post("/api/matchups", {
      player1OsuId: a.osuId,
      player1Username: a.username,
      player2OsuId: b.osuId,
      player2Username: b.username,
      season: newSeason || settings?.current_season || undefined,
    });
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已创建");
      setPlayer1("");
      setPlayer2("");
      matchupsApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const setStatus = async (matchup: PlayerMatchup, status: string) => {
    setBusy(`status-${matchup.id}`);
    setMessage(null);
    const res = await api.patch(`/api/matchups/${matchup.id}`, { status });
    setBusy(null);
    if (res.ok) matchupsApi.reload();
    else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const setSeason = async (matchup: PlayerMatchup, season: string) => {
    setBusy(`season-${matchup.id}`);
    setMessage(null);
    const res = await api.patch(`/api/matchups/${matchup.id}`, { season });
    setBusy(null);
    if (res.ok) matchupsApi.reload();
    else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const remove = async (matchup: PlayerMatchup) => {
    setBusy(`delete-${matchup.id}`);
    setMessage(null);
    const res = await api.delete(`/api/matchups/${matchup.id}`);
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已删除");
      setDeleteTarget(null);
      matchupsApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const playerSelect = (
    value: string,
    onChange: (value: string) => void,
    label: string,
  ) => (
    <label className="admin-field">
      <span>{label}</span>
      <select className="xp-select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">选择选手</option>
        {playerList.map((p) => (
          <option key={p.osuId} value={p.osuId}>
            {p.username} ({p.osuId})
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="admin-panel">
      {message && (
        <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
          {message}
        </div>
      )}
      {(matchupsApi.error || players.error) && (
        <div className="admin-message admin-message--error">
          {matchupsApi.error ?? players.error}
        </div>
      )}
      {deleteTarget && (
        <AdminConfirmBar
          text={`删除对战「${deleteTarget.player1Username} vs ${deleteTarget.player2Username}」？此操作不可撤销。`}
          confirmLabel={busy === `delete-${deleteTarget.id}` ? "删除中…" : "删除"}
          busy={busy === `delete-${deleteTarget.id}`}
          onConfirm={() => void remove(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
      <div className="admin-toolbar">
        <span className="xp-muted">共 {matchups.length} 场对战</span>
        <span className="xp-muted">赛季</span>
        <SeasonFilter
          value={seasonFilter.season}
          onChange={(value) => {
            seasonFilter.setSeason(value);
            setDeleteTarget(null);
          }}
          options={seasonFilter.options}
        />
        <span className="xp-muted">状态</span>
        <select
          className="xp-select"
          value={statusFilter}
          aria-label="按状态筛选对战"
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setDeleteTarget(null);
          }}
        >
          <option value="all">全部 ({seasonMatchups.length})</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label} ({statusCounts.get(option.value) ?? 0})
            </option>
          ))}
        </select>
        <span className="admin-toolbar__spacer" />
        <button
          type="button"
          className="xp-btn xp-btn--small xp-btn--primary"
          onClick={() => {
            setAddOpen((v) => !v);
            setNewSeason(
              (prev) =>
                prev ||
                (settings?.current_season ?? "").trim().toLowerCase() ||
                (seasonFilter.season === seasonFilter.all ? "" : seasonFilter.season) ||
                (seasonFilter.options[0]?.value.toLowerCase() ?? ""),
            );
          }}
        >
          新建对战
        </button>
      </div>
      {addOpen && (
        <div className="admin-addbox">
          <div className="admin-form">
            {playerSelect(player1, setPlayer1, "选手 1")}
            {playerSelect(player2, setPlayer2, "选手 2")}
            <label className="admin-field">
              <span>赛季</span>
              <select
                className="xp-select"
                value={newSeason}
                onChange={(e) => setNewSeason(e.target.value)}
              >
                {seasonFilter.options.map((s) => (
                  <option key={s.value} value={s.value.toLowerCase()}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="admin-toolbar">
            <span className="admin-toolbar__spacer" />
            <button
              type="button"
              className="xp-btn xp-btn--small xp-btn--primary"
              disabled={busy !== null}
              onClick={() => void create()}
            >
              {busy === "add" ? "创建中…" : "确认创建"}
            </button>
          </div>
        </div>
      )}

      {matchupsApi.loading && !matchupsApi.data && <LoadingPane text="正在获取对战…" />}
      {matchupsApi.error && !matchupsApi.loading && (
        <ErrorPane message={matchupsApi.error} onRetry={matchupsApi.reload} />
      )}
      {!matchupsApi.error && (
        <div className="admin-table-wrap">
          <table className="xp-table admin-table">
            <thead>
              <tr>
                <th>选手</th>
                <th>房间</th>
                <th>赛季</th>
                <th>状态</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {matchups.length === 0 && (
                <tr>
                  <td colSpan={5} className="admin-empty">
                    {seasonFilter.season === seasonFilter.all && statusFilter === "all"
                      ? "暂无对战"
                      : "当前筛选条件下暂无对战"}
                  </td>
                </tr>
              )}
              {matchups.map((matchup) => (
                <tr key={matchup.id}>
                  <td>
                    <div className="admin-versus">
                      <UserAvatar
                        src={site.urls.osuAvatar(matchup.player1OsuId)}
                        size={26}
                        alt={matchup.player1Username}
                      />
                      <a
                        className="xp-link"
                        href={site.urls.osuUser(matchup.player1OsuId)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {matchup.player1Username}
                      </a>
                      <span className="xp-muted">vs</span>
                      <UserAvatar
                        src={site.urls.osuAvatar(matchup.player2OsuId)}
                        size={26}
                        alt={matchup.player2Username}
                      />
                      <a
                        className="xp-link"
                        href={site.urls.osuUser(matchup.player2OsuId)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {matchup.player2Username}
                      </a>
                    </div>
                  </td>
                  <td>
                    {matchup.room ? (
                      <div className="admin-cell-stack">
                        <strong>{matchup.room.roomName}</strong>
                        <span className="admin-cell-sub">
                          {stageLabelOf(matchup.room)} ·{" "}
                          {fmtDateTime(matchup.room.matchTime ?? matchup.room.matchDate)} ·{" "}
                          {ROOM_STATUS_LABEL[matchup.room.status] ?? matchup.room.status}
                        </span>
                      </div>
                    ) : (
                      <span className="xp-muted">未安排房间</span>
                    )}
                  </td>
                  <td>
                    <select
                      className="xp-select"
                      value={(matchup.season ?? "").toLowerCase()}
                      disabled={busy !== null}
                      onChange={(e) => void setSeason(matchup, e.target.value)}
                    >
                      {!matchup.season && <option value="">未设置</option>}
                      {seasonFilter.options.map((s) => (
                        <option key={s.value} value={s.value.toLowerCase()}>
                          {seasonLabel(settings, s.value)}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <div className="admin-cell-stack">
                      <span className={`admin-state admin-state--${matchup.status}`}>
                        {STATUS_LABEL[matchup.status] ?? matchup.status}
                      </span>
                      <select
                        className="xp-select"
                        value={matchup.status}
                        disabled={busy !== null}
                        onChange={(e) => void setStatus(matchup, e.target.value)}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td className="admin-row-actions">
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy !== null}
                      onClick={() => setDeleteTarget(matchup)}
                    >
                      {busy === `delete-${matchup.id}` ? "删除中…" : "删除"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
