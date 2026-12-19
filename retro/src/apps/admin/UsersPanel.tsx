import { useMemo, useState } from "react";
import AdminConfirmBar from "@/components/admin/AdminConfirmBar";
import { ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { api, type ApiResult } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import { REG_STATUS_LABEL, seasonLabel, type AdminUserStub } from "@/lib/types";
import { useApi } from "@/lib/useApi";

const GROUPS = [
  { value: "all", label: "全部分组" },
  { value: "player", label: "玩家" },
  { value: "admin", label: "管理员" },
];

const STATUS_FILTERS = [
  { value: "all", label: "全部状态" },
  { value: "not_registered", label: "未报名" },
  { value: "registered", label: "待审核" },
  { value: "approved", label: "已通过" },
];

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 回退到 execCommand
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

export default function UsersPanel() {
  const { settings } = useSystem();
  const { data, loading, error, reload } = useApi<AdminUserStub[]>("/api/admin/users");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("all");
  const [seasonFilter, setSeasonFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState<AdminUserStub | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const users = useMemo(() => data ?? [], [data]);

  const summary = useMemo(() => {
    let approved = 0;
    let registered = 0;
    let notRegistered = 0;
    let admins = 0;
    for (const u of users) {
      const status = u.registrationStatus ?? "not_registered";
      if (status === "approved") approved++;
      else if (status === "registered") registered++;
      else notRegistered++;
      if (u.userGroup === "admin") admins++;
    }
    return { total: users.length, approved, registered, notRegistered, admins };
  }, [users]);

  const seasonChoices = useMemo(() => {
    const set = new Set<string>();
    for (const u of users) for (const s of u.season ?? []) if (s) set.add(s);
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [users]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (group !== "all" && u.userGroup !== group) return false;
      if (seasonFilter !== "all" && !(u.season ?? []).includes(seasonFilter)) return false;
      if (
        statusFilter !== "all" &&
        (u.registrationStatus ?? "not_registered") !== statusFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.osuId.toLowerCase().includes(q) ||
        (u.qq ?? "").toLowerCase().includes(q) ||
        u.userGroup.toLowerCase().includes(q)
      );
    });
  }, [users, search, group, seasonFilter, statusFilter]);

  const act = async (key: string, fn: () => Promise<ApiResult<unknown>>): Promise<boolean> => {
    setBusy(key);
    setMessage(null);
    const res = await fn();
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("操作成功");
      reload();
      return true;
    } else {
      setMessageError(true);
      setMessage(res.error.message);
      return false;
    }
  };

  const copy = async (text: string, label: string) => {
    const ok = await copyText(text);
    setMessageError(!ok);
    setMessage(ok ? `已复制 ${label}` : "复制失败");
  };

  const batchReset = async () => {
    const list = filtered;
    if (list.length === 0) return;
    setBusy("batch-reset");
    setMessage(null);
    const results = await mapLimit(list, 5, (u) =>
      api.patch(`/api/admin/users/${u.osuId}`, { registrationStatus: "not_registered" }),
    );
    setBusy(null);
    const ok = results.filter((r) => r.ok).length;
    setMessageError(ok !== list.length);
    setMessage(
      ok === list.length ? `已将 ${list.length} 人改为未报名` : `部分失败：成功 ${ok}/${list.length}`,
    );
    reload();
  };

  const handleDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    await act(`delete-${target.osuId}`, () => api.delete(`/api/admin/users/${target.osuId}`));
    setDeleteTarget(null);
  };

  const hasFilters =
    search.trim() !== "" ||
    group !== "all" ||
    seasonFilter !== "all" ||
    statusFilter !== "all";

  const clearFilters = () => {
    setSearch("");
    setGroup("all");
    setSeasonFilter("all");
    setStatusFilter("all");
  };

  if (loading && !data) return <LoadingPane text="正在获取用户…" />;
  if (error && !loading) return <ErrorPane message={error} onRetry={reload} />;

  return (
    <div className="admin-panel">
      <div className="admin-summary" aria-label="用户概览">
        <span className="admin-summary__item">
          全部用户 <strong>{summary.total}</strong>
        </span>
        <span className="admin-summary__item admin-summary__item--ok">
          已通过 <strong>{summary.approved}</strong>
        </span>
        <span className="admin-summary__item admin-summary__item--wait">
          待审核 <strong>{summary.registered}</strong>
        </span>
        <span className="admin-summary__item">
          未报名 <strong>{summary.notRegistered}</strong>
        </span>
        <span className="admin-summary__item admin-summary__item--admin">
          管理员 <strong>{summary.admins}</strong>
        </span>
      </div>
      <div className="admin-toolbar">
        <input
          className="xp-input admin-search"
          type="search"
          placeholder="搜索用户名 / osuId / QQ / 分组"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="xp-select"
          value={seasonFilter}
          onChange={(e) => setSeasonFilter(e.target.value)}
          aria-label="按赛季筛选"
        >
          <option value="all">全部赛季</option>
          {seasonChoices.map((s) => (
            <option key={s} value={s}>
              {seasonLabel(settings, s)}
            </option>
          ))}
        </select>
        <select
          className="xp-select"
          value={group}
          onChange={(e) => setGroup(e.target.value)}
          aria-label="按分组筛选"
        >
          {GROUPS.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </select>
        <select
          className="xp-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="按报名状态筛选"
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <span className="xp-muted">
          共 {users.length} 人 · 筛选结果 {filtered.length} 人
        </span>
        <button
          type="button"
          className="xp-btn xp-btn--small"
          disabled={busy !== null || filtered.length === 0}
          onClick={() => void batchReset()}
        >
          {busy === "batch-reset" ? "处理中…" : "一键全部改成未报名"}
        </button>
        {hasFilters && (
          <button type="button" className="xp-btn xp-btn--small" onClick={clearFilters}>
            清除筛选
          </button>
        )}
      </div>
      {message && (
        <div className={`admin-message${messageError ? " admin-message--error" : ""}`}>
          {message}
        </div>
      )}
      {deleteTarget && (
        <AdminConfirmBar
          text={`删除用户「${deleteTarget.username}」？此操作不可撤销。`}
          confirmLabel="删除"
          busy={busy !== null}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
      <div className="admin-table-wrap">
        <table className="xp-table admin-table">
          <thead>
            <tr>
              <th>用户</th>
              <th>QQ</th>
              <th>分组</th>
              <th>赛季</th>
              <th>报名状态</th>
              <th>注册时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="admin-empty">
                  没有匹配的用户
                </td>
              </tr>
            )}
            {filtered.map((u) => {
              const status = u.registrationStatus ?? "not_registered";
              const qq = u.qq ?? "";
              const seasons = u.season ?? [];
              return (
                <tr key={u.osuId}>
                  <td>
                    <div className="player-cell">
                      <UserAvatar
                        src={u.avatarUrl || site.urls.osuAvatar(u.osuId)}
                        size={28}
                        alt={u.username}
                      />
                      <div className="player-cell__text">
                        <a
                          className="xp-link"
                          href={site.urls.osuUser(u.osuId)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {u.username}
                        </a>
                        <button
                          type="button"
                          className="admin-copy admin-copy--muted"
                          title="点击复制 osuId"
                          onClick={() => void copy(u.osuId, "osuId")}
                        >
                          {u.osuId}
                        </button>
                      </div>
                    </div>
                  </td>
                  <td>
                    {qq ? (
                      <button
                        type="button"
                        className="admin-copy"
                        title="点击复制 QQ"
                        onClick={() => void copy(qq, "QQ")}
                      >
                        {qq}
                      </button>
                    ) : (
                      <span className="xp-muted">—</span>
                    )}
                  </td>
                  <td>
                    <select
                      className="xp-select"
                      value={u.userGroup}
                      disabled={busy !== null}
                      onChange={(e) =>
                        void act(`group-${u.osuId}`, () =>
                          api.patch(`/api/admin/users/${u.osuId}`, { userGroup: e.target.value }),
                        )
                      }
                    >
                      <option value="player">玩家</option>
                      <option value="admin">管理员</option>
                    </select>
                  </td>
                  <td>
                    {seasons.length > 0 ? (
                      <div className="admin-season-chips">
                        {seasons.map((s) => (
                          <span key={s} className="admin-season-chip" title={s}>
                            {seasonLabel(settings, s)}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="xp-muted">—</span>
                    )}
                  </td>
                  <td>
                    <select
                      className="xp-select"
                      value={status}
                      disabled={busy !== null}
                      onChange={(e) =>
                        void act(`status-${u.osuId}`, () =>
                          api.patch(`/api/admin/users/${u.osuId}`, {
                            registrationStatus: e.target.value,
                          }),
                        )
                      }
                    >
                      {Object.entries(REG_STATUS_LABEL).map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="xp-nowrap">{fmtDateTime(u.createdAt)}</td>
                  <td className="admin-row-actions">
                    {status !== "approved" && (
                      <button
                        type="button"
                        className="xp-btn xp-btn--small xp-btn--primary"
                        disabled={busy !== null}
                        onClick={() =>
                          void act(`approve-${u.osuId}`, () =>
                            api.post(`/api/admin/users/${u.osuId}/approve`),
                          )
                        }
                      >
                        通过
                      </button>
                    )}
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy !== null}
                      onClick={() => setDeleteTarget(u)}
                    >
                      删除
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
