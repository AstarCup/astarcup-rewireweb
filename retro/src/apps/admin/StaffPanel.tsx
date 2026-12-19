import { useEffect, useState } from "react";
import AdminConfirmBar from "@/components/admin/AdminConfirmBar";
import { ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { site } from "@/lib/site";
import type { StaffMember } from "@/lib/types";
import { useApi } from "@/lib/useApi";

interface StaffResponse {
  staff: StaffMember[];
}

interface Draft {
  category: string;
  position: string;
  sortOrder: string;
}

function toDraft(member: StaffMember): Draft {
  return {
    category: member.category ?? "",
    position: member.position ?? "",
    sortOrder: String(member.sortOrder ?? 0),
  };
}

export default function StaffPanel() {
  const { data, loading, error, reload } = useApi<StaffResponse>("/api/admin/staff");
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [newOsuId, setNewOsuId] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [newPosition, setNewPosition] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<StaffMember | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);

  // 重新拉取名单后丢弃旧草稿，避免服务端数据变化后残留过期编辑值
  useEffect(() => {
    if (data) setDrafts({});
  }, [data]);

  if (loading && !data) return <LoadingPane text="正在获取工作人员…" />;
  if (error && !loading) return <ErrorPane message={error} onRetry={reload} />;

  const members = data?.staff ?? [];
  const categoryCounts = new Map<string, number>();
  for (const member of members) {
    const category = member.category.trim();
    if (category) categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + 1);
  }
  const categories = Array.from(categoryCounts.entries()).sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
  const current = (member: StaffMember): Draft => drafts[member.id] ?? toDraft(member);
  const setDraft = (member: StaffMember, patch: Partial<Draft>) =>
    setDrafts((prev) => ({
      ...prev,
      [member.id]: { ...(prev[member.id] ?? toDraft(member)), ...patch },
    }));

  const add = async () => {
    if (!newOsuId.trim()) {
      setMessage("请填写 osuId");
      setMessageError(true);
      return;
    }
    setBusy("add");
    setMessage(null);
    const res = await api.post("/api/admin/staff", {
      osuId: newOsuId.trim(),
      category: newCategory.trim(),
      position: newPosition.trim(),
    });
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已添加");
      setNewOsuId("");
      setNewCategory("");
      setNewPosition("");
      reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const save = async (member: StaffMember) => {
    const draft = current(member);
    const sortOrder = Number(draft.sortOrder);
    setBusy(`save-${member.id}`);
    setMessage(null);
    const res = await api.patch(`/api/admin/staff/${member.id}`, {
      category: draft.category,
      position: draft.position,
      sortOrder: Number.isFinite(sortOrder) ? sortOrder : 0,
    });
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已保存");
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[member.id];
        return next;
      });
      reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const remove = async (member: StaffMember) => {
    setBusy(`delete-${member.id}`);
    setMessage(null);
    const res = await api.delete(`/api/admin/staff/${member.id}`);
    setBusy(null);
    if (res.ok) {
      setMessageError(false);
      setMessage("已移出名单");
      reload();
    } else {
      setMessageError(true);
      setMessage(res.error.message);
    }
  };

  const handleDelete = async () => {
    const target = deleteTarget;
    if (!target) return;
    await remove(target);
    setDeleteTarget(null);
  };

  return (
    <div className="admin-panel">
      <div className="admin-summary" aria-label="工作人员概览">
        <span className="admin-summary__item">
          成员 <strong>{members.length}</strong>
        </span>
        <span className="admin-summary__item">
          分类 <strong>{categories.length}</strong>
        </span>
        {categories.length > 0 && (
          <span className="admin-cat-chips">
            {categories.map(([category, count]) => (
              <span key={category} className="admin-cat-chip" title={`${category}：${count} 人`}>
                {category} <strong>{count}</strong>
              </span>
            ))}
          </span>
        )}
      </div>
      {message && (
        <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
          {message}
        </div>
      )}
      {deleteTarget && (
        <AdminConfirmBar
          text={`将 ${deleteTarget.name || deleteTarget.osuId} 移出工作人员名单？`}
          confirmLabel="移出"
          busy={busy !== null}
          onConfirm={() => void handleDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}
      <div className="admin-addbox">
        <div className="admin-add-grid">
          <label className="admin-mini-field">
            <span>osuId</span>
            <input
              className="xp-input"
              placeholder="osu! 用户 ID"
              value={newOsuId}
              onChange={(e) => setNewOsuId(e.target.value)}
            />
          </label>
          <label className="admin-mini-field">
            <span>分类</span>
            <input
              className="xp-input"
              placeholder="如 special"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            />
          </label>
          <label className="admin-mini-field">
            <span>职位</span>
            <input
              className="xp-input"
              placeholder="如 图池策划"
              value={newPosition}
              onChange={(e) => setNewPosition(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="xp-btn xp-btn--small xp-btn--primary admin-add-grid__btn"
            disabled={busy !== null}
            onClick={() => void add()}
          >
            {busy === "add" ? "添加中…" : "添加成员"}
          </button>
        </div>
      </div>
      <div className="admin-table-wrap">
        <table className="xp-table admin-table">
          <thead>
            <tr>
              <th>成员</th>
              <th>分类</th>
              <th>职位</th>
              <th>排序</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {members.length === 0 && (
              <tr>
                <td colSpan={5} className="admin-empty">
                  暂无工作人员
                </td>
              </tr>
            )}
            {members.map((member) => {
              const draft = current(member);
              const name = member.name || member.osuId;
              return (
                <tr key={member.id}>
                  <td>
                    <div className="player-cell">
                      <UserAvatar
                        src={member.avatarUrl || site.urls.osuAvatar(member.osuId)}
                        size={28}
                        alt={name}
                      />
                      <div className="player-cell__text">
                        <a
                          className="xp-link"
                          href={site.urls.osuUser(member.osuId)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {name}
                        </a>
                        <span className="xp-muted">{member.osuId}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <input
                      className="xp-input admin-cell-input"
                      value={draft.category}
                      onChange={(e) => setDraft(member, { category: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="xp-input admin-cell-input"
                      value={draft.position}
                      onChange={(e) => setDraft(member, { position: e.target.value })}
                    />
                  </td>
                  <td>
                    <input
                      className="xp-input admin-num-input"
                      type="number"
                      value={draft.sortOrder}
                      onChange={(e) => setDraft(member, { sortOrder: e.target.value })}
                    />
                  </td>
                  <td className="admin-row-actions">
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy !== null}
                      onClick={() => void save(member)}
                    >
                      {busy === `save-${member.id}` ? "保存中…" : "保存"}
                    </button>
                    <button
                      type="button"
                      className="xp-btn xp-btn--small"
                      disabled={busy !== null}
                      onClick={() => setDeleteTarget(member)}
                    >
                      {busy === `delete-${member.id}` ? "删除中…" : "删除"}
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
