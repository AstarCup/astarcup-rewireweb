import { useState } from "react";
import { ErrorPane, LoadingPane } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import type { ScheduledTask } from "@/lib/types";
import { useApi } from "@/lib/useApi";

interface TaskResponse {
  tasks: ScheduledTask[];
}

interface Draft {
  enabled: boolean;
  intervalSecs: string;
  startTime: string;
  runAmount: string;
  staleHours: string;
}

function toDraft(task: ScheduledTask): Draft {
  return {
    enabled: task.enabled,
    intervalSecs: String(task.intervalSecs),
    startTime: task.startTime,
    runAmount: String(task.runAmount),
    staleHours:
      typeof task.params?.stale_hours === "number" ? String(task.params.stale_hours) : "",
  };
}

function formatInterval(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "";
  const total = Math.round(seconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} 天`);
  if (hours) parts.push(`${hours} 小时`);
  if (minutes) parts.push(`${minutes} 分钟`);
  if (secs) parts.push(`${secs} 秒`);
  return parts.join(" ");
}

export default function TasksPanel() {
  const { data, loading, error, reload } = useApi<TaskResponse>("/api/admin/scheduled-tasks");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);

  if (loading && !data) return <LoadingPane text="正在获取计划任务…" />;
  if (error && !loading) return <ErrorPane message={error} onRetry={reload} />;

  const tasks = data?.tasks ?? [];
  let enabledCount = 0;
  for (const task of tasks) {
    const draft = drafts[task.name];
    if (draft ? draft.enabled : task.enabled) enabledCount++;
  }
  const disabledCount = tasks.length - enabledCount;

  const current = (task: ScheduledTask): Draft => drafts[task.name] ?? toDraft(task);
  const setDraft = (name: string, patch: Partial<Draft>) =>
    setDrafts((prev) => ({
      ...prev,
      [name]: { ...(prev[name] ?? toDraft(tasks.find((t) => t.name === name)!)), ...patch },
    }));

  const save = async (task: ScheduledTask) => {
    const draft = current(task);
    const intervalSecs = Number(draft.intervalSecs);
    const runAmount = Number(draft.runAmount);
    const hasStaleHours = task.params?.stale_hours !== undefined;
    if (!Number.isFinite(intervalSecs) || intervalSecs < 1) {
      setMessage("间隔秒数必须 ≥ 1");
      setMessageError(true);
      return;
    }
    if (!Number.isFinite(runAmount) || runAmount < 1) {
      setMessage("执行次数必须 ≥ 1");
      setMessageError(true);
      return;
    }
    if (hasStaleHours) {
      const staleHours = Number(draft.staleHours);
      if (!Number.isFinite(staleHours) || staleHours < 1) {
        setMessage("刷新阈值必须 ≥ 1");
        setMessageError(true);
        return;
      }
    }
    const staleHours = hasStaleHours ? Number(draft.staleHours) : undefined;
    setBusy(`save-${task.name}`);
    setMessage(null);
    const res = await api.patch(`/api/admin/scheduled-tasks/${encodeURIComponent(task.name)}`, {
      enabled: draft.enabled,
      intervalSecs,
      startTime: draft.startTime,
      runAmount,
      params: hasStaleHours
        ? { ...(task.params ?? {}), stale_hours: staleHours }
        : (task.params ?? {}),
    });
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已保存");
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[task.name];
        return next;
      });
      reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const runNow = async (task: ScheduledTask) => {
    setBusy(`run-${task.name}`);
    setMessage(null);
    const res = await api.post<{ note?: string }>(
      `/api/admin/scheduled-tasks/${encodeURIComponent(task.name)}/run`,
    );
    setBusy(null);
    if (res.ok) {
      const note = res.data?.note ?? res.message;
      setMessageError(false);
      setMessage(note ? `已执行：${note}` : "已执行");
      reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-summary" aria-label="计划任务概览">
        <span className="admin-summary__item">
          任务 <strong>{tasks.length}</strong>
        </span>
        <span className="admin-summary__item admin-summary__item--ok">
          已启用 <strong>{enabledCount}</strong>
        </span>
        <span className="admin-summary__item">
          已停用 <strong>{disabledCount}</strong>
        </span>
      </div>
      {message && (
        <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
          {message}
        </div>
      )}
      <div className="admin-table-wrap">
        <table className="xp-table admin-table">
          <thead>
            <tr>
              <th>任务</th>
              <th>启用</th>
              <th>间隔（秒）</th>
              <th>开始时间</th>
              <th>执行次数</th>
              <th>刷新阈值（小时）</th>
              <th>上次执行</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {tasks.length === 0 && (
              <tr>
                <td colSpan={8} className="admin-empty">
                  暂无计划任务
                </td>
              </tr>
            )}
            {tasks.map((task) => {
              const draft = current(task);
              const intervalHint = formatInterval(Number(draft.intervalSecs));
              return (
                <tr key={task.name}>
                  <td>
                    <strong>{task.title || task.name}</strong>
                    <div className="xp-muted">{task.name}</div>
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={draft.enabled}
                      onChange={(e) => setDraft(task.name, { enabled: e.target.checked })}
                      aria-label={`启用 ${task.name}`}
                    />
                  </td>
                  <td>
                    <div className="admin-inline">
                      <input
                        className="xp-input admin-num-input"
                        type="number"
                        value={draft.intervalSecs}
                        onChange={(e) => setDraft(task.name, { intervalSecs: e.target.value })}
                      />
                      {intervalHint && (
                        <span className="xp-muted admin-interval-hint">{intervalHint}</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <input
                      className="xp-input admin-time-input"
                      value={draft.startTime}
                      placeholder="HH:MM"
                      onChange={(e) => setDraft(task.name, { startTime: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="xp-input admin-num-input"
                      type="number"
                      value={draft.runAmount}
                      onChange={(e) => setDraft(task.name, { runAmount: e.target.value })}
                    />
                  </td>
                  <td>
                    {task.params?.stale_hours !== undefined ? (
                      <input
                        className="xp-input admin-num-input"
                        type="number"
                        min={1}
                        value={draft.staleHours}
                        aria-label={`刷新阈值 ${task.name}`}
                        onChange={(e) => setDraft(task.name, { staleHours: e.target.value })}
                      />
                    ) : (
                      <span className="xp-muted">—</span>
                    )}
                  </td>
                  <td>
                    <div>{task.lastRunAt ? fmtDateTime(task.lastRunAt) : "未执行"}</div>
                    {task.lastRunNote && (
                      <div className="xp-muted admin-note">{task.lastRunNote}</div>
                    )}
                  </td>
                  <td className="admin-row-actions">
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy !== null}
                      onClick={() => void save(task)}
                    >
                      {busy === `save-${task.name}` ? "保存中…" : "保存"}
                    </button>
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy !== null}
                      onClick={() => void runNow(task)}
                    >
                      {busy === `run-${task.name}` ? "执行中…" : "立即执行"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
