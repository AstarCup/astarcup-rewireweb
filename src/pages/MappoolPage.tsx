import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Clipboard,
  Download,
  Globe,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { HoverCard, HoverCardTrigger, HoverCardContent } from "@/components/ui/hover-card";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { useAsync } from "@/hooks/useFetch";
import { useStoredState } from "@/hooks/useStoredState";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import UserAvatar from "@/components/UserAvatar";
import { copyText } from "@/lib/notify";
import { api } from "@/lib/api";
import { cn, fmt } from "@/lib/utils";
import { safeLocalStorage } from "@/lib/storage";
import { fmtLength, groupMaps, osuLink, sayobotDownloadUrl, starColor } from "@/lib/mappool";
import { useApp } from "@/lib/app-context";
import {
  CATEGORY_OPTIONS,
  CATEGORY_LABEL,
  STAGE_TO_CATEGORY,
  seasonOptions as buildSeasonOptions,
  type MapSelection,
} from "@/lib/types";
import { MOD_COLORS, MOD_DISPLAY, modBadgeStyle, modBase, modFg, modTextOnPaper } from "@/lib/mods";
import { EmptyState, PageHeader } from "@/components/paper/paper";
import { PaperTable, Thead, Th } from "@/components/paper/table";
import { BulkDownload, OppPoolButton } from "@/components/mappool/MapPoolTools";
import { ReplayPlayButton } from "@/components/mappool/ReplayPlayButton";
import { useAutoReplayPreview } from "@/components/mappool/useAutoReplayPreview";
import ModChips from "@/components/staff/mappool/ModChips";

type ViewMode = "card" | "table";

interface ModGroup {
  mod: string;
  items: MapSelection[];
}

function displayTitle(m: MapSelection, useUnicode: boolean): string {
  const artist = useUnicode ? m.artist_unicode || m.artist : m.artist;
  const title = useUnicode ? m.title_unicode || m.title : m.title;
  return [artist, title].filter(Boolean).join(" - ") || "未知曲目";
}

/** URL 上的 category 深链优先于本地存储；兼容旧链接里的“全部”并回落到默认轮次 */
const validCategories = new Set(CATEGORY_OPTIONS.map((o) => o.value));
const normalizeCategory = (value: string | null) =>
  value && validCategories.has(value) ? value : null;

const categoryStorage = {
  getItem: (key: string) => {
    const fromUrl = normalizeCategory(new URLSearchParams(window.location.search).get("category"));
    if (fromUrl) return fromUrl;
    return normalizeCategory(safeLocalStorage.getItem(key)) ?? CATEGORY_OPTIONS[0].value;
  },
  setItem: (key: string, value: string) => safeLocalStorage.setItem(key, value),
  removeItem: (key: string) => safeLocalStorage.removeItem(key),
};

/** 表格右上角的大号 Mod 全称装饰：用模组全称替代原来的小标签 */
function ModWordmark({ mod }: { mod: string }) {
  const color = MOD_COLORS[mod] ?? "#666";
  const label = (MOD_DISPLAY[mod] ?? mod).toUpperCase();
  const words = label.split(/\s+/).filter(Boolean);
  return (
    <div
      aria-hidden
      className="mappool-wordmark-row flex items-end justify-end gap-2 sm:gap-4"
      style={
        {
          "--mappool-mod": color,
          "--mappool-mod-ink": modTextOnPaper(color),
          "--mappool-solid": mod === "TB" ? modTextOnPaper(color) : color,
        } as CSSProperties
      }
    >
      <span className="mappool-wordmark-ornament hidden min-w-0 flex-1 items-center gap-3 sm:flex">
        <span className="mappool-wordmark-rule" aria-hidden />
        <span className="mappool-wordmark-dot mappool-wordmark-dot--md" aria-hidden />
        <span className="mappool-wordmark-rule" aria-hidden />
        <span className="mappool-wordmark-dot mappool-wordmark-dot--sm" aria-hidden />
        <span className="mappool-wordmark-rule" aria-hidden />
      </span>
      <span className="mappool-wordmark">
        <span className="mappool-wordmark__ghost">{label}</span>
        <span className="mappool-wordmark__text">
          {words.map((word, index) => (
            <Fragment key={word + index}>
              {index > 0 && " "}
              <span className={index === words.length - 1 ? "is-solid" : undefined}>{word}</span>
            </Fragment>
          ))}
        </span>
      </span>
    </div>
  );
}

