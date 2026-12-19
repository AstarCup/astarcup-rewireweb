import { useEffect, type ReactNode } from "react";

export default function Modal({
  title,
  subtitle,
  onClose,
  children,
  footer,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="mp-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={wide ? "mp-modal window mp-modal--wide" : "mp-modal window"}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="title-bar">
          <div className="title-bar-text mp-modal-titles">
            <strong>{title}</strong>
            {subtitle && <span>{subtitle}</span>}
          </div>
          <div className="title-bar-controls">
            <button type="button" aria-label="关闭" title="关闭" onClick={onClose} />
          </div>
        </div>
        <div className="mp-modal-body">{children}</div>
        {footer && <div className="mp-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
