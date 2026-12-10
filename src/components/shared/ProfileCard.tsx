import type { ReactNode } from "react";
import UserAvatar from "@/components/UserAvatar";

/**
 * 封面 + 悬挂头像 + 名字/副标题的资料卡。
 * 选手报名卡与 staff 联系卡共用同一份布局，差异部分通过插槽传入。
 */
export default function ProfileCard({
  username,
  osuId,
  avatarUrl,
  coverUrl,
  subtitle,
  subtitleClassName,
  coverTopLeft,
  coverTopRight,
  footer,
}: {
  username: string;
  osuId: string;
  avatarUrl?: string | null;
  coverUrl?: string | null;
  subtitle?: ReactNode;
  subtitleClassName?: string;
  /** 封面左上角内容（如身份 chips / 世界与地区排名） */
  coverTopLeft?: ReactNode;
  /** 封面右上角内容（如报名状态徽章） */
  coverTopRight?: ReactNode;
  /** 名字下方的整行内容（如 g0v0 绑定信息） */
  footer?: ReactNode;
}) {
  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-2xl bg-(--pc-white) text-left shadow-[4px_4px_0px_rgba(0,0,0,0.08)] transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:shadow-[5px_5px_0px_rgba(0,0,0,0.12)]">
      <div className="relative h-32 w-full overflow-hidden bg-gradient-to-br from-pc-teal/40 to-pc-blue/40">
        {coverUrl && (
          <img
            src={coverUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-black/0 to-black/10" />
        {coverTopLeft && (
          <div className="absolute left-2 top-2 flex flex-col items-start gap-1">{coverTopLeft}</div>
        )}
        {coverTopRight && <div className="absolute right-2 top-2">{coverTopRight}</div>}
      </div>
      <div className="relative flex flex-1 flex-col px-3 pb-3 pt-2">
        <UserAvatar
          username={username}
          avatarUrl={avatarUrl}
          osuId={osuId}
          className="absolute -top-8 right-3 h-16 w-16 rounded-xl border-4 border-(--pc-white) bg-(--pc-paper) shadow-[2px_2px_0px_rgba(0,0,0,0.08)]"
          fallbackClassName="bg-pc-yellow/30 text-base font-bold text-(--pc-ink)"
          uppercase
        />
        <div className="min-w-0 pr-20">
          <p className="truncate text-[15px] font-bold leading-tight text-(--pc-ink)">{username}</p>
          {subtitle != null && (
            <p className={subtitleClassName ?? "mt-1 truncate text-xs text-(--pc-faint)"}>
              {subtitle}
            </p>
          )}
        </div>
        {footer}
      </div>
    </div>
  );
}
