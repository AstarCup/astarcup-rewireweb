import { useEffect, useMemo, useState } from "react";
import AdminConfirmBar from "@/components/admin/AdminConfirmBar";
import { ErrorPane, LoadingPane } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { ROOM_STATUS_LABEL, ROUND_OPTIONS, stageLabelOf } from "@/lib/roomStage";
import { SeasonFilter, useSeasonFilter } from "@/lib/seasonFilter";
import { useSystem } from "@/lib/system";
import { seasonLabel, type MatchRoom } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const MORNING_TIMES = ["10:00", "10:30", "11:00", "11:30", "12:00", "12:30"];
const AFTERNOON_TIMES = Array.from({ length: (22 - 13) * 2 + 1 }, (_, i) => {
  const total = 13 * 60 + i * 30;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
});
const BATCH_TIMES = [...MORNING_TIMES, ...AFTERNOON_TIMES];
const ROOM_STATUS_OPTIONS = Object.entries(ROOM_STATUS_LABEL).map(([value, label]) => ({
  value,
  label,
}));

const roomSeason = (room: MatchRoom) => room.season;

/** 有限并发：批量操作时限制同时在途的请求数 */
async function runLimited<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<void>,
): Promise<void> {
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      await worker(items[index], index);
    }
  });
  await Promise.all(runners);
}

