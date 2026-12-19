import { CirclePlay } from "lucide-react";
import type { MapSelection } from "@/lib/types";
import { cn } from "@/lib/utils";

/** 封面中心的 Auto 预览按钮；没有 beatmapsetId 的原创/定制图无法从 Sayobot 取谱。 */
export function ReplayPlayButton({
  map,
  onPreview,
  variant,
  alwaysVisible = false,
}: {
  map: MapSelection;
  onPreview: (map: MapSelection) => void;
  variant: "card" | "table";
  /** 公开图池需要一直可见；后台保留 hover 显示。 */
  alwaysVisible?: boolean;
}) {
  if (map.beatmapsetId == null || map.beatmapsetId <= 0) return null;

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onPreview(map);
      }}
      title="Auto 预览（replayviewer-js）"
      aria-label={`Auto 预览 ${map.artist ?? ""} - ${map.title}`}
      className={cn(
        "absolute inset-0 m-auto grid place-items-center text-white drop-shadow transition hover:scale-110",
        alwaysVisible
          ? "opacity-100"
          : "opacity-0 group-hover:opacity-100 focus-visible:opacity-100 max-[767px]:opacity-100",
        variant === "card"
          ? "h-12 w-12 drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)]"
          : "h-6 w-6 drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]",
      )}
    >
      <CirclePlay className={variant === "card" ? "h-11 w-11" : "h-6 w-6"} strokeWidth={2} />
    </button>
  );
}
