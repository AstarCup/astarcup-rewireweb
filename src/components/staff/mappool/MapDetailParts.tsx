import type { ReactNode } from "react";
import { MOD_COLORS, MOD_DISPLAY, modBadgeStyle } from "@/lib/mods";
import { cn } from "@/lib/utils";
import type { MapSelection } from "@/lib/types";

/** MOD 分组标题：徽章 + 张数（表格/卡片视图的差异由 className 控制） */
export function ModGroupHeader({
  mod,
  count,
  className = "flex items-center gap-3",
  badgeClassName = "rounded-lg px-2.5 py-1 text-sm font-bold shadow-[2px_2px_0px_rgba(0,0,0,0.1)]",
}: {
  mod: string;
  count: number;
  className?: string;
  badgeClassName?: string;
}) {
  return (
    <div className={className}>
      <span
        className={badgeClassName}
        style={modBadgeStyle(MOD_COLORS[mod])}
      >
        {MOD_DISPLAY[mod] ?? mod}
      </span>
      <span className="text-xs text-(--pc-slate)">{count} 张图</span>
    </div>
  );
}

/** 8 格数值区的统一容器（只读展示与表单输入共用同样的列布局） */
export function MapStatsGrid({
  cells,
  children,
  className,
}: {
  cells?: ReactNode[];
  children?: ReactNode;
  className?: string;
}) {
  return <div className={cn("grid", className)}>{cells ?? children}</div>;
}

/** 曲名 / 版本 / 谱师：卡片视图与预览面板的同一段信息 */
export function MapInfo({
  map,
  titleClassName = "mt-2 line-clamp-2 font-bold text-(--pc-ink)",
  metaClassName = "text-xs text-(--pc-faint)",
}: {
  map: MapSelection;
  titleClassName?: string;
  metaClassName?: string;
}) {
  const title = [map.artist_unicode || map.artist, map.title_unicode || map.title]
    .filter(Boolean)
    .join(" - ");
  return (
    <>
      <p className={titleClassName}>{title || "未知曲目"}</p>
      <p className={metaClassName}>
        [{map.version}] by {map.creator ?? "-"}
      </p>
    </>
  );
}
