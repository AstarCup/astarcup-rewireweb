import { useEffect, useMemo, useState } from "react";
import AdminConfirmBar from "@/components/admin/AdminConfirmBar";
import { ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { ROOM_STATUS_LABEL, stageLabelOf } from "@/lib/roomStage";
import { SeasonFilter, useSeasonFilter } from "@/lib/seasonFilter";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import {
  SCHEDULE_STATUS_LABEL,
  seasonLabel,
  type MatchRoom,
  type StaffRoomAssignment,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

const ROLES = [
  { value: "referee", label: "裁判" },
  { value: "commentator", label: "解说" },
  { value: "streamer", label: "主播" },
];

const ROLE_LABEL: Record<string, string> = Object.fromEntries(
  ROLES.map((role) => [role.value, role.label]),
);

const roomSeason = (room: MatchRoom) => room.season;

export default function AssignmentsPanel() {
  const { settings, user } = useSystem();
  const assignmentsApi = useApi<StaffRoomAssignment[]>("/api/staff/assignments");
  const roomsApi = useApi<MatchRoom[]>("/api/rooms?withSchedules=true");
  const assignments = assignmentsApi.data ?? [];
  const allRooms = roomsApi.data ?? [];
  const seasonFilter = useSeasonFilter(roomsApi.data, roomSeason);
  const [addOpen, setAddOpen] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [role, setRole] = useState("referee");
  const [staffOsuId, setStaffOsuId] = useState(user?.osuId ?? "");
  const [staffUsername, setStaffUsername] = useState(user?.username ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [roleBusy, setRoleBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<StaffRoomAssignment | null>(null);

  useEffect(() => {
    if (!user) return;
    setStaffOsuId((prev) => prev || user.osuId);
    setStaffUsername((prev) => prev || user.username);
  }, [user]);

  const roomById = useMemo(
    () => new Map(allRooms.map((room) => [room.id, room])),
    [allRooms],
  );
  /** 只展示当前赛季、且已经有玩家预约（存在赛程）的房间 */
  const eligibleRooms = useMemo(
    () => seasonFilter.filtered.filter((room) => (room.schedules?.length ?? 0) > 0),
    [seasonFilter.filtered],
  );
  const visibleAssignments = useMemo(() => {
    if (seasonFilter.season === seasonFilter.all) return assignments;
    return assignments.filter(
      (assignment) =>
        ((assignment.room ?? roomById.get(assignment.roomId))?.season ?? "")
          .trim()
          .toLowerCase() === seasonFilter.season,
    );
  }, [assignments, roomById, seasonFilter.season, seasonFilter.all]);

  useEffect(() => {
    if (!roomId) return;
    if (!eligibleRooms.some((room) => String(room.id) === roomId)) setRoomId("");
  }, [eligibleRooms, roomId]);

  // 按房间聚合安排：房间卡片上的职位按钮与已加入名单都从这里取
  const byRoom = useMemo(() => {
    const map = new Map<number, StaffRoomAssignment[]>();
    for (const assignment of visibleAssignments) {
      const arr = map.get(assignment.roomId) ?? [];
      arr.push(assignment);
      map.set(assignment.roomId, arr);
    }
    return map;
  }, [visibleAssignments]);

  const orphanCount = useMemo(
    () => assignments.filter((assignment) => !roomById.has(assignment.roomId)).length,
    [assignments, roomById],
  );
  const unassignedRoomCount = useMemo(
    () =>
      eligibleRooms.filter((room) => (byRoom.get(room.id)?.length ?? 0) === 0).length,
    [eligibleRooms, byRoom],
  );

  const add = async () => {
    const room = eligibleRooms.find((item) => String(item.id) === roomId);
    if (!room || !staffOsuId.trim() || !staffUsername.trim()) {
      setMessageError(true);
      setMessage("请选择房间并填写 staff 信息");
      return;
    }
    setBusy("add");
    setMessage(null);
    const res = await api.post("/api/staff/assignments", {
      roomId: room.id,
      staffOsuId: staffOsuId.trim(),
      staffUsername: staffUsername.trim(),
      staffRole: role,
    });
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已加入");
      setRoomId("");
      setAddOpen(false);
      assignmentsApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  /** 点职位 = 加入，再点 = 取消 */
  const toggleRole = async (room: MatchRoom, targetRole: string) => {
    if (!user) {
      setMessageError(true);
      setMessage("请先登录");
      return;
    }
    const key = `${room.id}-${targetRole}`;
    if (roleBusy === key) return;
    const mine = (byRoom.get(room.id) ?? []).find(
      (assignment) =>
        assignment.staffOsuId === user.osuId && assignment.role === targetRole,
    );
    setRoleBusy(key);
    setMessage(null);
    const res = mine
      ? await api.delete(`/api/staff/assignments/${mine.id}`)
      : await api.post("/api/staff/assignments", {
          roomId: room.id,
          staffOsuId: user.osuId,
          staffUsername: user.username,
          staffRole: targetRole,
        });
    setRoleBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage(mine ? `已取消${ROLE_LABEL[targetRole]}` : `已加入${ROLE_LABEL[targetRole]}`);
      assignmentsApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const remove = async (assignment: StaffRoomAssignment) => {
    setBusy(`delete-${assignment.id}`);
    setMessage(null);
    const res = await api.delete(`/api/staff/assignments/${assignment.id}`);
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已撤销安排");
      setRevokeTarget(null);
      assignmentsApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const loading =
    (assignmentsApi.loading && !assignmentsApi.data) ||
    (roomsApi.loading && !roomsApi.data);
  const error = assignmentsApi.error ?? roomsApi.error;
  const reloadAll = () => {
    assignmentsApi.reload();
    roomsApi.reload();
  };

  return (
    <div className="admin-panel">
      {message && (
        <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
          {message}
        </div>
      )}
      {revokeTarget && (
        <AdminConfirmBar
          text={`撤销 ${revokeTarget.staffUsername} 的${
            ROLE_LABEL[revokeTarget.role] ?? revokeTarget.role
          }安排（${
            revokeTarget.room?.roomName ??
            roomById.get(revokeTarget.roomId)?.roomName ??
            `#${revokeTarget.roomId}`
          }）？`}
          confirmLabel={busy === `delete-${revokeTarget.id}` ? "撤销中…" : "撤销"}
          busy={busy === `delete-${revokeTarget.id}`}
          onConfirm={() => void remove(revokeTarget)}
          onCancel={() => setRevokeTarget(null)}
        />
      )}
      <div className="admin-toolbar">
        <span className="xp-muted">
          共 {eligibleRooms.length} 个房间 · {visibleAssignments.length} 条安排 ·{" "}
          {unassignedRoomCount} 个房间待分配
        </span>
        <span className="xp-muted">赛季</span>
        <SeasonFilter
          value={seasonFilter.season}
          onChange={(value) => {
            seasonFilter.setSeason(value);
            setRoomId("");
            setRevokeTarget(null);
          }}
          options={seasonFilter.options}
        />
        <span className="admin-toolbar__spacer" />
        <button
          type="button"
          className="xp-btn xp-btn--small xp-btn--primary"
          onClick={() => setAddOpen((v) => !v)}
        >
          {addOpen ? "收起申请" : "申请加入房间"}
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
                {eligibleRooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    {room.roomName} · {fmtDateTime(room.matchTime ?? room.matchDate)}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>职位</span>
              <select className="xp-select" value={role} onChange={(e) => setRole(e.target.value)}>
                {ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>osuId</span>
              <input
                className="xp-input"
                value={staffOsuId}
                onChange={(e) => setStaffOsuId(e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>用户名</span>
              <input
                className="xp-input"
                value={staffUsername}
                onChange={(e) => setStaffUsername(e.target.value)}
              />
            </label>
          </div>
          <div className="admin-toolbar">
            <span className="admin-toolbar__spacer" />
            <button
              type="button"
              className="xp-btn xp-btn--small xp-btn--primary"
              disabled={busy !== null}
              onClick={() => void add()}
            >
              {busy === "add" ? "提交中…" : "提交"}
            </button>
          </div>
        </div>
      )}

      {loading && <LoadingPane text="正在获取房间与人员安排…" />}
      {!loading && error && <ErrorPane message={error} onRetry={reloadAll} />}
      {!loading && !error && (
        <>
          <div className="admin-sectionbar">
            <span>房间安排</span>
            <span className="xp-muted">仅显示已有玩家预约的房间</span>
          </div>
          {eligibleRooms.length === 0 ? (
            <div className="admin-room-empty">
              {seasonFilter.season === seasonFilter.all
                ? "还没有玩家预约的房间。"
                : "当前赛季还没有玩家预约的房间。"}
            </div>
          ) : (
            <div className="admin-room-grid">
              {eligibleRooms.map((room) => {
                const people = byRoom.get(room.id) ?? [];
                return (
                  <div key={room.id} className="admin-room-card">
                    <div className="admin-room-card__head">
                      <strong>{room.roomName}</strong>
                      <span className={`admin-state admin-state--${room.status}`}>
                        {ROOM_STATUS_LABEL[room.status] ?? room.status}
                      </span>
                    </div>
                    <div className="admin-room-card__meta">
                      {stageLabelOf(room)} · {fmtDateTime(room.matchTime ?? room.matchDate)}
                      {room.season ? ` · ${seasonLabel(settings, room.season)}` : ""}
                    </div>

                    {(room.schedules ?? []).length > 0 && (
                      <div className="admin-room-schedules">
                        {(room.schedules ?? []).map((schedule) => (
                          <div key={schedule.id} className="admin-schedule-line">
                            <UserAvatar
                              src={
                                schedule.player1OsuId
                                  ? site.urls.osuAvatar(schedule.player1OsuId)
                                  : null
                              }
                              size={20}
                              alt={schedule.player1Username ?? ""}
                            />
                            <span className="admin-side admin-side--red">
                              {schedule.player1Username ?? "?"}
                            </span>
                            <span className="xp-muted">vs</span>
                            <span className="admin-side admin-side--blue">
                              {schedule.player2Username ?? "?"}
                            </span>
                            <UserAvatar
                              src={
                                schedule.player2OsuId
                                  ? site.urls.osuAvatar(schedule.player2OsuId)
                                  : null
                              }
                              size={20}
                              alt={schedule.player2Username ?? ""}
                            />
                            {schedule.redScore != null && schedule.blueScore != null && (
                              <span className="admin-cell-sub">
                                {schedule.redScore} : {schedule.blueScore}
                              </span>
                            )}
                            <span className={`admin-state admin-state--${schedule.status}`}>
                              {SCHEDULE_STATUS_LABEL[schedule.status] ?? schedule.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="admin-role-chips">
                      {ROLES.map((r) => {
                        const count = people.filter(
                          (assignment) => assignment.role === r.value,
                        ).length;
                        const mine = people.some(
                          (assignment) =>
                            assignment.role === r.value &&
                            assignment.staffOsuId === user?.osuId,
                        );
                        const key = `${room.id}-${r.value}`;
                        return (
                          <button
                            key={r.value}
                            type="button"
                            onClick={() => void toggleRole(room, r.value)}
                            disabled={roleBusy === key}
                            title={mine ? "点击取消加入" : `点击加入${r.label}`}
                            className={`admin-role-chip${mine ? " is-joined" : ""}`}
                          >
                            {r.label} {count}
                            {mine && <span className="admin-role-chip__mine">已加入 ✓</span>}
                          </button>
                        );
                      })}
                    </div>

                    {people.length > 0 ? (
                      <div className="admin-people">
                        {people.map((assignment) => (
                          <span key={assignment.id} className="admin-person-pill">
                            <UserAvatar
                              src={site.urls.osuAvatar(assignment.staffOsuId)}
                              size={18}
                              alt={assignment.staffUsername}
                            />
                            <span className="admin-person-pill__name">
                              {assignment.staffUsername}
                            </span>
                            <span className="xp-muted">
                              {ROLE_LABEL[assignment.role] ?? assignment.role}
                            </span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="admin-role-empty">暂无人加入，点上面的职位即可加入</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="admin-sectionbar">
            <span>人员安排列表</span>
            <span className="xp-muted">共 {visibleAssignments.length} 条</span>
          </div>
          <div className="admin-table-wrap">
            <table className="xp-table admin-table">
              <thead>
                <tr>
                  <th>房间</th>
                  <th>Staff</th>
                  <th>职位</th>
                  <th>赛季</th>
                  <th>安排时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {visibleAssignments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="admin-empty">
                      暂无人员安排
                    </td>
                  </tr>
                )}
                {visibleAssignments.map((assignment) => {
                  const room = assignment.room ?? roomById.get(assignment.roomId) ?? null;
                  return (
                    <tr key={assignment.id}>
                      <td>
                        {room ? (
                          <div className="admin-cell-stack">
                            <span>{room.roomName}</span>
                            <span className="admin-cell-sub">
                              {fmtDateTime(room.matchTime ?? room.matchDate)}
                            </span>
                          </div>
                        ) : (
                          <span className="xp-muted">#{assignment.roomId}（房间不存在）</span>
                        )}
                      </td>
                      <td>
                        <div className="player-cell">
                          <UserAvatar
                            src={site.urls.osuAvatar(assignment.staffOsuId)}
                            size={26}
                            alt={assignment.staffUsername}
                          />
                          <div className="admin-cell-stack">
                            <a
                              className="xp-link"
                              href={site.urls.osuUser(assignment.staffOsuId)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {assignment.staffUsername}
                            </a>
                            <span className="admin-cell-sub">
                              osuId: {assignment.staffOsuId}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`admin-role-tag admin-role-tag--${assignment.role}`}>
                          {ROLE_LABEL[assignment.role] ?? assignment.role}
                        </span>
                      </td>
                      <td>
                        {room?.season ? (
                          seasonLabel(settings, room.season)
                        ) : (
                          <span className="xp-muted">—</span>
                        )}
                      </td>
                      <td className="xp-nowrap">{fmtDateTime(assignment.createdAt)}</td>
                      <td className="admin-row-actions">
                        <button
                          type="button"
                          className="xp-btn xp-btn--small"
                          disabled={busy !== null}
                          onClick={() => setRevokeTarget(assignment)}
                        >
                          {busy === `delete-${assignment.id}` ? "撤销中…" : "撤销"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {orphanCount > 0 && (
            <p className="admin-orphan-note">
              {orphanCount} 条安排与现存房间不匹配（房间可能已删除）。
            </p>
          )}
        </>
      )}
    </div>
  );
}
