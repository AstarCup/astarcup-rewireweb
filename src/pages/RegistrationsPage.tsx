import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Copy, ExternalLink, Globe, MapPin, SmilePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import UserAvatar from "@/components/UserAvatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { HoverCard, HoverCardTrigger, HoverCardContent } from "@/components/ui/hover-card";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import RadarChart from "@/components/ui/RadarChart";
import SeasonBadge from "@/components/SeasonBadge";
import EmojiPicker from "@/components/emoji/EmojiPicker";
import { useAsync, useFetch } from "@/hooks/useFetch";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { EmptyState } from "@/components/paper/paper";
import { toast } from "@/hooks/use-toast";
import { copyText } from "@/lib/notify";
import { api } from "@/lib/api";
import { EMOJI_MAP } from "@/lib/emoji-data";
import { cn, fmtInt, fmtRank } from "@/lib/utils";
import { useApp } from "@/lib/app-context";
import { site } from "@/lib/site";
import { seasonOptions as buildSeasonOptions } from "@/lib/types";
import { seasonLabel } from "@/lib/types";
import type { PlayerSticker, SessionUser, Settings } from "@/lib/types";

type FilterKey = "all" | "approved" | "registered";

const TABS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "全部" },
  { key: "approved", label: "已审核" },
  { key: "registered", label: "待审核" },
];

/** 未报名不展示徽章；其余状态交给共享 StatusBadge（文案/配色以 lib/status 为准） */
function RegistrationBadge({ status }: { status?: string | null }) {
  if (!status || status === "not_registered") return null;
  return <StatusBadge domain="registration" status={status} />;
}

function coverUrl(p: SessionUser): string | null {
  return p.cover?.customUrl || p.cover?.url || null;
}

/** 名单里的纸张点缀色：同一名选手始终拿到同一套配色与形状 */
const ROSTER_ACCENTS = [
  "var(--pc-teal)",
  "var(--pc-yellow)",
  "var(--pc-blue)",
  "var(--pc-primary)",
] as const;
const ROSTER_TILTS = [-0.9, -0.45, 0.45, 0.75, -0.3] as const;
const ROSTER_COVER_HEIGHTS = ["h-[104px]", "h-[122px]", "h-[138px]"] as const;

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** 卡片与详情页共用同一套外观参数，保证点开前后是同一张“纸” */
function rosterLook(osuId: string) {
  const seed = hashString(osuId);
  return {
    accent: ROSTER_ACCENTS[seed % ROSTER_ACCENTS.length],
    tilt: ROSTER_TILTS[seed % ROSTER_TILTS.length],
    reverseShape: ((seed >>> 2) & 1) === 1,
    coverHeight: ROSTER_COVER_HEIGHTS[(seed >>> 5) % ROSTER_COVER_HEIGHTS.length],
  };
}

/** 拆出开头的战队前缀（如 [SHK]）；只有后面确实还有名字时才拆 */
function splitPlayerName(username: string) {
  const match = username.match(/^\[([^\]]+)\]\s*(.+)$/);
  const name = match?.[2].trim();
  if (!match || !name) return { name: username, tag: null };
  return { name, tag: match[1] };
}

/** PP 数字：小数位缩小，整数位保持视觉重量 */
function PpNumber({ value, className }: { value: number | null | undefined; className?: string }) {
  const [whole, fraction] = fmtInt(value).split(".");
  return (
    <span className={cn("tabular-nums", className)}>
      {whole}
      {fraction && <span className="text-[0.6em] tracking-[-0.02em]">.{fraction}</span>}
    </span>
  );
}

/** 名字上方的战队小标签：绝对定位使用，不占名字行高度 */
function ClanBadge({ tag, className }: { tag: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border-2 border-(--pc-border) bg-(--pc-white) px-2 py-0.5 text-[10px] font-black uppercase leading-none tracking-[0.12em] text-(--pc-ink) shadow-[2px_2px_0_rgba(0,0,0,0.14)]",
        className,
      )}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-[2px] bg-[var(--roster-accent)]" />
      {tag}
    </span>
  );
}

