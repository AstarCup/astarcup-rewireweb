import type { CSSProperties, ReactNode } from "react";
import UserAvatar from "@/components/UserAvatar";
import ClanBadge from "@/components/shared/ClanBadge";
import { splitPlayerName } from "@/lib/utils";

const ACCENTS = [
  "var(--pc-teal)",
  "var(--pc-yellow)",
  "var(--pc-blue)",
  "var(--pc-primary)",
] as const;
const TILTS = [-0.55, 0.35, -0.2, 0.6] as const;

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * 封面 + 悬挂头像 + 名字/副标题的纸质资料卡。
 * 与选手名单卡片共用同一套视觉语言：照片纸框、叠层底纸、名字上方的战队纸签。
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
  const seed = hashString(osuId);
  const accent = ACCENTS[seed % ACCENTS.length];
  const tilt = TILTS[seed % TILTS.length];
  const { name, tag } = splitPlayerName(username);

  return (
    <div
      className="paper-ticket paper-ticket--lift group/card flex h-full w-full flex-col text-left"
      style={
        {
          "--paper-accent": accent,
          "--paper-tilt": `${tilt}deg`,
          "--roster-accent": accent,
        } as CSSProperties
      }
    >
      {/* 封面：一张带白边的照片，叠在底纸之上 */}
      <div className="p-2.5 pb-0">
        <div className="roster-card__cover-fallback relative h-32 w-full overflow-hidden rounded-[7px_7px_18px_7px] border-2 border-(--pc-border) sm:h-36">
          {coverUrl && (
            <img
              src={coverUrl}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2d2d2d]/35 via-transparent to-[#2d2d2d]/10" />
          {coverTopLeft && (
            <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
              {coverTopLeft}
            </div>
          )}
          {coverTopRight && <div className="absolute top-2 right-2">{coverTopRight}</div>}
        </div>
      </div>

      <div className="relative z-[2] -mt-7 flex flex-1 items-end gap-3 px-4 pb-4">
        <span className="relative shrink-0">
          <span
            aria-hidden
            className="absolute inset-0 translate-x-1 translate-y-1 rounded-full bg-[var(--paper-accent)]"
          />
          <UserAvatar
            username={name}
            avatarUrl={avatarUrl}
            osuId={osuId}
            className="relative h-[60px] w-[60px] border-[3px] border-(--pc-white) shadow-[2px_2px_0px_rgba(0,0,0,0.12)]"
            fallbackClassName="bg-pc-yellow/30 text-lg font-black text-(--pc-ink)"
            uppercase
          />
        </span>
        <div className="relative min-w-0 flex-1 pb-0.5">
          {tag && (
            <ClanBadge
              tag={tag}
              accent={accent}
              className="absolute bottom-full left-0 z-10 mb-1 -rotate-2"
            />
          )}
          <p className="truncate text-[18px] leading-tight font-black text-(--pc-ink)" title={name}>
            {name}
          </p>
          {subtitle != null && (
            <p className={subtitleClassName ?? "mt-1 truncate text-xs text-(--pc-faint)"}>
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {footer && <div className="px-4 pb-4">{footer}</div>}
    </div>
  );
}