/** 每个 Mod 用稳定种子生成不规则四角底衬，避免刷新时跳变 */
function hashSeed(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBackdropClip(mod: string): string {
  const rng = seededRandom(hashSeed(mod));
  const rand = (min: number, max: number) => min + (max - min) * rng();

  // 以内容区中线为轴统一左低右高地倾斜；保留最小倾斜，避免个别 Mod 看起来是平的
  const tilt = Math.max(0.25, Math.abs(rand(-1, 1))).toFixed(2);

  return `polygon(
    calc(var(--mappool-group-bleed-x) * ${rand(0, 0.35).toFixed(2)}) calc(var(--mappool-band-top) + var(--mappool-band-shift) * ${tilt}),
    calc(100% - var(--mappool-group-bleed-x) * ${rand(0, 0.35).toFixed(2)}) calc(var(--mappool-band-top) - var(--mappool-band-shift) * ${tilt}),
    calc(100% - var(--mappool-group-bleed-x) * ${rand(0, 0.35).toFixed(2)}) calc(var(--mappool-band-bottom) - var(--mappool-band-shift) * ${tilt}),
    calc(var(--mappool-group-bleed-x) * ${rand(0, 0.35).toFixed(2)}) calc(var(--mappool-band-bottom) + var(--mappool-band-shift) * ${tilt})
  )`;
}

/** 表格/卡片内容区背后的不规则斜切长底衬 */
function GroupBackdrop({ mod }: { mod: string }) {
  const color = MOD_COLORS[mod] ?? "#666";
  const slabClip = buildBackdropClip(mod);
  return (
    <div
      aria-hidden
      className="mappool-group-backdrop pointer-events-none absolute inset-0 z-0"
      style={{ "--mappool-mod-ink": modTextOnPaper(color) } as CSSProperties}
    >
      <span className="mappool-group-backdrop__slab" style={{ clipPath: slabClip }} aria-hidden />
    </div>
  );
}

/** 把表格与大字重叠的部分镂空：用纸色大字形状裁掉表格 */
function ModWordmarkKnockout({ mod }: { mod: string }) {
  const label = (MOD_DISPLAY[mod] ?? mod).toUpperCase();
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-2xl"
    >
      <span className="mappool-wordmark mappool-wordmark-mask">
        <span className="mappool-wordmark__text">{label}</span>
      </span>
    </div>
  );
}

function statCell({
  label,
  value,
  color,
  bold = false,
  tint,
}: {
  label: string;
  value: string;
  color?: string;
  bold?: boolean;
  /** mod 主色：数据格底色 = 该色 10% 透明度（无 tint 时退回纸色） */
  tint?: string;
}) {
  return (
    <div
      className="rounded-lg bg-(--pc-paper) px-2 py-1.5"
      style={tint ? { backgroundColor: `color-mix(in srgb, ${tint} 10%, transparent)` } : undefined}
    >
      <p
        className={cn("text-left text-[10px] leading-none text-(--pc-faint)", bold && "font-bold")}
      >
        {label}
      </p>
      <p
        className="mt-1 truncate text-right font-sans text-sm font-bold leading-none"
        style={color ? { color } : undefined}
      >
        {value}
      </p>
    </div>
  );
}