/** 已结束赛季需拉全量用户（不限报名状态） */
const usersUrl = (all: boolean) => (all ? "/api/users?status=all" : "/api/users");

function radarSkills(p: SessionUser) {
  const skills = [
    { label: "准度", value: Number(p.accuracy) || 0 },
    { label: "体力", value: Number(p.stamina) || 0 },
    { label: "初见力", value: Number(p.firstSight) || 0 },
    { label: "策略", value: Number(p.strategy) || 0 },
    { label: "经验", value: Number(p.experience) || 0 },
  ];
  if (p.customKey && p.customValue != null) {
    skills.push({ label: p.customKey, value: Number(p.customValue) || 0 });
  }
  return skills;
}

/** g0v0 头像 + 玩家名：卡片与小窗两处共用，仅尺寸不同 */
function Gv0Identity({ user, size = "sm" }: { user: SessionUser; size?: "sm" | "lg" }) {
  const small = size === "sm";
  if (!user.guServerUserId && !user.guServerUsername) return null;
  return (
    <>
      {user.guServerUserId && (
        <img
          src={site.urls.g0v0Avatar(user.guServerUserId)}
          alt=""
          loading={small ? "lazy" : undefined}
          className={
            small
              ? "h-4 w-4 rounded-full border border-(--pc-border) object-cover"
              : "h-8 w-8 rounded-full border-2 border-(--pc-border) object-cover"
          }
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = "none";
          }}
        />
      )}
      <span
        className={small ? "truncate text-[11px] font-bold text-pc-teal" : "font-bold text-pc-teal"}
      >
        {user.guServerUsername || `#${user.guServerUserId}`}
      </span>
    </>
  );
}

interface PlayerCardProps {
  player: SessionUser;
  settings: Settings | null;
  stickers: PlayerSticker[];
  /** 当前处于「放置表情」模式时，这里是待放置的 token */
  placingToken: string | null;
  /** 当前登录用户 osuId（未登录为空） */
  viewerOsuId: string | null;
  isAdmin: boolean;
  onSelect: (p: SessionUser) => void;
  onAddSticker: (p: SessionUser) => void;
  onPlaceSticker: (p: SessionUser, token: string, x: number, y: number) => void;
  onDeleteSticker: (s: PlayerSticker) => void;
}

