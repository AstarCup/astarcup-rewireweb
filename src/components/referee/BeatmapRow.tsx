/**
 * 谱面行（纯展示）：封面 / 标题 / 槽位徽章 / 元信息由调用方算好后传入。
 * - list：公开图池 pick 列表里的紧凑按钮行；
 * - card：房间图池队列里的卡片行（封面做背景 + 额外统计 / 操作区）。
 */
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ListBeatmapRowProps {
  layout?: "list";
  coverUrl?: string | null;
  slot: ReactNode;
  slotStyle?: CSSProperties;
  title: ReactNode;
  meta: ReactNode;
  trailing?: ReactNode;
  selected?: boolean;
  onClick: () => void;
}

interface CardBeatmapRowProps {
  layout: "card";
  /** 绝对定位的背景封面（由调用方用 useBeatmap 取图） */
  cover: ReactNode;
  badges: ReactNode;
  title: ReactNode;
  stats: ReactNode;
  pills: ReactNode;
  actions: ReactNode;
}

export type BeatmapRowProps = ListBeatmapRowProps | CardBeatmapRowProps;

export function BeatmapRow(props: BeatmapRowProps) {
  if (props.layout === "card") {
    return (
      <div className="relative overflow-hidden rounded-xl border-2 border-(--pc-border) bg-(--pc-white) shadow-[2px_2px_0px_rgba(0,0,0,0.06)]">
        {props.cover}
        <div className="relative flex items-start justify-between gap-2 p-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">{props.badges}</div>
            <div className="mt-1 text-sm font-bold break-words text-(--pc-ink)">
              {props.title}
            </div>
            {props.stats}
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-medium text-(--pc-slate)">
              {props.pills}
            </div>
          </div>
          {props.actions}
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left transition-colors",
        props.selected ? "bg-pc-primary/10 ring-2 ring-pc-primary/40" : "hover:bg-(--pc-paper)",
      )}
    >
      {props.coverUrl ? (
        <img
          src={props.coverUrl}
          alt=""
          loading="lazy"
          className="h-9 w-16 shrink-0 rounded-md border border-(--pc-border) object-cover"
        />
      ) : (
        <span className="h-9 w-16 shrink-0 rounded-md border-2 border-dashed border-(--pc-border) bg-(--pc-paper)" />
      )}
      <span
        className="w-14 shrink-0 rounded px-1 py-0.5 text-center text-[10px] font-bold"
        style={props.slotStyle}
      >
        {props.slot}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold text-(--pc-ink)">{props.title}</span>
        <span className="block truncate text-[10px] text-(--pc-faint)">{props.meta}</span>
      </span>
      {props.trailing}
    </button>
  );
}

export default BeatmapRow;
