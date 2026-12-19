import { useCallback, useEffect, useRef, useState } from "react";
import { UserAvatar } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { fmtDateTime } from "@/lib/format";
import { site } from "@/lib/site";
import type { MapComment, MapSelection } from "@/lib/types";
import Modal from "./Modal";

export default function CommentsDialog({
  map,
  onClose,
  onChange,
}: {
  map: MapSelection;
  onClose: () => void;
  onChange?: (mapId: number, comments: MapComment[]) => void;
}) {
  const [comments, setComments] = useState<MapComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [postBusy, setPostBusy] = useState(false);
  const [delBusy, setDelBusy] = useState<number | null>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await api.get<Record<string, MapComment[]>>(
      `/api/map-selections/comments?mapSelectionIds=${map.id}`,
    );
    setLoading(false);
    if (res.ok) {
      const list = res.data?.[String(map.id)] ?? Object.values(res.data ?? {}).flat();
      setComments(list);
      changeRef.current?.(map.id, list);
    } else {
      setError(res.error.message);
    }
  }, [map.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async () => {
    if (!text.trim() || postBusy) return;
    setPostBusy(true);
    setError(null);
    const res = await api.post(`/api/map-selections/${map.id}/comments`, {
      comment: text.trim(),
    });
    setPostBusy(false);
    if (res.ok) {
      setText("");
      void load();
    } else {
      setError(res.error.message);
    }
  };

  const remove = async (id: number) => {
    if (delBusy !== null) return;
    setDelBusy(id);
    setError(null);
    const res = await api.delete(`/api/map-selections/comments/${id}`);
    setDelBusy(null);
    if (res.ok) {
      const remaining = comments.filter((comment) => comment.id !== id);
      setComments(remaining);
      changeRef.current?.(map.id, remaining);
    } else {
      setError(res.error.message);
    }
  };

  return (
    <Modal
      title="选图评论"
      subtitle={`${[map.artist, map.title].filter(Boolean).join(" - ")} [${map.version}]`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="xp-btn xp-btn--small" onClick={onClose}>
            关闭
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small xp-btn--primary"
            onClick={() => void add()}
            disabled={postBusy || !text.trim()}
          >
            {postBusy ? "提交中…" : "提交"}
          </button>
        </>
      }
    >
      {error && <div className="admin-message admin-message--error">{error}</div>}
      <div className="mp-comments">
        {loading ? (
          <p className="xp-muted">加载评论中…</p>
        ) : comments.length === 0 ? (
          <p className="xp-muted">暂无评论。</p>
        ) : (
          comments.map((comment) => (
            <div key={comment.id} className="mp-comment-item">
              <UserAvatar
                src={comment.avatarUrl || (comment.userId ? site.urls.osuAvatar(comment.userId) : null)}
                size={28}
                alt={comment.username}
              />
              <div className="mp-comment-main">
                <div className="mp-comment-head">
                  <strong>{comment.username}</strong>
                  <span className="xp-muted">{fmtDateTime(comment.createdAt)}</span>
                  <button
                    type="button"
                    className="xp-linkbtn"
                    disabled={delBusy === comment.id}
                    onClick={() => void remove(comment.id)}
                  >
                    {delBusy === comment.id ? "…" : "删除"}
                  </button>
                </div>
                <p className="mp-comment-body">{comment.comment}</p>
              </div>
            </div>
          ))
        )}
      </div>
      <label className="admin-field mp-comment-field">
        <span>添加评论</span>
        <textarea
          className="mp-textarea"
          value={text}
          placeholder="写下评论…"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
    </Modal>
  );
}