function PlayerCard({
  player,
  settings,
  stickers,
  placingToken,
  viewerOsuId,
  isAdmin,
  onSelect,
  onAddSticker,
  onPlaceSticker,
  onDeleteSticker,
}: PlayerCardProps) {
  const cover = coverUrl(player);
  // 只有「使用 g0v0 比赛」开启时才展示 g0v0 绑定信息
  const showGv0 = String(settings?.use_gv0 ?? false) === "true";
  const cardRef = useRef<HTMLDivElement>(null);
  const { accent, tilt, reverseShape, coverHeight } = rosterLook(player.osuId);
  const { name, tag } = splitPlayerName(player.username);
  // 放置模式下跟随鼠标的预览位置（0–1）
  const [preview, setPreview] = useState<{ x: number; y: number } | null>(null);
  const placingSrc = placingToken ? EMOJI_MAP[placingToken] : undefined;

  // 移动端长按加表情：按住 480ms 触发，移动超过 12px 视为滚动
  const longPressTimer = useRef<number | null>(null);
  const longPressReady = useRef(false);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  const cancelLongPress = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
    longPressReady.current = false;
    pressStart.current = null;
  };

  useEffect(() => cancelLongPress, []);

  const onCardPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "touch" || placingToken) return;
    cancelLongPress();
    pressStart.current = { x: e.clientX, y: e.clientY };
    longPressTimer.current = window.setTimeout(() => {
      longPressTimer.current = null;
      longPressReady.current = true;
      navigator.vibrate?.(12);
    }, 480);
  };

  const onCardPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pressStart.current) return;
    const dx = e.clientX - pressStart.current.x;
    const dy = e.clientY - pressStart.current.y;
    if (dx * dx + dy * dy > 12 * 12) cancelLongPress();
  };

  const onCardPointerUp = () => {
    const triggered = longPressReady.current;
    cancelLongPress();
    if (!triggered) return;
    // 长按后紧跟的 click 不能再打开详情
    suppressClick.current = true;
    window.setTimeout(() => {
      suppressClick.current = false;
    }, 500);
    onAddSticker(player);
  };

  const ratio = (e: { clientX: number; clientY: number }) => {
    const rect = cardRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  return (
    <HoverCard openDelay={250} closeDelay={100}>
      <HoverCardTrigger asChild>
        <div
          ref={cardRef}
          className={cn("roster-card group", reverseShape && "roster-card--reverse")}
          style={
            {
              "--roster-accent": accent,
              "--roster-tilt": `${tilt}deg`,
            } as CSSProperties
          }
          onPointerDown={onCardPointerDown}
          onPointerMove={onCardPointerMove}
          onPointerUp={onCardPointerUp}
          onPointerCancel={cancelLongPress}
          onPointerLeave={cancelLongPress}
        >
          <button
            onClick={() => {
              if (suppressClick.current) {
                suppressClick.current = false;
                return;
              }
              onSelect(player);
            }}
            className="roster-card__button"
          >
            <span aria-hidden className="roster-card__under roster-card__under--shadow" />
            <span aria-hidden className="roster-card__under roster-card__under--color" />
            <div className="roster-card__front">
              {/* 封面只留一条纸片照片，把版面让给名字和数据 */}
              <div className="px-3 pt-3">
                <div
                  className={cn(
                    "roster-card__cover-fallback relative overflow-hidden rounded-[18px] border-2 border-(--pc-border)",
                    coverHeight,
                  )}
                >
                  {cover && (
                    <img
                      src={cover}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="roster-card__cover h-full w-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  )}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2d2d2d]/25 via-transparent to-transparent"
                  />
                </div>
              </div>

              {player.registrationStatus !== "not_registered" && (
                <div className="absolute right-4 top-4 z-10 -rotate-2">
                  <RegistrationBadge status={player.registrationStatus} />
                </div>
              )}

              <div className="relative z-[2] -mt-3 flex items-end gap-3 px-4">
                <span className="relative shrink-0">
                  <span
                    aria-hidden
                    className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-full bg-[var(--roster-accent)]"
                  />
                  <UserAvatar
                    username={name}
                    avatarUrl={player.avatarUrl}
                    osuId={player.osuId}
                    className="relative h-[70px] w-[70px] border-[3px] border-(--pc-white) shadow-[2px_2px_0px_rgba(0,0,0,0.12)]"
                    fallbackClassName="bg-pc-yellow/30 text-xl font-black text-(--pc-ink)"
                    uppercase
                  />
                </span>
                <div className="relative min-w-0 pb-1">
                  {tag && (
                    <ClanBadge
                      tag={tag}
                      className="absolute bottom-full left-0 z-10 mb-1 -rotate-2"
                    />
                  )}
                  <p
                    className="truncate text-[21px] font-black leading-tight text-(--pc-ink)"
                    title={name}
                  >
                    {name}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-(--pc-faint)">
                    <span
                      aria-hidden
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--roster-accent)]"
                    />
                    <span className="truncate">{player.country || "未知地区"}</span>
                  </p>
                </div>
              </div>

              {/* 票根撕线：把身份信息与排名数据分开 */}
              <div className="relative mt-3">
                <div className="border-t-2 border-dashed border-(--pc-border)" />
                <span aria-hidden className="roster-card__notch roster-card__notch--left" />
                <span aria-hidden className="roster-card__notch roster-card__notch--right" />
              </div>

              <div className="px-4 pb-4">
                <div className="mt-3 flex flex-wrap items-end justify-between gap-x-3 gap-y-2">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-(--pc-faint)">
                      <span
                        aria-hidden
                        className="h-2 w-2 rounded-[2px] bg-[var(--roster-accent)]"
                      />
                      PP
                    </p>
                    <PpNumber
                      value={player.pp}
                      className="mt-1 block font-display text-[29px] font-black leading-none text-(--pc-ink)"
                    />
                  </div>
                  <div className="flex shrink-0 items-end gap-4">
                    <div title="世界排名">
                      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-(--pc-faint)">
                        <Globe className="h-3 w-3" aria-hidden />
                        世界
                      </p>
                      <p className="mt-1 text-[15px] font-black leading-none tabular-nums text-(--pc-ink)">
                        {player.globalRank != null ? fmtRank(player.globalRank) : "—"}
                      </p>
                    </div>
                    <div title="地区排名">
                      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-(--pc-faint)">
                        <MapPin className="h-3 w-3" aria-hidden />
                        地区
                      </p>
                      <p className="mt-1 text-[15px] font-black leading-none tabular-nums text-(--pc-ink)">
                        {player.countryRank != null ? fmtRank(player.countryRank) : "—"}
                      </p>
                    </div>
                  </div>
                </div>

                {showGv0 && (
                  <div className="mt-3 flex items-center gap-1.5 border-t-2 border-dashed border-(--pc-border) pt-2.5">
                    {player.guServerUserId || player.guServerUsername ? (
                      <Gv0Identity user={player} />
                    ) : (
                      <span className="text-[11px] text-(--pc-faint)/80">未绑定 g0v0</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </button>

          {/* 贴在卡片上的表情（绝对定位，0–1 相对坐标） */}
          {stickers.length > 0 && (
            <div className="pointer-events-none absolute inset-0 z-20">
              {stickers.map((s) => {
                const src = EMOJI_MAP[s.token];
                if (!src) return null;
                const removable = isAdmin || (viewerOsuId != null && s.createdBy === viewerOsuId);
                return (
                  <span
                    key={s.id}
                    className="group/sticker pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
                    style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }}
                  >
                    <img
                      src={src}
                      alt={s.token}
                      title={`:${s.token}:`}
                      loading="lazy"
                      decoding="async"
                      className="h-9 w-9 object-contain drop-shadow-[0_2px_2px_rgba(0,0,0,0.25)]"
                    />
                    {removable && !placingToken && (
                      <button
                        type="button"
                        title="删除这个表情"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteSticker(s);
                        }}
                        className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-(--pc-ink) text-white group-hover/sticker:grid hover:bg-pc-primary max-md:h-7 max-md:w-7 max-md:-right-2 max-md:-top-2"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          )}

          {/* 贴表情入口：只在登录后显示，hover 卡片时出现在封面左上 */}
          {viewerOsuId && !placingToken && (
            <button
              type="button"
              title="贴一个表情"
              onClick={(e) => {
                e.stopPropagation();
                onAddSticker(player);
              }}
              className="absolute left-4 top-4 z-30 hidden h-7 w-7 place-items-center rounded-full border-2 border-(--pc-border) bg-(--pc-white)/95 text-(--pc-slate) shadow-[1px_1px_0_rgba(0,0,0,0.08)] group-hover:grid hover:border-pc-teal hover:text-pc-teal max-md:grid max-md:h-9 max-md:w-9"
            >
              <SmilePlus className="h-4 w-4" />
            </button>
          )}

          {/* 放置模式：点卡片任意位置贴上去 */}
          {placingToken && (
            <button
              type="button"
              aria-label="点击卡片放置表情"
              className="roster-card__hit absolute inset-0 z-40 cursor-crosshair bg-pc-primary/5 ring-2 ring-pc-primary/50"
              onMouseMove={(e) => setPreview(ratio(e))}
              onMouseLeave={() => setPreview(null)}
              onClick={(e) => {
                const { x, y } = ratio(e);
                setPreview(null);
                onPlaceSticker(player, placingToken, x, y);
              }}
            >
              {placingSrc && preview && (
                <img
                  src={placingSrc}
                  alt=""
                  className="pointer-events-none absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 opacity-80"
                  style={{ left: `${preview.x * 100}%`, top: `${preview.y * 100}%` }}
                />
              )}
              {!preview && (
                <span className="absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-pc-primary px-2 py-0.5 text-[10px] font-bold text-pc-cream">
                  点击卡片放置表情
                </span>
              )}
            </button>
          )}
        </div>
      </HoverCardTrigger>
      {player.season && player.season.length > 0 && (
        <HoverCardContent side="top" align="center" className="max-w-[240px]">
          <p className="text-xs font-bold text-(--pc-faint)">已报名参赛过的赛季</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {player.season.map((s) => (
              <SeasonBadge key={s} season={s} label={seasonLabel(settings, s) || s} />
            ))}
          </div>
        </HoverCardContent>
      )}
    </HoverCard>
  );
}

/** 点开选手卡后的详情：放大的同一张“纸质档案”，数据层级与卡片保持一致 */
function PlayerDossier({ player, settings }: { player: SessionUser; settings: Settings | null }) {
  const look = rosterLook(player.osuId);
  const cover = coverUrl(player);
  const showGv0 = String(settings?.use_gv0 ?? false) === "true";
  const { name, tag } = splitPlayerName(player.username);

  return (
    <div className="relative" style={{ "--roster-accent": look.accent } as CSSProperties}>
      {/* 封面：与卡片一致，用一张有底纸的照片压住版面 */}
      <div className="px-3 pt-3 md:px-4 md:pt-4">
        <div className="relative">
          <span
            aria-hidden
            className="absolute inset-0 translate-x-2 translate-y-2 rotate-[0.8deg] rounded-[24px] bg-[var(--roster-accent)] opacity-80"
          />
          <div className="roster-card__cover-fallback relative h-36 overflow-hidden rounded-[22px] border-2 border-(--pc-border) md:h-52">
            {cover && (
              <img
                src={cover}
                alt=""
                decoding="async"
                className="h-full w-full object-cover"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            )}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#2d2d2d]/30 via-transparent to-transparent"
            />
          </div>
        </div>
      </div>

      {/* 头像与姓名 */}
      <div className="relative z-[2] -mt-12 flex items-end gap-3 px-4 sm:gap-4 md:-mt-16 md:px-8">
        <span className="relative shrink-0">
          <span
            aria-hidden
            className="absolute inset-0 translate-x-2 translate-y-2 rounded-full bg-[var(--roster-accent)]"
          />
          <UserAvatar
            username={name}
            avatarUrl={player.avatarUrl}
            osuId={player.osuId}
            className="relative h-24 w-24 border-4 border-(--pc-white) shadow-[3px_3px_0_rgba(0,0,0,0.12)] md:h-32 md:w-32"
            fallbackClassName="bg-pc-yellow/30 text-2xl font-black text-(--pc-ink) md:text-3xl"
            uppercase
          />
        </span>
        <div className="min-w-0 pb-1 md:pb-2">
          <div className="relative flex flex-wrap items-center gap-2">
            {tag && (
              <ClanBadge
                tag={tag}
                className="absolute bottom-full left-0 z-10 mb-1 -rotate-2 md:text-[11px]"
              />
            )}
            <DialogTitle className="text-[26px] font-black leading-tight text-(--pc-ink) md:text-4xl">
              {tag && <span className="sr-only">{tag} </span>}
              {name}
            </DialogTitle>
            <span className="-rotate-2">
              <RegistrationBadge status={player.registrationStatus} />
            </span>
          </div>
          <DialogDescription className="mt-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-(--pc-faint) md:text-xs">
            <span
              aria-hidden
              className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--roster-accent)]"
            />
            <span className="truncate">{player.country || "未知地区"}</span>
          </DialogDescription>
        </div>
      </div>

      {/* 票根撕线 */}
      <div className="mx-4 mt-4 border-t-2 border-dashed border-(--pc-border) md:mx-8 md:mt-5" />

      <div className="px-4 pb-6 pt-5 md:px-8 md:pb-8 md:pt-6">
        <div className="grid gap-5 md:grid-cols-[minmax(0,1fr)_280px] md:gap-6">
          <div className="flex min-w-0 flex-col gap-4">
            {/* PP 是绝对主角，排名退为右侧次级信息 */}
            <div className="relative">
              <span
                aria-hidden
                className="absolute inset-0 translate-x-1.5 translate-y-1.5 rotate-[0.5deg] rounded-[24px_10px_24px_10px] bg-[var(--roster-accent)] opacity-80"
              />
              <div className="relative overflow-hidden rounded-[24px_10px_24px_10px] border-2 border-(--pc-border) bg-(--pc-white) p-4 md:p-5">
                <div className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-[1.25fr_1fr_1fr]">
                  <div className="col-span-2 min-w-0 lg:col-span-1 lg:border-r lg:border-dashed lg:border-(--pc-border) lg:pr-4">
                    <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-(--pc-faint)">
                      <span
                        aria-hidden
                        className="h-2 w-2 rounded-[2px] bg-[var(--roster-accent)]"
                      />
                      PP
                    </p>
                    <PpNumber
                      value={player.pp}
                      className="mt-1.5 block font-display text-[48px] font-black leading-none text-(--pc-ink) lg:text-[54px]"
                    />
                  </div>
                  <div className="min-w-0 lg:pl-4" title="世界排名">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-(--pc-faint)">
                      <Globe className="h-3 w-3" aria-hidden />
                      世界排名
                    </p>
                    <p className="mt-1.5 font-display text-[24px] font-black leading-none tabular-nums text-(--pc-ink) lg:text-[26px]">
                      {player.globalRank != null ? fmtRank(player.globalRank) : "—"}
                    </p>
                  </div>
                  <div className="min-w-0 lg:pl-4" title="地区排名">
                    <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.14em] text-(--pc-faint)">
                      <MapPin className="h-3 w-3" aria-hidden />
                      地区排名
                    </p>
                    <p className="mt-1.5 font-display text-[24px] font-black leading-none tabular-nums text-(--pc-ink) lg:text-[26px]">
                      {player.countryRank != null ? fmtRank(player.countryRank) : "—"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* 账户与主页操作 */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void copyText(player.osuId, " osuID")}
                title="点击复制 osuID"
                className="group inline-flex h-10 items-center gap-2 rounded-xl border-2 border-(--pc-border) bg-(--pc-white) px-3 text-left transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:border-pc-teal"
              >
                <span className="text-[10px] font-black tracking-[0.14em] text-(--pc-faint)">
                  osuID
                </span>
                <span className="font-mono text-sm font-bold text-(--pc-ink)">{player.osuId}</span>
                <Copy className="h-3.5 w-3.5 text-(--pc-faint) transition group-hover:text-pc-teal" />
              </button>
              <Button asChild variant="outline" size="sm" className="h-10">
                <a href={site.urls.osuUser(player.osuId)} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                  osu! 主页
                </a>
              </Button>
            </div>

            {/* 参赛赛季与 g0v0 绑定 */}
            <div className="rounded-[20px] border-2 border-(--pc-border) bg-(--pc-white) p-4 shadow-[3px_3px_0_rgba(0,0,0,0.05)]">
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-(--pc-faint)">
                参加过的赛季
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {(player.season ?? []).length > 0 ? (
                  (player.season ?? []).map((s) => (
                    <SeasonBadge key={s} season={s} label={seasonLabel(settings, s) || s} />
                  ))
                ) : (
                  <span className="text-sm text-(--pc-faint)">—</span>
                )}
              </div>
              {showGv0 && (
                <div className="mt-3 border-t-2 border-dashed border-(--pc-border) pt-3">
                  <p className="text-[10px] font-black tracking-[0.18em] text-(--pc-faint)">
                    g0v0 服务器玩家
                  </p>
                  {player.guServerUserId || player.guServerUsername ? (
                    <div className="mt-1.5 flex items-center gap-2">
                      <Gv0Identity user={player} size="lg" />
                    </div>
                  ) : (
                    <p className="mt-1 text-sm font-bold text-(--pc-faint)">未绑定</p>
                  )}
                </div>
              )}
            </div>
          </div>

          <aside className="md:self-start">
            <div className="rounded-[12px_28px_12px_28px] border-2 border-(--pc-border) bg-(--pc-white) p-4 shadow-[3px_3px_0_rgba(0,0,0,0.05)]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[10px] font-black uppercase tracking-[0.18em] text-(--pc-faint)">
                  能力雷达
                </p>
                <span aria-hidden className="h-2 w-2 rounded-[2px] bg-[var(--roster-accent)]" />
              </div>
              <div className="mt-1 flex justify-center">
                <RadarChart skills={radarSkills(player)} size={260} />
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function RegistrationsPage() {
  const { settings, user, permissions } = useApp();
  const isAdmin = !!permissions?.isadmin;
  const seasonOptions = buildSeasonOptions(settings);
  const { data, loading, error, run } = useAsync<SessionUser[]>();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [season, setSeason] = useState<string | undefined>(undefined);
  const [selected, setSelected] = useState<SessionUser | null>(null);

  // ---- 表情贴纸 ----
  const [stickers, setStickers] = useState<Record<string, PlayerSticker[]>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerPlayer, setPickerPlayer] = useState<SessionUser | null>(null);
  const [placing, setPlacing] = useState<{ osuId: string; token: string } | null>(null);

  // 贴纸和玩家列表并行拉取，不阻塞卡片渲染（useFetch 自动忽略过期响应）
  const { data: fetchedStickers } = useFetch<PlayerSticker[]>(() =>
    api.get<PlayerSticker[]>("/api/stickers"),
  );
  useEffect(() => {
    if (!fetchedStickers) return;
    const grouped: Record<string, PlayerSticker[]> = {};
    for (const s of fetchedStickers) (grouped[s.osuId] ??= []).push(s);
    setStickers(grouped);
  }, [fetchedStickers]);

  // 放置模式按 Esc 取消
  useEffect(() => {
    if (!placing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPlacing(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [placing]);

  const openStickerPicker = (p: SessionUser) => {
    if (!user) {
      toast({ title: "请先登录后再贴表情" });
      return;
    }
    setPlacing(null);
    setPickerPlayer(p);
    setPickerOpen(true);
  };

  const placeSticker = async (p: SessionUser, token: string, x: number, y: number) => {
    setPlacing(null);
    const res = await api.post<PlayerSticker>("/api/stickers", {
      osuId: p.osuId,
      token,
      x,
      y,
    });
    if (!res.ok) {
      toast({ variant: "destructive", title: "贴表情失败", description: res.error.message });
      return;
    }
    setStickers((prev) => ({
      ...prev,
      [p.osuId]: [...(prev[p.osuId] ?? []), res.data],
    }));
  };

  const deleteSticker = async (s: PlayerSticker) => {
    const res = await api.delete(`/api/stickers/${s.id}`);
    if (!res.ok) {
      toast({ variant: "destructive", title: "删除失败", description: res.error.message });
      return;
    }
    setStickers((prev) => ({
      ...prev,
      [s.osuId]: (prev[s.osuId] ?? []).filter((it) => it.id !== s.id),
    }));
  };

  const currentSeason = settings?.current_season;

  // 默认取当前赛季；仅当用户尚未选择时填充，选择「全部」("") 后不再覆盖
  useEffect(() => {
    if (!settings) return;
    setSeason((s) => (s === undefined ? (currentSeason ?? "") : s));
  }, [settings, currentSeason]);

  // 已结束赛季：隐藏状态筛选，展示所有参加过该赛季的玩家（不检查报名状态）
  const isFinished = !!season && settings?.seasons?.[season]?.status === "finished";

  const loadedRef = useRef<boolean | null>(null);
  // 仅在成功后置位缓存标记，保证失败/重试后不会跳过拉取
  const loadUsers = useCallback(
    (all: boolean) =>
      run(() => api.get<SessionUser[]>(usersUrl(all))).then((res) => {
        if (res.ok) loadedRef.current = all;
        return res;
      }),
    [run],
  );
  useEffect(() => {
    if (season === undefined) return;
    if (loadedRef.current === isFinished) return;
    void loadUsers(isFinished);
  }, [season, isFinished, loadUsers]);

  const players = useMemo(() => data ?? [], [data]);
  const loadingPlayers = season === undefined || loading;

  const bySeason = useMemo(() => {
    if (!season) return players;
    return players.filter((p) => p.season?.includes(season));
  }, [players, season]);

  const visible = useMemo(() => {
    if (isFinished || filter === "all") return bySeason;
    return bySeason.filter((p) => p.registrationStatus === filter);
  }, [bySeason, filter, isFinished]);

  const counts = useMemo(() => {
    let approved = 0;
    let registered = 0;
    for (const p of bySeason) {
      if (p.registrationStatus === "approved") approved += 1;
      else if (p.registrationStatus === "registered") registered += 1;
    }
    return { all: bySeason.length, approved, registered };
  }, [bySeason]);

  const countFor = (k: FilterKey) =>
    k === "all" ? counts.all : k === "approved" ? counts.approved : counts.registered;

  return (
    <div className="bg-(--pc-paper)">
      <div className="mx-auto w-full max-w-[1800px] px-4 py-10 md:px-8">
        <div className="mb-8 flex flex-wrap items-center gap-2">
          {/* 报名状态筛选：teal 选中态 + 每个 tab 内嵌计数，与 FilterTabs 的 primary/outline 样式不同，保留原按钮 */}
          {TABS.map((t) => (
            <Button
              key={t.key}
              variant={filter === t.key ? "teal" : "outline"}
              size="sm"
              onClick={() => setFilter(t.key)}
            >
              {t.label}
              <span
                className={cn(
                  "rounded-full px-1.5 text-xs",
                  filter === t.key ? "bg-(--pc-paper)/25" : "bg-(--pc-paper) text-(--pc-slate)",
                )}
              >
                {countFor(t.key)}
              </span>
            </Button>
          ))}
          <div className="ml-auto flex items-center gap-2 max-md:ml-0 max-md:w-full max-md:justify-between">
            <Label className="text-xs text-(--pc-faint)">赛季</Label>
            <Select value={season ?? ""} onValueChange={setSeason}>
              <SelectTrigger className="w-32">
                <SelectValue placeholder="全部" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">全部</SelectItem>
                {seasonOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {loadingPlayers && <LoadingBlock label="正在加载参赛选手…" />}
        {error && <ErrorBlock message={error} onRetry={() => void loadUsers(isFinished)} />}

        {!loadingPlayers && !error && visible.length === 0 && <EmptyState label="暂无玩家报名" />}

        {!loadingPlayers && !error && visible.length > 0 && (
          <div className="roster-masonry">
            {visible.map((p) => (
              <div key={p.osuId} className="mb-6 break-inside-avoid">
                <PlayerCard
                  player={p}
                  settings={settings}
                  stickers={stickers[p.osuId] ?? []}
                  placingToken={placing?.osuId === p.osuId ? placing.token : null}
                  viewerOsuId={user?.osuId ?? null}
                  isAdmin={isAdmin}
                  onSelect={setSelected}
                  onAddSticker={openStickerPicker}
                  onPlaceSticker={placeSticker}
                  onDeleteSticker={deleteSticker}
                />
              </div>
            ))}
          </div>
        )}

        <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
          {selected && (
            <DialogContent
              className="max-h-[88dvh] max-w-5xl overflow-y-auto p-0 md:rounded-[30px_14px_30px_14px]"
              closeClassName="rounded-full border-2 border-(--pc-border) bg-(--pc-white) p-2 opacity-100 shadow-[2px_2px_0px_rgba(0,0,0,0.12)] hover:-translate-y-0.5"
            >
              <PlayerDossier player={selected} settings={settings} />
            </DialogContent>
          )}
        </Dialog>

        {/* 全局表情选择器：选完后进入放置模式，点卡片定位 */}
        <EmojiPicker
          open={pickerOpen}
          onOpenChange={(open) => {
            setPickerOpen(open);
            if (!open) setPickerPlayer(null);
          }}
          onPick={(token) => {
            if (pickerPlayer) setPlacing({ osuId: pickerPlayer.osuId, token });
          }}
        />
      </div>
    </div>
  );
}