function MapCard({
  map,
  useUnicode,
  onPreview,
}: {
  map: MapSelection;
  useUnicode: boolean;
  onPreview: (map: MapSelection) => void;
}) {
  const title = displayTitle(map, useUnicode);
  const copyBid = () => void copyText(String(map.beatmapId), " BID");
  /** 该图的 mod 主色：徽章底色 + 数据格 10% 底色都用它 */
  const modColor = MOD_COLORS[modBase(map)] ?? "#666";
  return (
    <div
      className="paper-ticket paper-ticket--lift reveal-on-scroll group overflow-hidden"
      style={{ "--paper-accent": modColor } as CSSProperties}
    >
      <div className="relative h-24 w-full overflow-hidden bg-gradient-to-br from-pc-teal/40 to-pc-blue/40">
        {map.coverUrl ? (
          <img
            src={map.coverUrl}
            alt={map.title}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-pc-yellow/30 px-4">
            <span className="line-clamp-2 text-center text-sm font-bold text-(--pc-ink)">
              {map.title || "未命名图"}
            </span>
          </div>
        )}
        <ReplayPlayButton map={map} onPreview={onPreview} variant="card" alwaysVisible />
        {/* 原创 / 定制：绝对定位到封面右上角 */}
        {(map.isOrigin || map.isCustome) && (
          <span className="absolute right-2 top-2 flex flex-col items-end gap-1">
            {map.isOrigin && <Badge variant="blue">原创</Badge>}
            {map.isCustome && <Badge variant="yellow">定制</Badge>}
          </span>
        )}
        {/* 阶段：封面左下角 */}
        {map.category && (
          <span className="absolute bottom-2 left-2">
            <Badge variant="outline">{CATEGORY_LABEL[map.category] ?? map.category}</Badge>
          </span>
        )}
      </div>
      <div className="p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="relative inline-flex items-start">
              <span
                className="rounded-lg px-2 py-0.5 text-xs font-bold"
                style={modBadgeStyle(modColor)}
              >
                {map.modGroup ?? "NM"}
                {map.modPosition ?? ""}
              </span>
              <div className="absolute left-full top-0 ml-1 w-max max-w-[160px] z-1">
                <ModChips map={map} compact />
              </div>
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <HoverCard openDelay={0} closeDelay={0}>
              <HoverCardTrigger asChild>
                <a
                  href={sayobotDownloadUrl(map)}
                  target="_blank"
                  rel="noreferrer"
                  className="grid h-9 w-9 md:h-7 md:w-7 place-items-center rounded-full bg-(--pc-paper) text-(--pc-faint) transition hover:text-pc-primary"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
              </HoverCardTrigger>
              <HoverCardContent side="bottom" className="w-auto px-3 py-1.5">
                <p className="text-xs font-bold text-(--pc-ink)">Sayobot 下载</p>
              </HoverCardContent>
            </HoverCard>
            <HoverCard openDelay={0} closeDelay={0}>
              <HoverCardTrigger asChild>
                <a
                  href={osuLink(map)}
                  target="_blank"
                  rel="noreferrer"
                  className="grid h-9 w-9 md:h-7 md:w-7 place-items-center rounded-full bg-(--pc-paper) text-(--pc-faint) transition hover:text-pc-primary"
                >
                  <Globe className="h-3.5 w-3.5" />
                </a>
              </HoverCardTrigger>
              <HoverCardContent side="bottom" className="w-auto px-3 py-1.5">
                <p className="text-xs font-bold text-(--pc-ink)">打开 osu beatmap web 查看</p>
              </HoverCardContent>
            </HoverCard>
            <HoverCard openDelay={0} closeDelay={0}>
              <HoverCardTrigger asChild>
                <a
                  href={`osu://b/${map.beatmapId}`}
                  aria-label={`在 osu! 客户端打开谱面 ${map.beatmapId}`}
                  title="在 osu! 客户端打开"
                  className="grid h-9 w-9 md:h-7 md:w-7 place-items-center rounded-full bg-(--pc-paper) text-(--pc-faint) transition hover:text-pc-primary max-sm:hidden"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="h-3.5 w-3.5"
                    aria-hidden="true"
                  >
                    <path d="M7.698 10.362a1.94 1.94 0 0 0-.7-.516q-.421-.189-.988-.189c-.567 0-.704.063-.982.189s-.51.298-.692.516q-.273.328-.413.777-.139.448-.139.96 0 .511.14.952.139.44.412.767.274.329.692.512t.982.184c.565 0 .707-.062.988-.184q.422-.184.7-.512.279-.327.413-.767.135-.44.135-.952a3.3 3.3 0 0 0-.135-.96 2.1 2.1 0 0 0-.413-.777m-.965 2.81q-.22.372-.723.372-.494 0-.713-.372-.22-.373-.22-1.073c0-.7.073-.824.22-1.073q.22-.372.713-.372.503 0 .723.372.22.373.22 1.073t-.22 1.073m11.89-.83-.09-4.39a4.5 4.5 0 0 1 .69-.054q.351 0 .701.054l-.09 4.39q-.315.053-.601.053a3.5 3.5 0 0 1-.61-.054m1.319 1.4q0 .332-.054.664a4 4 0 0 1-.655.054 4 4 0 0 1-.664-.054 4 4 0 0 1-.054-.655q0-.323.054-.665a4 4 0 0 1 .655-.054q.323 0 .664.054.054.341.054.656m-3.223-4.03q.315 0 .638.053v4.461q-.288.099-.759.193a5.246 5.246 0 0 1-1.863.023 1.7 1.7 0 0 1-.74-.305q-.32-.234-.507-.683-.189-.449-.189-1.193V9.765a4 4 0 0 1 .638-.054q.313 0 .637.054v2.46q0 .367.058.606a.9.9 0 0 0 .18.377.66.66 0 0 0 .3.197q.18.058.422.058.332 0 .557-.062V9.765a4 4 0 0 1 .628-.054m-4.362 2.683q.08.225.08.548a1.4 1.4 0 0 1-.542 1.117q-.265.212-.642.333-.378.12-.853.12a5 5 0 0 1-.395-.013 3 3 0 0 1-.346-.045 4 4 0 0 1-.327-.076 4 4 0 0 1-.35-.116 2.6 2.6 0 0 1 .085-.49 3 3 0 0 1 .175-.48q.296.117.561.175.265.06.552.059.126 0 .274-.023a1 1 0 0 0 .274-.08.65.65 0 0 0 .21-.153.35.35 0 0 0 .086-.247q0-.216-.13-.31a1.3 1.3 0 0 0-.364-.166l-.556-.162q-.503-.143-.786-.426-.282-.283-.283-.848 0-.682.49-1.068.489-.386 1.332-.386.35 0 .692.062.341.063.691.189a2.5 2.5 0 0 1-.09.485 2.3 2.3 0 0 1-.17.44 4 4 0 0 0-.476-.158 2.2 2.2 0 0 0-.548-.067q-.305 0-.476.094a.32.32 0 0 0-.17.301q0 .197.121.278t.346.153l.511.153q.252.072.454.175t.345.255.225.377M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12c6.628 0 12-5.373 12-12S18.628 0 12 0m0 22.8C6.035 22.8 1.2 17.965 1.2 12S6.035 1.2 12 1.2 22.8 6.035 22.8 12 17.965 22.8 12 22.8" />
                  </svg>
                </a>
              </HoverCardTrigger>
              <HoverCardContent side="bottom" className="w-auto px-3 py-1.5">
                <p className="text-xs font-bold text-(--pc-ink)">osu! 直接打开</p>
              </HoverCardContent>
            </HoverCard>
            <HoverCard openDelay={0} closeDelay={0}>
              <HoverCardTrigger asChild>
                <button
                  onClick={copyBid}
                  className="grid h-9 w-9 md:h-7 md:w-7 place-items-center rounded-full bg-(--pc-paper) text-(--pc-faint) transition hover:text-pc-primary"
                >
                  <Clipboard className="h-3.5 w-3.5" />
                </button>
              </HoverCardTrigger>
              <HoverCardContent side="bottom" className="w-auto px-3 py-1.5">
                <p className="text-xs font-bold text-(--pc-ink)">
                  BID: <span className="font-mono text-pc-primary">{map.beatmapId}</span>
                </p>
              </HoverCardContent>
            </HoverCard>
          </div>
        </div>
        <p className="mt-2 line-clamp-2 font-bold text-(--pc-ink)">{title}</p>
        <p className="text-xs text-(--pc-faint)">
          [{map.version}] by {map.creator ?? "-"}
        </p>
        <div className="mt-3 grid grid-cols-4 gap-1">
          {statCell({ label: "CS", value: fmt(map.cs), bold: true, tint: modColor })}
          {statCell({ label: "AR", value: fmt(map.ar), bold: true, tint: modColor })}
          {statCell({ label: "OD", value: fmt(map.od), bold: true, tint: modColor })}
          {statCell({ label: "HP", value: fmt(map.hp), bold: true, tint: modColor })}
          {statCell({ label: "时长", value: fmtLength(map.totalLength), tint: modColor })}
          {statCell({
            label: "MaxCombo",
            value: map.maxCombo != null ? String(map.maxCombo) : "-",
            tint: modColor,
          })}
          {statCell({ label: "BPM", value: fmt(map.bpm), tint: modColor })}
          {statCell({
            label: "★",
            value: fmt(map.starRating),
            color: starColor(map.starRating),
            tint: modColor,
          })}
        </div>
        {(map.selectedByUsername || map.selectedBy) && (
          <div className="mt-3 flex items-center gap-2">
            <UserAvatar
              username={map.selectedByUsername || map.selectedBy || "?"}
              avatarUrl={map.selectedByAvatar}
              osuId={map.selectedBy ?? undefined}
              className="h-6 w-6 rounded-full object-cover"
              fallbackClassName="bg-pc-yellow/30 text-[10px] font-bold text-(--pc-ink)"
            />
            <span className="text-xs text-(--pc-slate)">
              {map.selectedByUsername || map.selectedBy || "未知"}
            </span>
          </div>
        )}
        {map.comment && (
          <p className="mt-2 rounded-lg bg-(--pc-paper) px-2 py-1 text-xs text-(--pc-faint)">
            {map.comment}
          </p>
        )}
      </div>
    </div>
  );
}

