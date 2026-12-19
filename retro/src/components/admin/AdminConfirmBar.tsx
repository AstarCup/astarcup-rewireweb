import type { ReactNode } from "react";

/** 事务后台内联确认条：替代浏览器原生 confirm，保持 XP 窗口风格。 */
export default function AdminConfirmBar({
  text,
  confirmLabel = "删除",
  busy = false,
  onConfirm,
  onCancel,
}: {
  text: ReactNode;
  confirmLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="admin-confirmbar" role="alertdialog" aria-label="确认操作">
      <span>{text}</span>
      <span className="admin-confirmbar__spacer" />
      <button
        type="button"
        className="xp-btn xp-btn--small"
        disabled={busy}
        onClick={onCancel}
      >
        取消
      </button>
      <button
        type="button"
        className="xp-btn xp-btn--small xp-btn--primary"
        disabled={busy}
        onClick={onConfirm}
      >
        {confirmLabel}
      </button>
    </div>
  );
}
