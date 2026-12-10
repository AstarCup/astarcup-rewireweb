import type { ReactNode } from "react";
import type { MapSelection } from "@/lib/types";
import { fmt } from "@/lib/utils";
import { fmtLength, starColor } from "@/lib/mappool";
import { MapStatCell } from "./StatCell";

/** 从谱面生成 8 个只读数值格；bold 只作用于 CS/AR/OD/HP（与卡片视图原样一致） */
export function mapStatCells(
  map: MapSelection,
  opts: { bold?: boolean; modColor?: string } = {},
): ReactNode[] {
  const tint = opts.modColor;
  const bold = opts.bold ?? false;
  return [
    <MapStatCell key="cs" label="CS" value={fmt(map.cs)} bold={bold} tint={tint} />,
    <MapStatCell key="ar" label="AR" value={fmt(map.ar)} bold={bold} tint={tint} />,
    <MapStatCell key="od" label="OD" value={fmt(map.od)} bold={bold} tint={tint} />,
    <MapStatCell key="hp" label="HP" value={fmt(map.hp)} bold={bold} tint={tint} />,
    <MapStatCell key="length" label="时长" value={fmtLength(map.totalLength)} tint={tint} />,
    <MapStatCell
      key="maxCombo"
      label="MaxCombo"
      value={map.maxCombo != null ? String(map.maxCombo) : "-"}
      tint={tint}
    />,
    <MapStatCell key="bpm" label="BPM" value={fmt(map.bpm)} tint={tint} />,
    <MapStatCell
      key="star"
      label="★"
      value={fmt(map.starRating)}
      color={starColor(map.starRating)}
      tint={tint}
    />,
  ];
}