function MapTable({
  group,
  useUnicode,
  onPreview,
}: {
  group: ModGroup;
  useUnicode: boolean;
  onPreview: (map: MapSelection) => void;
}) {
  // 列是否展示“物件数”由整组决定，保证 th 与 td 数量一致
  const showObjs = group.items.some((m) => m.moddedStats?.totalHitObjects != null);
  // 表头底色跟随该组的 MOD 配色（th 继承行文字色，浅色 mod 自动用深色字）
  const modColor = MOD_COLORS[group.mod] ?? "#666";
  return (
    <PaperTable minWidth={760}>
      <Thead>
        <tr
          className="[&_th]:text-inherit"
          style={{ backgroundColor: modColor, color: modFg(modColor) }}
        >
          <Th>MOD</Th>
          <Th className="min-w-25 min-h-9">封面</Th>
          <Th className="w-full">图名</Th>
          <Th>CS</Th>
          <Th>AR</Th>
          <Th>OD</Th>
          <Th>BPM</Th>
          <Th>时长</Th>
          <Th>Max</Th>
          {showObjs && <Th>物件数</Th>}
          <Th>星级</Th>
        </tr>
      </Thead>
      <tbody>
        {group.items.map((m) => {
          const title = displayTitle(m, useUnicode);
          const objs = m.moddedStats?.totalHitObjects;
          return (
            <tr
              key={m.id}
              onClick={(e) => {
                const target = e.target as HTMLElement;
                if (target.closest("a")) return;
                void copyText(String(m.beatmapId), " BID");
              }}
              title="点击复制 BID"
              className="group cursor-pointer border-b border-(--pc-border)/60 transition-colors hover:bg-(--pc-paper)"
            >
              <td className="relative overflow-visible px-4 py-3">
                <span className="relative inline-flex items-start">
                  <span
                    className="text-sm font-bold"
                    style={{ color: modTextOnPaper(MOD_COLORS[modBase(m)] ?? "#666") }}
                  >
                    {m.modGroup ?? "NM"}
                    {m.modPosition ?? ""}
                  </span>
                  <div className="absolute left-full -top-6 ml-1 w-max max-w-[160px] z-1">
                    <ModChips
                      map={m}
                      compact
                      className="w-max rounded-md bg-(--pc-border) px-1 py-1"
                    />
                  </div>
                </span>
              </td>
              <td className="px-4 py-3">
                <div className="relative h-10 w-16">
                  {m.coverUrl ? (
                    <img
                      src={m.coverUrl}
                      alt=""
                      className="h-10 w-16 rounded-md object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="h-10 w-16 rounded-md bg-pc-yellow/30" />
                  )}
                  <ReplayPlayButton map={m} onPreview={onPreview} variant="table" alwaysVisible />
                  {(m.isOrigin || m.isCustome) && (
                    <span className="absolute -right-1 -top-1 flex flex-col items-end gap-0.5">
                      {m.isOrigin && (
                        <Badge variant="blue" className="px-1 py-0 text-[9px] leading-tight">
                          原创
                        </Badge>
                      )}
                      {m.isCustome && (
                        <Badge variant="yellow" className="px-1 py-0 text-[9px] leading-tight">
                          定制
                        </Badge>
                      )}
                    </span>
                  )}
                </div>
              </td>
              <td className="px-4 py-3">
                <a
                  href={osuLink(m)}
                  target="_blank"
                  rel="noreferrer"
                  className="block font-bold text-(--pc-ink) transition-colors hover:text-pc-primary"
                >
                  {title}
                </a>
                {m.version && (
                  <span className="mt-0.5 block text-xs text-(--pc-faint)">[{m.version}]</span>
                )}
              </td>
              <td className="px-4 py-3 font-sans text-(--pc-ink)">{fmt(m.cs)}</td>
              <td className="px-4 py-3 font-sans text-(--pc-ink)">{fmt(m.ar)}</td>
              <td className="px-4 py-3 font-sans text-(--pc-ink)">{fmt(m.od)}</td>
              <td className="px-4 py-3 font-sans text-(--pc-ink)">{fmt(m.bpm)}</td>
              <td className="px-4 py-3 font-sans text-(--pc-ink)">{fmtLength(m.totalLength)}</td>
              <td className="px-4 py-3 font-sans text-(--pc-ink)">
                {m.maxCombo != null ? m.maxCombo : "-"}
              </td>
              {showObjs && <td className="px-4 py-3 font-sans text-(--pc-ink)">{objs ?? "-"}</td>}
              <td
                className="px-4 py-3 font-sans font-bold"
                style={{ color: starColor(m.starRating) }}
              >
                {fmt(m.starRating)}★
              </td>
            </tr>
          );
        })}
      </tbody>
    </PaperTable>
  );
}