export default function RoomsPanel() {
  const { settings } = useSystem();
  const roomsApi = useApi<MatchRoom[]>("/api/rooms?withSchedules=true");
  const seasonFilter = useSeasonFilter(roomsApi.data, roomSeason);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [roomName, setRoomName] = useState("");
  const [roundNumber, setRoundNumber] = useState("1");
  const [matchNumber, setMatchNumber] = useState("1");
  const [maxParticipants, setMaxParticipants] = useState("2");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [description, setDescription] = useState("");
  const [newSeason, setNewSeason] = useState("");
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchDate, setBatchDate] = useState("");
  const [batchStage, setBatchStage] = useState("1");
  const [batchSeason, setBatchSeason] = useState("");
  const [batchMax, setBatchMax] = useState("2");
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchProgress, setBatchProgress] = useState(0);
  const [batchTotal, setBatchTotal] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [batchDelBusy, setBatchDelBusy] = useState(false);
  const [batchDelProgress, setBatchDelProgress] = useState(0);
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<MatchRoom | null>(null);
  const [batchDeleteConfirm, setBatchDeleteConfirm] = useState(false);

  const seasonRooms = seasonFilter.filtered;
  const statusCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const room of seasonRooms) {
      counts.set(room.status, (counts.get(room.status) ?? 0) + 1);
    }
    return counts;
  }, [seasonRooms]);
  const rooms = useMemo(
    () =>
      statusFilter === "all"
        ? seasonRooms
        : seasonRooms.filter((room) => room.status === statusFilter),
    [seasonRooms, statusFilter],
  );
  const seasons = seasonFilter.options;
  const allRooms = roomsApi.data ?? [];
  const allSelected = rooms.length > 0 && rooms.every((room) => selectedIds.has(room.id));
  const defaultSeason = () =>
    (settings?.current_season ?? "").trim().toLowerCase() ||
    (seasonFilter.season === seasonFilter.all ? "" : seasonFilter.season) ||
    (seasons[0]?.value.toLowerCase() ?? "");

  // 数据或筛选变化后，移除已不在当前列表中的勾选，避免误删隐藏房间
  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set<number>();
      for (const room of rooms) if (prev.has(room.id)) next.add(room.id);
      return next.size === prev.size ? prev : next;
    });
  }, [rooms]);

  useEffect(() => {
    if (selectedIds.size === 0 && batchDeleteConfirm) setBatchDeleteConfirm(false);
  }, [selectedIds.size, batchDeleteConfirm]);

  const create = async () => {
    if (!roomName.trim() || !date || !time) {
      setMessageError(true);
      setMessage("请填写房间名称、日期与时间");
      return;
    }
    setBusy("add");
    setMessage(null);
    const res = await api.post("/api/rooms", {
      room_name: roomName.trim(),
      round_number: Number(roundNumber) || 1,
      match_date: `${date}T00:00:00`,
      match_time: `${date}T${time}:00`,
      match_number: Number(matchNumber) || 1,
      max_participants: Number(maxParticipants) || 2,
      description: description.trim() || null,
      season: newSeason || settings?.current_season || undefined,
    });
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已创建");
      setRoomName("");
      setDate("");
      setTime("");
      setDescription("");
      roomsApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const changeSeason = async (room: MatchRoom, next: string) => {
    setBusy(`season-${room.id}`);
    setMessage(null);
    const res = await api.patch(`/api/rooms/${room.id}`, { season: next });
    setBusy(null);
    if (res.ok) roomsApi.reload();
    else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const remove = async (room: MatchRoom) => {
    setBusy(`delete-${room.id}`);
    setMessage(null);
    const res = await api.delete(`/api/rooms/${room.id}`);
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已删除房间");
      setDeleteTarget(null);
      roomsApi.reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const toggleDeleteId = (id: number) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleDeleteAll = () =>
    setSelectedIds(allSelected ? new Set<number>() : new Set(rooms.map((room) => room.id)));

  const removeSelected = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBatchDelBusy(true);
    setBatchDelProgress(0);
    setMessage(null);
    let okCount = 0;
    let done = 0;
    await runLimited(ids, 4, async (id) => {
      const res = await api.delete(`/api/rooms/${id}`);
      if (res.ok) okCount += 1;
      done += 1;
      setBatchDelProgress(done);
    });
    setBatchDelBusy(false);
    const failed = ids.length - okCount;
    setMessageError(failed > 0);
    setMessage(
      `批量删除完成：成功 ${okCount} / ${ids.length}${
        failed > 0 ? `，失败 ${failed} 个` : ""
      }`,
    );
    setSelectedIds(new Set());
    setBatchDeleteConfirm(false);
    roomsApi.reload();
  };

  const batchCreate = async () => {
    if (!batchDate) {
      setMessageError(true);
      setMessage("请选择日期");
      return;
    }
    const targetSeason = (
      batchSeason ||
      settings?.current_season ||
      (seasonFilter.season === seasonFilter.all ? "" : seasonFilter.season)
    )
      .trim()
      .toLowerCase();
    if (!targetSeason) {
      setMessageError(true);
      setMessage("请选择赛季");
      return;
    }
    const stageLabel =
      ROUND_OPTIONS.find((option) => option.value === batchStage)?.label ?? batchStage;
    const taken = new Set(
      allRooms
        .filter((room) => (room.season ?? "").trim().toLowerCase() === targetSeason)
        .map((room) => (room.matchTime ?? "").slice(0, 16)),
    );
    const slots = BATCH_TIMES.map((t) => ({ time: t, key: `${batchDate}T${t}` })).filter(
      (slot) => !taken.has(slot.key),
    );
    const skipped = BATCH_TIMES.length - slots.length;
    if (slots.length === 0) {
      setMessageError(true);
      setMessage("所选日期的时段都已有房间，请换一天或先删除已有房间");
      return;
    }
    const maxMatchNumber = allRooms
      .filter(
        (room) =>
          (room.season ?? "").trim().toLowerCase() === targetSeason &&
          room.roundNumber === Number(batchStage),
      )
      .reduce((max, room) => Math.max(max, room.matchNumber), 0);
    const batchStart = maxMatchNumber + 1;
    setBatchBusy(true);
    setBatchProgress(0);
    setBatchTotal(slots.length);
    setMessage(null);
    let okCount = 0;
    let done = 0;
    await runLimited(slots, 4, async (slot, index) => {
      const res = await api.post("/api/rooms", {
        room_name: `${stageLabel} ${batchStart + index}`,
        round_number: Number(batchStage),
        match_date: `${batchDate}T00:00:00`,
        match_time: `${slot.key}:00`,
        match_number: batchStart + index,
        max_participants: Number(batchMax) || 2,
        description: null,
        season: targetSeason,
      });
      if (res.ok) okCount += 1;
      done += 1;
      setBatchProgress(done);
    });
    setBatchBusy(false);
    const failed = slots.length - okCount;
    setMessageError(failed > 0);
    setMessage(
      `批量新建完成：成功 ${okCount} / ${slots.length}${
        skipped > 0 ? `，跳过 ${skipped} 个已存在时段` : ""
      }${failed > 0 ? `，失败 ${failed} 个` : ""}`,
    );
    setBatchOpen(false);
    setBatchDate("");
    setBatchStage("1");
    setBatchMax("2");
    setBatchProgress(0);
    setBatchTotal(0);
    roomsApi.reload();
  };

  return (
    <div className="admin-panel">
      {message && (
        <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
          {message}
        </div>
      )}
      {deleteTarget && (
        <AdminConfirmBar
          text={`删除房间「${deleteTarget.roomName}」？此操作不可撤销，房间下的赛程、比分、对战与人员安排会一并删除。`}
          confirmLabel={busy === `delete-${deleteTarget.id}` ? "删除中…" : "删除"}
          busy={busy === `delete-${deleteTarget.id}`}
          onConfirm={() => void remove(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
      {batchDeleteConfirm && selectedIds.size > 0 && (
        <AdminConfirmBar
          text={`删除所选 ${selectedIds.size} 个房间？此操作不可撤销，房间下的赛程、比分、对战与人员安排会一并删除。`}
          confirmLabel={batchDelBusy ? "删除中…" : `删除 ${selectedIds.size} 个`}
          busy={batchDelBusy}
          onConfirm={() => void removeSelected()}
          onCancel={() => setBatchDeleteConfirm(false)}
        />
      )}
      <div className="admin-toolbar">
        <span className="xp-muted">共 {rooms.length} 个房间</span>
        <span className="xp-muted">赛季</span>
        <SeasonFilter
          value={seasonFilter.season}
          onChange={(value) => {
            seasonFilter.setSeason(value);
            setSelectedIds(new Set());
            setBatchDeleteConfirm(false);
            setDeleteTarget(null);
          }}
          options={seasons}
        />
        <span className="xp-muted">状态</span>
        <select
          className="xp-select"
          value={statusFilter}
          aria-label="按状态筛选房间"
          onChange={(event) => {
            setStatusFilter(event.target.value);
            setBatchDeleteConfirm(false);
            setDeleteTarget(null);
          }}
        >
          <option value="all">全部 ({seasonRooms.length})</option>
          {ROOM_STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label} ({statusCounts.get(option.value) ?? 0})
            </option>
          ))}
        </select>
        <span className="admin-toolbar__spacer" />
        <button
          type="button"
          className="xp-btn xp-btn--small"
          disabled={selectedIds.size === 0 || batchDelBusy || batchBusy}
          onClick={() => {
            setDeleteTarget(null);
            setBatchDeleteConfirm(true);
          }}
        >
          {batchDelBusy
            ? `删除中 ${batchDelProgress}/${selectedIds.size}`
            : `批量删除 (${selectedIds.size})`}
        </button>
        <button
          type="button"
          className="xp-btn xp-btn--small"
          disabled={batchBusy || batchDelBusy}
          onClick={() => {
            setBatchOpen((v) => !v);
            setBatchSeason((prev) => prev || defaultSeason());
          }}
        >
          批量新建
        </button>
        <button
          type="button"
          className="xp-btn xp-btn--small xp-btn--primary"
          onClick={() => {
            setAddOpen((v) => !v);
            setNewSeason((prev) => prev || defaultSeason());
          }}
        >
          新建房间
        </button>
      </div>
      {addOpen && (
        <div className="admin-addbox">
          <div className="admin-form">
            <label className="admin-field">
              <span>房间名称</span>
              <input
                className="xp-input"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>赛季</span>
              <select
                className="xp-select"
                value={newSeason}
                onChange={(e) => setNewSeason(e.target.value)}
              >
                {seasons.map((s) => (
                  <option key={s.value} value={s.value.toLowerCase()}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>日期</span>
              <input
                className="xp-input"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>时间</span>
              <select
                className="xp-select"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              >
                <option value="">选择时间</option>
                <optgroup label="早上">
                  {MORNING_TIMES.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="下午">
                  {AFTERNOON_TIMES.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </optgroup>
              </select>
            </label>
            <label className="admin-field">
              <span>阶段</span>
              <select
                className="xp-select"
                value={roundNumber}
                onChange={(e) => setRoundNumber(e.target.value)}
              >
                {ROUND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>场次</span>
              <input
                className="xp-input"
                type="number"
                value={matchNumber}
                onChange={(e) => setMatchNumber(e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>人数上限</span>
              <input
                className="xp-input"
                type="number"
                value={maxParticipants}
                onChange={(e) => setMaxParticipants(e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>备注</span>
              <input
                className="xp-input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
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
      {batchOpen && (
        <div className="admin-addbox">
          <div className="admin-form">
            <label className="admin-field">
              <span>日期</span>
              <input
                className="xp-input"
                type="date"
                value={batchDate}
                onChange={(e) => setBatchDate(e.target.value)}
              />
            </label>
            <label className="admin-field">
              <span>赛季</span>
              <select
                className="xp-select"
                value={batchSeason}
                onChange={(e) => setBatchSeason(e.target.value)}
              >
                {seasons.map((s) => (
                  <option key={s.value} value={s.value.toLowerCase()}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>阶段</span>
              <select
                className="xp-select"
                value={batchStage}
                onChange={(e) => setBatchStage(e.target.value)}
              >
                {ROUND_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-field">
              <span>人数上限</span>
              <input
                className="xp-input"
                type="number"
                value={batchMax}
                onChange={(e) => setBatchMax(e.target.value)}
              />
            </label>
            <div className="admin-cell-sub admin-field--wide">
              将按预设时段（{BATCH_TIMES[0]} ~ {BATCH_TIMES[BATCH_TIMES.length - 1]}，每
              30 分钟）创建 {BATCH_TIMES.length} 个房间，场次自动递增；同一天已有房间的时段会跳过。
            </div>
          </div>
          <div className="admin-toolbar">
            {batchBusy && (
              <span className="xp-muted">
                正在创建 {batchProgress}/{batchTotal}…
              </span>
            )}
            <span className="admin-toolbar__spacer" />
            <button
              type="button"
              className="xp-btn xp-btn--small xp-btn--primary"
              disabled={batchBusy || batchDelBusy}
              onClick={() => void batchCreate()}
            >
              {batchBusy ? "创建中…" : `一键新建 ${BATCH_TIMES.length} 个房间`}
            </button>
          </div>
        </div>
      )}

      {roomsApi.loading && !roomsApi.data && <LoadingPane text="正在获取房间…" />}
      {roomsApi.error && !roomsApi.loading && (
        <ErrorPane message={roomsApi.error} onRetry={roomsApi.reload} />
      )}
      {!roomsApi.error && (
        <div className="admin-table-wrap">
          <table className="xp-table admin-table">
            <thead>
              <tr>
                <th className="admin-check-col">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    disabled={rooms.length === 0}
                    aria-label="全选当前列表房间"
                    onChange={toggleDeleteAll}
                  />
                </th>
                <th>房间名称</th>
                <th>赛季</th>
                <th>阶段</th>
                <th>场次</th>
                <th>比赛时间</th>
                <th>人数</th>
                <th>状态</th>
                <th>预约</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {rooms.length === 0 && (
                <tr>
                  <td colSpan={10} className="admin-empty">
                    {seasonFilter.season === seasonFilter.all && statusFilter === "all"
                      ? "暂无房间"
                      : "当前筛选条件下暂无房间"}
                  </td>
                </tr>
              )}
              {rooms.map((room) => {
                const scheduleCount =
                  room.schedules?.length ?? room.scheduleIds?.length ?? 0;
                return (
                  <tr key={room.id}>
                    <td className="admin-check-col">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(room.id)}
                        aria-label={`选择房间 ${room.roomName}`}
                        onChange={() => toggleDeleteId(room.id)}
                      />
                    </td>
                    <td>
                      <strong>{room.roomName}</strong>
                      {room.description && (
                        <div className="admin-cell-sub">{room.description}</div>
                      )}
                    </td>
                    <td>
                      <select
                        className="xp-select"
                        value={(room.season ?? "").toLowerCase()}
                        disabled={busy !== null}
                        onChange={(e) => void changeSeason(room, e.target.value)}
                      >
                        {!room.season && <option value="">未设置</option>}
                        {seasons.map((s) => (
                          <option key={s.value} value={s.value.toLowerCase()}>
                            {seasonLabel(settings, s.value)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>{stageLabelOf(room)}</td>
                    <td>{room.matchNumber}</td>
                    <td className="xp-nowrap">
                      {fmtDateTime(room.matchTime ?? room.matchDate)}
                    </td>
                    <td>{room.maxParticipants}</td>
                    <td>
                      <span className={`admin-state admin-state--${room.status}`}>
                        {ROOM_STATUS_LABEL[room.status] ?? room.status}
                      </span>
                    </td>
                    <td>{scheduleCount > 0 ? scheduleCount : "—"}</td>
                    <td className="admin-row-actions">
                      <button
                        type="button"
                        className="xp-btn xp-btn--small"
                        disabled={busy !== null}
                        onClick={() => {
                          setBatchDeleteConfirm(false);
                          setDeleteTarget(room);
                        }}
                      >
                        {busy === `delete-${room.id}` ? "删除中…" : "删除"}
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
