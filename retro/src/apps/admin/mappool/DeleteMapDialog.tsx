import type { MapSelection } from "@/lib/types";
import Modal from "./Modal";

export default function DeleteMapDialog({
  map,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  map: MapSelection;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      title="删除选图"
      subtitle={`${[map.artist, map.title].filter(Boolean).join(" - ")} [${map.version}]`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            onClick={onClose}
            disabled={busy}
          >
            取消
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small xp-btn--primary"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? "删除中…" : "确认删除"}
          </button>
        </>
      }
    >
      {error && <div className="admin-message admin-message--error">{error}</div>}
      <p className="mp-delete-text">
        确定删除「{[map.artist, map.title].filter(Boolean).join(" - ") || map.title}」吗？此操作不可撤销。
      </p>
    </Modal>
  );
}