export default function MappoolPage() {
  const { settings, settingsLoaded, refreshSettings } = useApp();
  const [urlCategory] = useState<string | null>(() =>
    normalizeCategory(new URLSearchParams(window.location.search).get("category")),
  );
  /** 用户在首次同步完成前已手动改过的筛选项，不被随后到达的 settings 覆盖 */
  const seasonTouchedRef = useRef(false);
  const categoryTouchedRef = useRef(false);
  // 首次载入(init=false)允许自动同步到最新赛季/当前阶段并持久化；之后(init=true)保持用户选择
  const [init, setInit] = useStoredState<boolean>("mappool_init", false, {
    storage: safeLocalStorage,
  });

  const [category, setCategory] = useStoredState<string>(
    "mappool_category",
    CATEGORY_OPTIONS[0].value,
    { storage: categoryStorage },
  );
  const [view, setView] = useStoredState<ViewMode>("mappool_view", "card", {
    storage: safeLocalStorage,
  });
  // 与旧版一致：原曲名开关在 localStorage 中存 "1" / "0"
  const [unicodeRaw, setUnicodeRaw] = useStoredState<string>("mappool_unicode", "0", {
    storage: safeLocalStorage,
  });
  const useUnicode = unicodeRaw === "1";
  const { openPreview, previewDialog } = useAutoReplayPreview();

  // 与全局「返回顶部」按钮同步：它出现时筛选按钮让位到左侧，未出现时右移到它的位置
  const [backToTopVisible, setBackToTopVisible] = useState(false);
  const [retryingSettings, setRetryingSettings] = useState(false);
  useEffect(() => {
    const onScroll = () => setBackToTopVisible(window.scrollY > 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const toggleUnicode = () => setUnicodeRaw((v) => (v === "1" ? "0" : "1"));
  const [season, setSeason] = useStoredState<string>(
    "mappool_season",
    settings?.current_season || "",
    { storage: safeLocalStorage },
  );

  const seasonSelectOptions = (() => {
    const pool = buildSeasonOptions(settings);
    if (pool.length === 0) {
      return season ? [{ value: season, label: season.toUpperCase() }] : [];
    }
    if (season && !pool.some((o) => o.value.toLowerCase() === season.toLowerCase())) {
      return [...pool, { value: season, label: season.toUpperCase() }];
    }
    return pool;
  })();

  // 首次同步必须等 settings 真正返回；此前挂载就写 init 会让赛季一直为空。
  useEffect(() => {
    if (init || !settingsLoaded || !settings) return;
    const pool = buildSeasonOptions(settings);
    const cur = (settings.current_season ?? "").trim().toLowerCase();
    if (!seasonTouchedRef.current) {
      if (cur) {
        const matched = pool.find((o) => o.value.toLowerCase() === cur);
        setSeason(matched?.value ?? cur);
      } else if (pool.length > 0) {
        setSeason(pool[pool.length - 1].value);
      }
    }
    const stage = (settings.current_season_stage ?? "").trim().toLowerCase();
    const mapped = stage ? STAGE_TO_CATEGORY[stage] : undefined;
    if (!categoryTouchedRef.current && !urlCategory && mapped) {
      setCategory(mapped);
    }
    setInit(true);
  }, [init, settingsLoaded, settings, urlCategory, setSeason, setCategory, setInit]);

  const retrySettings = async () => {
    if (retryingSettings) return;
    setRetryingSettings(true);
    await refreshSettings();
    setRetryingSettings(false);
  };

  // Reflect category in the URL（保留 path/hash 与其他 query 参数，便于分享深链）
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set("category", category);
    const suffix = params.toString();
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${suffix ? `?${suffix}` : ""}${window.location.hash}`,
    );
  }, [category]);

  // settings 请求结束后即可按当前赛季/轮次拉取图池：
  // 即使 /api/settings 失败，也用 localStorage/默认赛季继续，避免永久停留在 loading。
  const settingsReady = settingsLoaded;
  const settingsUnavailable = settingsReady && !settings && !season;
  const curSeasonSetting = (settings?.current_season ?? "").trim().toLowerCase();
  const seasonSettled =
    init || !curSeasonSetting || season.trim().toLowerCase() === curSeasonSetting;
  const stageSetting = (settings?.current_season_stage ?? "").trim().toLowerCase();
  const stageMapped = stageSetting ? STAGE_TO_CATEGORY[stageSetting] : undefined;
  const categorySettled = init || !stageMapped || category === stageMapped;
  const { data, loading, error, run } = useAsync<MapSelection[]>();

  const poolUrl = (s: string, c: string) =>
    "/api/map-selections" +
    (s ? `?season=${encodeURIComponent(s)}&approved=true&category=${encodeURIComponent(c)}` : "");

  useEffect(() => {
    if (!settingsReady || !season || !seasonSettled || !categorySettled) return;
    void run(() => api.get<MapSelection[]>(poolUrl(season, category)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsReady, season, category, seasonSettled, categorySettled]);

  if (String(settings?.mappool_visible ?? "true") === "false") {
    return (
      <div className="bg-(--pc-paper)">
        <div className="mx-auto max-w-[1600px] px-4 py-16 md:px-8">
          <EmptyState label="图池尚未公开，敬请期待" />
        </div>
      </div>
    );
  }

  const groups = groupMaps(data ?? []);

  /** 筛选控件（桌面顶部栏与移动 Popover 共用同一份状态；赛季用 Select、轮次用按钮组切换） */
  const filterControls = (compact: boolean) => (
    <div className={compact ? "grid gap-3 text-right" : "flex flex-wrap items-center gap-3"}>
      {/* 赛季 / 轮次 */}
      <div className={compact ? "grid gap-2" : "flex flex-wrap items-end gap-3"}>
        <div className="flex flex-col gap-1">
          {compact && <span className="text-[11px] font-bold text-(--pc-faint)">赛季</span>}
          <Select
            value={season}
            onValueChange={(v) => {
              seasonTouchedRef.current = true;
              setSeason(v);
            }}
          >
            <SelectTrigger className={cn("w-full text-xs", compact ? "h-9" : "h-10 w-36 text-sm")}>
              <SelectValue placeholder="选择赛季" />
            </SelectTrigger>
            <SelectContent>
              {seasonSelectOptions.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1">
          {compact && <span className="text-[11px] font-bold text-(--pc-faint)">轮次</span>}
          <div
            className={cn(
              "flex flex-wrap items-center gap-1 rounded-xl border-2 border-(--pc-border) bg-(--pc-paper) p-1",
              !compact && "h-10",
            )}
          >
            {CATEGORY_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => {
                  categoryTouchedRef.current = true;
                  setCategory(o.value);
                }}
                className={cn(
                  "rounded-lg px-2.5 text-xs font-bold transition-colors",
                  compact ? "py-1" : "h-full py-1.5",
                  category === o.value
                    ? "bg-pc-blue text-pc-cream"
                    : "text-(--pc-slate) hover:text-(--pc-ink)",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 视图 / 原曲名 */}
      <div className={cn("flex flex-wrap items-center gap-2", compact && "justify-end")}>
        <div
          className={cn(
            "flex items-center gap-1 rounded-xl bg-(--pc-paper) border-2 border-(--pc-border) p-1",
            !compact && "h-10",
          )}
        >
          {(["card", "table"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cn(
                "rounded-lg px-3 text-xs font-bold transition-colors",
                compact ? "py-1" : "h-full px-4 text-sm",
                view === v ? "bg-pc-blue text-pc-cream" : "text-(--pc-slate) hover:text-(--pc-ink)",
              )}
            >
              {v === "card" ? "卡片" : "表格"}
            </button>
          ))}
        </div>
        <button
          onClick={toggleUnicode}
          className={cn(
            "inline-flex items-center justify-center gap-1.5 rounded-xl border-2 px-3 text-xs font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200",
            compact ? "h-9" : "h-10 px-4 text-sm",
            useUnicode
              ? "border-pc-yellow bg-pc-yellow text-(--pc-on-light)"
              : "border-(--pc-border) bg-(--pc-paper) text-(--pc-slate) hover:text-(--pc-ink)",
          )}
        >
          {useUnicode ? (
            <ToggleRight className="h-4 w-4 shrink-0" />
          ) : (
            <ToggleLeft className="h-4 w-4 shrink-0" />
          )}
          原曲名
        </button>
      </div>

      {/* 下载 / OPP 联动 */}
      <div
        className={cn(
          "flex flex-wrap items-center gap-2 border-t-2 border-(--pc-border) pt-3",
          compact
            ? "justify-end [&_button]:h-11 [&_button]:px-5 [&_button]:text-sm"
            : "ml-auto border-t-0 pt-0 [&_button]:h-10 [&_button]:px-4 [&_button]:text-sm [&_a]:h-10 [&_a]:px-4 [&_a]:text-sm",
        )}
      >
        <BulkDownload maps={loading ? [] : (data ?? [])} season={season} category={category} />
        <OppPoolButton
          season={season}
          category={category}
          className={compact ? "max-sm:hidden" : ""}
        />
      </div>
    </div>
  );

  return (
    <div className="bg-(--pc-paper)">
      <PageHeader title="图池" tag="MAPPOOL / 图池" accent="var(--pc-blue)" />
      <div className="mx-auto max-w-[1600px] px-4 py-6 md:px-8 md:py-8">
        {/* 桌面端：顶部完整筛选栏 */}
        <div className="mb-6 hidden sm:block">
          <div className="paper-toolbar p-3">{filterControls(false)}</div>
        </div>

        {/* 移动端：轻量状态条（只显示赛季与轮次） */}
        <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-(--pc-slate) sm:hidden">
          <span className="font-bold text-(--pc-ink)">
            {season ? season.toUpperCase() : "全部赛季"}
          </span>
          <span className="text-(--pc-faint)">·</span>
          <span>{CATEGORY_LABEL[category] ?? category}</span>
        </div>

        {settingsUnavailable &&
          (retryingSettings ? (
            <LoadingBlock label="重新加载站点设置…" />
          ) : (
            <ErrorBlock
              message="加载站点设置失败，无法确定当前赛季"
              onRetry={() => void retrySettings()}
            />
          ))}

        {!settingsUnavailable && (!settingsReady || loading) && (
          <LoadingBlock label="正在加载图池…" />
        )}
        {!settingsUnavailable && settingsReady && error && (
          <ErrorBlock
            message={error}
            onRetry={() => void run(() => api.get<MapSelection[]>(poolUrl(season, category)))}
          />
        )}

        {!settingsUnavailable && settingsReady && !loading && !error && groups.length === 0 && (
          <EmptyState label="该轮次暂未公开选图" />
        )}

        {!settingsUnavailable && settingsReady && !loading && !error && groups.length > 0 && (
          <div className="flex flex-col gap-10">
            {groups.map((g) => (
              <section key={g.mod}>
                {view === "card" ? (
                  <>
                    <h2 className="sr-only">{MOD_DISPLAY[g.mod] ?? g.mod}</h2>
                    <ModWordmark mod={g.mod} />
                    <div className="relative z-10">
                      <GroupBackdrop mod={g.mod} />
                      <div className="relative z-10 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                        {g.items.map((m) => (
                          <MapCard
                            key={m.id}
                            map={m}
                            useUnicode={useUnicode}
                            onPreview={openPreview}
                          />
                        ))}
                      </div>
                      <ModWordmarkKnockout mod={g.mod} />
                    </div>
                  </>
                ) : (
                  <>
                    <h2 className="sr-only">{MOD_DISPLAY[g.mod] ?? g.mod}</h2>
                    <ModWordmark mod={g.mod} />
                    <div className="relative z-10">
                      <GroupBackdrop mod={g.mod} />
                      <div className="relative z-10">
                        <MapTable group={g} useUnicode={useUnicode} onPreview={openPreview} />
                      </div>
                      <ModWordmarkKnockout mod={g.mod} />
                    </div>
                  </>
                )}
              </section>
            ))}
          </div>
        )}

        {/* 移动端浮动筛选按钮：固定在右下角「返回顶部」左侧；桌面端用顶部筛选栏 */}
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label="图池筛选与工具"
              className={cn(
                "group fixed bottom-6 z-40 grid h-12 w-12 place-items-center rounded-full border-2 border-(--pc-border)",
                "bg-(--pc-white) text-(--pc-ink) shadow-[3px_3px_0px_rgba(0,0,0,0.12)]",
                "transition-[right,background-color,box-shadow,transform] duration-300 ease-out",
                "hover:bg-(--pc-paper) hover:shadow-[4px_4px_0px_rgba(0,0,0,0.14)] active:scale-95",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pc-primary/40 sm:hidden",
                backToTopVisible ? "right-20" : "right-6",
              )}
            >
              <SlidersHorizontal className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </PopoverTrigger>
          <PopoverContent
            side="top"
            align="end"
            sideOffset={12}
            className="w-[min(22rem,calc(100vw-2rem))] rounded-2xl p-4 sm:hidden"
          >
            <div className="mb-3 flex items-center justify-end gap-2 text-sm font-bold text-(--pc-ink)">
              <SlidersHorizontal className="h-4 w-4 text-pc-primary" />
              图池筛选与工具
            </div>

            {filterControls(true)}
          </PopoverContent>
        </Popover>
        {previewDialog}
      </div>
    </div>
  );
}
