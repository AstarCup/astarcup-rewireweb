import { useMemo, useState } from "react";
import { ErrorPane, LoadingPane } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { SeasonFilter, useSeasonFilter } from "@/lib/seasonFilter";
import { useSystem } from "@/lib/system";
import {
  SCHEDULE_STATUS_LABEL,
  seasonLabel,
  type MatchRoom,
  type MatchSchedule,
  type SessionUser,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

const STATUS_OPTIONS = Object.entries(SCHEDULE_STATUS_LABEL).map(([value, label]) => ({
  value,
  label,
}));

/** 赛程所属赛季：自身没有时跟随房间 */
const scheduleSeason = (schedule: MatchSchedule) =>
  schedule.season ?? schedule.room?.season ?? null;

interface EditForm {
  id: number;
  red: string;
  blue: string;
  season: string;
  link: string;
  stream: string;
  replay: string;
  status: string;
}

export default function SchedulesPanel() {
  const { settings } = useSystem();
  const schedulesApi = useApi<MatchSchedule[]>("/api/schedules");
  const rooms = useApi<MatchRoom[]>("/api/rooms");
  const players = useApi<SessionUser[]>("/api/players?status=approved");
  const roomSeasons = useMemo(() => (rooms.data ?? []).map((room) => room.season), [rooms.data]);
  const seasonFilter = useSeasonFilter(schedulesApi.data, scheduleSeason, roomSeasons);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [player1, setPlayer1] = useState("");
  const [player2, setPlayer2] = useState("");
  const [edit, setEdit] = useState<EditForm | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const roomList = rooms.data ?? [];
  const playerList = players.data ?? [];
  const seasonSchedules = useMemo(
    () =>
      [...seasonFilter.filtered].sort((a, b) =>
        (b.room?.matchTime ?? b.room?.matchDate ?? "").localeCompare(
          a.room?.matchTime ?? a.room?.matchDate ?? "",
        ),
      ),
    [seasonFilter.filtered],
  );
  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const schedule of seasonSchedules) {
      counts.set(schedule.status, (counts.get(schedule.status) ?? 0) + 1);
    }
    return counts;
  }, [seasonSchedules]);
  const schedules = useMemo(
    () =>
      statusFilter === "all"
        ? seasonSchedules
        : seasonSchedules.filter((schedule) => schedule.status === statusFilter),
    [seasonSchedules, statusFilter],
  );
  // 创建赛程时只列出当前筛选赛季的房间
  const roomChoices = useMemo(() => {
    if (seasonFilter.season === seasonFilter.all) return roomList;
    return roomList.filter(
      (room) => (room.season ?? "").trim().toLowerCase() === seasonFilter.season,
    );
  }, [roomList, seasonFilter.season, seasonFilter.all]);

  const create = async () => {
    const a = playerList.find((p) => p.osuId === player1);
    const b = playerList.find((p) => p.osuId === player2);
    if (!roomId || !a || !b || a.osuId === b.osuId) {
      setMessageError(true);
      setMessage("请选择房间与两名不同选手");
      return;
    }
    setBusy("add");
    setMessage(null);
    const res = await api.post("/api/schedules", {
      is_admin_create: true,
      roomId: Number(roomId),
      player1_osuId: a.osuId,
      player1_username: a.username,
      player2_osuId: b.osuId,
      player2_username: b.username,
    });
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已创建");
      setRoomId("");
      setPlayer1("");
      setPlayer2("");
      setAddOpen(false);
      schedulesApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const openEdit = (schedule: MatchSchedule) => {
    setMessage(null);
    setEdit({
      id: schedule.id,
      red: schedule.redScore != null ? String(schedule.redScore) : "",
      blue: schedule.blueScore != null ? String(schedule.blueScore) : "",
      season: (scheduleSeason(schedule) ?? "").toLowerCase(),
      link: schedule.matchLink ?? "",
      stream: schedule.streamLink ?? "",
      replay: schedule.replayLink ?? "",
      status: schedule.status,
    });
  };

  const saveEdit = async (target: MatchSchedule) => {
    if (!edit) return;
    setBusy("edit");
    setMessage(null);
    const res = await api.patch(`/api/schedules/${edit.id}/details`, {
      season: edit.season || undefined,
      clearSeason: !edit.season,
      red_score: edit.red === "" ? null : Number(edit.red),
      blue_score: edit.blue === "" ? null : Number(edit.blue),
      match_link: edit.link || null,
      stream_link: edit.stream || null,
      replay_link: edit.replay || null,
    });
    let ok = res.ok;
    if (ok && edit.status !== target.status) {
      const statusRes = await api.patch(`/api/schedules/${edit.id}`, { status: edit.status });
      ok = statusRes.ok;
    }
    setBusy(null);
    if (ok) {
      setMessageError(false);
      setMessage("已保存");
      setEdit(null);
      schedulesApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.ok ? "状态更新失败" : res.error.message);
    }
  };

  if (edit) {
    const target = schedules.find((s) => s.id === edit.id);
    return (
      <div className="admin-panel">
        <div className="admin-subbar">
          <button type="button" className="xp-btn xp-btn--small" onClick={() => setEdit(null)}>
            « 返回
          </button>
          <strong>
            {target
              ? `${target.player1Username ?? "?"} vs ${target.player2Username ?? "?"}`
              : "编辑赛程"}
          </strong>
          {target && (
            <span className="xp-muted">
              房间：{target.room?.roomName ?? "未分配房间"} · 时间：
              {fmtDateTime(target.room?.matchTime ?? target.room?.matchDate)}
            </span>
          )}
          <span className="admin-subbar__spacer" />
          <button
            type="button"
            className="xp-btn xp-btn--small xp-btn--primary"
            disabled={busy !== null || !target}
            onClick={() => target && void saveEdit(target)}
          >
            {busy === "edit" ? "保存中…" : "保存"}
          </button>
        </div>
        {message && (
          <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
            {message}
          </div>
        )}
        <div className="admin-form">
          <label className="admin-field">
            <span>红方比分</span>
            <input
              className="xp-input"
              type="number"
              value={edit.red}
              onChange={(e) => setEdit({ ...edit, red: e.target.value })}
            />
          </label>
          <label className="admin-field">
            <span>蓝方比分</span>
            <input
              className="xp-input"
              type="number"
              value={edit.blue}
              onChange={(e) => setEdit({ ...edit, blue: e.target.value })}
            />
          </label>
          <div className="admin-field">
            <span className="admin-field__label">
              <span>赛季</span>
              {edit.season && (
                <button
                  type="button"
                  className="admin-link-action"
                  onClick={() => setEdit({ ...edit, season: "" })}
                >
                  清除
                </button>
              )}
            </span>
            <select
              className="xp-select"
              value={edit.season}
              onChange={(e) => setEdit({ ...edit, season: e.target.value })}
            >
              <option value="">未标注</option>
              {seasonFilter.options.map((option) => (
                <option key={option.value} value={option.value.toLowerCase()}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <label className="admin-field">
            <span>状态</span>
            <select
              className="xp-select"
              value={edit.status}
              onChange={(e) => setEdit({ ...edit, status: e.target.value })}
            >
              {STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-field admin-field--wide">
            <span>房间链接</span>
            <input
              className="xp-input"
              value={edit.link}
              onChange={(e) => setEdit({ ...edit, link: e.target.value })}
            />
          </label>
          <label className="admin-field admin-field--wide">
            <span>直播链接</span>
            <input
              className="xp-input"
              value={edit.stream}
              onChange={(e) => setEdit({ ...edit, stream: e.target.value })}
            />
          </label>
          <label className="admin-field admin-field--wide">
            <span>回放链接</span>
            <input
              className="xp-input"
              value={edit.replay}
              onChange={(e) => setEdit({ ...edit, replay: e.target.value })}
            />
          </label>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-panel">
      {message && (
        <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
          {message}
        </div>
      )}
      {(schedulesApi.error || rooms.error || players.error) && (
        <div className="admin-message admin-message--error">
          {schedulesApi.error ?? rooms.error ?? players.error}
        </div>
      )}
      <div className="admin-toolbar">
        <span className="xp-muted">共 {schedules.length} 场</span>
        <span className="xp-muted">赛季</span>
        <SeasonFilter
          value={seasonFilter.season}
          onChange={(value) => {
            seasonFilter.setSeason(value);
            setRoomId("");
          }}
          options={seasonFilter.options}
        />
        <span className="xp-muted">状态</span>
        <select
          className="xp-select"
          value={statusFilter}
          aria-label="按状态筛选赛程"
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option value="all">全部 ({seasonSchedules.length})</option>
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
          onClick={() => setAddOpen((v) => !v)}
        >
          新建赛程
        </button>
      </div>
      {addOpen && (
        <div className="admin-addbox">
          <div className="admin-form">
            <label className="admin-field">
              <span>房间</span>
              <select
                className="xp-select"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
              >
                <option value="">选择房间</option>
                {roomChoices.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.roomName}
                    {room.season ? ` · ${seasonLabel(settings, room.season)}` : ""} ·{" "}
                    {fmtDateTime(room.matchTime ?? room.matchDate)}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>红方</span>
              <select
                className="xp-select"
                value={player1}
                onChange={(e) => setPlayer1(e.target.value)}
              >
                <option value="">选择选手</option>
                {playerList.map((p) => (
                  <option key={p.osuId} value={p.osuId}>
                    {p.username}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>蓝方</span>
              <select
                className="xp-select"
                value={player2}
                onChange={(e) => setPlayer2(e.target.value)}
              >
                <option value="">选择选手</option>
                {playerList.map((p) => (
                  <option key={p.osuId} value={p.osuId}>
                    {p.username}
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
      {schedulesApi.loading && !schedulesApi.data && <LoadingPane text="正在获取赛程…" />}
      {schedulesApi.error && !schedulesApi.loading && (
        <ErrorPane message={schedulesApi.error} onRetry={schedulesApi.reload} />
      )}
      {!schedulesApi.error && (
        <div className="admin-table-wrap">
          <table className="xp-table admin-table">
            <thead>
              <tr>
                <th>时间</th>
                <th>房间</th>
                <th>对阵</th>
                <th>比分</th>
                <th>赛季</th>
                <th>状态</th>
                <th>链接</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {schedules.length === 0 && (
                <tr>
                  <td colSpan={8} className="admin-empty">
                    {seasonFilter.season === seasonFilter.all && statusFilter === "all"
                      ? "暂无赛程"
                      : "当前筛选条件下暂无赛程"}
                  </td>
                </tr>
              )}
              {schedules.map((schedule) => {
                const red = schedule.redScore;
                const blue = schedule.blueScore;
                const hasScore = red != null && blue != null;
                const p1Win = red != null && blue != null && red > blue;
                const p2Win = red != null && blue != null && blue > red;
                const season = schedule.season ?? schedule.room?.season ?? "";
                return (
                  <tr key={schedule.id}>
                    <td className="xp-nowrap">
                      {fmtDateTime(schedule.room?.matchTime ?? schedule.room?.matchDate)}
                    </td>
                    <td>{schedule.room?.roomName ?? "未分配房间"}</td>
                    <td>
                      <span
                        className={`admin-side admin-side--red${p1Win ? " is-winner" : ""}`}
                      >
                        {schedule.player1Username ?? "?"}
                      </span>{" "}
                      <span className="xp-muted">vs</span>{" "}
                      <span
                        className={`admin-side admin-side--blue${p2Win ? " is-winner" : ""}`}
                      >
                        {schedule.player2Username ?? "?"}
                      </span>
                    </td>
                    <td className="xp-nowrap">
                      {hasScore ? `${red} : ${blue}` : "—"}
                    </td>
                    <td>
                      {season ? (
                        <span className="admin-season-tag">
                          {seasonLabel(settings, season)}
                        </span>
                      ) : (
                        <span className="xp-muted">未标注</span>
                      )}
                    </td>
                    <td>
                      <span className={`admin-state admin-state--${schedule.status}`}>
                        {SCHEDULE_STATUS_LABEL[schedule.status] ?? schedule.status}
                      </span>
                    </td>
                    <td>
                      {schedule.matchLink || schedule.streamLink || schedule.replayLink ? (
                        <div className="admin-link-row">
                          {schedule.matchLink && (
                            <a
                              className="xp-link"
                              href={schedule.matchLink}
                              target="_blank"
                              rel="noreferrer"
                            >
                              房间
                            </a>
                          )}
                          {schedule.streamLink && (
                            <a
                              className="xp-link"
                              href={schedule.streamLink}
                              target="_blank"
                              rel="noreferrer"
                            >
                              直播
                            </a>
                          )}
                          {schedule.replayLink && (
                            <a
                              className="xp-link"
                              href={schedule.replayLink}
                              target="_blank"
                              rel="noreferrer"
                            >
                              回放
                            </a>
                          )}
                        </div>
                      ) : (
                        <span className="xp-muted">—</span>
                      )}
                    </td>
                    <td className="admin-row-actions">
                      <button
                        type="button"
                        className="xp-btn xp-btn--small"
                        onClick={() => openEdit(schedule)}
                      >
                        编辑
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
