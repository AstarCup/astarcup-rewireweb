import { useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";

/** osu! 头像，加载失败时回退到 XP 用户图标 */
export function UserAvatar({
  src,
  size = 32,
  alt = "",
}: {
  src?: string | null;
  size?: number;
  alt?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <XpIcon name="user" size={size} className="avatar" />;
  }
  return (
    <img
      className="avatar"
      width={size}
      height={size}
      src={src}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}

export function LoadingPane({ text = "正在加载…" }: { text?: string }) {
  return (
    <div className="xp-state" role="status">
      <span className="xp-spinner" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

export function ErrorPane({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="xp-state xp-state--error" role="alert">
      <XpIcon name="about" size={28} />
      <div className="xp-state__text">
        <strong>无法获取数据</strong>
        <span className="xp-state__msg">{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="xp-btn" onClick={onRetry}>
          重试
        </button>
      )}
    </div>
  );
}

export function EmptyPane({ text }: { text: string }) {
  return (
    <div className="xp-state xp-state--empty">
      <XpIcon name="folder" size={34} />
      <span>{text}</span>
    </div>
  );
}

/** 需要登录才能继续的整页占位（报名、个人中心等） */
export function LoginPane({
  title = "未登录",
  hint = "使用 osu! 账号登录后继续",
  busy = false,
  error,
  onLogin,
}: {
  title?: string;
  hint?: string;
  busy?: boolean;
  error?: string | null;
  onLogin: () => void;
}) {
  return (
    <div className="xp-login-pane">
      <XpIcon name="user" size={58} />
      <strong>{title}</strong>
      <span className="xp-muted">{hint}</span>
      <button
        type="button"
        className="xp-btn xp-btn--primary"
        disabled={busy}
        onClick={onLogin}
      >
        {busy ? "正在跳转…" : "使用 osu! 登录"}
      </button>
      {error && <div className="xp-error">{error}</div>}
    </div>
  );
}
