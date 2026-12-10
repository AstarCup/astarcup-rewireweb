import { useEffect, useState } from "react";
import { getBeatmapCached, type OsuBeatmap } from "@/lib/ref";

/** 拉取谱面信息并忽略卸载后的响应（裁判面板共用） */
export function useBeatmap(beatmapId?: number | null): OsuBeatmap | null {
  const [map, setMap] = useState<OsuBeatmap | null>(null);
  useEffect(() => {
    let alive = true;
    setMap(null);
    if (beatmapId == null) return () => { alive = false; };
    void getBeatmapCached(beatmapId).then((m) => {
      if (alive) setMap(m);
    });
    return () => {
      alive = false;
    };
  }, [beatmapId]);
  return map;
}
