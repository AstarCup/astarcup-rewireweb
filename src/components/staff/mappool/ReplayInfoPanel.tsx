import { memo } from "react";
import { Circle, Clipboard, Download, Globe, MessageSquare } from "lucide-react";
import UserAvatar from "@/components/UserAvatar";
import ModChips from "./ModChips";
import { MOD_COLORS, modBase, modTextOnPaper } from "@/lib/mods";
import { formatDateTime, osuAvatarUrl } from "@/lib/utils";
import { copyText } from "@/lib/notify";
import { osuMapUrl, sayobotUrl } from "./helpers";
import type { MapComment, MapSelection } from "@/lib/types";
import { MapInfo, MapStatsGrid } from "./MapDetailParts";
import { mapStatCells } from "./mapStatCells";

/** 预览弹窗里视频下方的谱面信息，样式与后台卡片一致 */
export const ReplayMapInfo = memo(function ReplayMapInfo({ map }: { map: MapSelection | null }) {
  if (!map) return null;
  const modColor = MOD_COLORS[modBase(map)] ?? "#666";

  return (
    <div className="bg-(--pc-white) p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="text-2xl font-bold leading-none"
            style={{ color: modTextOnPaper(modColor) }}
          >
            {modBase(map)}
            {map.modPosition != null ? ` ${map.modPosition}` : ""}
          </span>
          <ModChips map={map} />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={`osu://b/${map.beatmapId}`}
            title="osu!direct 打开"
            aria-label="osu!direct 打开"
            className="grid h-8 w-8 place-items-center rounded-full bg-(--pc-paper) text-(--pc-faint) transition hover:text-pc-primary"
          >
            <Circle className="h-4 w-4" />
          </a>
          <a
            href={sayobotUrl(map)}
            target="_blank"
            rel="noreferrer"
            title="Sayobot 下载"
            aria-label="Sayobot 下载"
            className="grid h-8 w-8 place-items-center rounded-full bg-(--pc-paper) text-(--pc-faint) transition hover:text-pc-primary"
          >
            <Download className="h-4 w-4" />
          </a>
          <a
            href={osuMapUrl(map)}
            target="_blank"
            rel="noreferrer"
            title="打开 osu beatmap web"
            aria-label="打开 osu beatmap web"
            className="grid h-8 w-8 place-items-center rounded-full bg-(--pc-paper) text-(--pc-faint) transition hover:text-pc-primary"
          >
            <Globe className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={() => void copyText(String(map.beatmapId), " BID")}
            title="复制 BID"
            aria-label="复制 BID"
            className="grid h-8 w-8 place-items-center rounded-full bg-(--pc-paper) text-(--pc-faint) transition hover:text-pc-primary"
          >
            <Clipboard className="h-4 w-4" />
          </button>
        </div>
      </div>

      <MapInfo
        map={map}
        titleClassName="mt-3 line-clamp-2 text-lg font-bold text-(--pc-ink)"
        metaClassName="text-sm text-(--pc-faint)"
      />

      <MapStatsGrid
        className="mt-4 grid-cols-4 gap-2"
        cells={mapStatCells(map, { modColor })}
      />

      <div className="mt-4 flex items-center gap-2">
        {map.selectedByAvatar || osuAvatarUrl(map.selectedBy) ? (
          <img
            src={map.selectedByAvatar || osuAvatarUrl(map.selectedBy)}
            alt=""
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <div className="grid h-7 w-7 place-items-center rounded-full bg-pc-yellow/30 text-[10px] font-bold text-(--pc-ink)">
            {(map.selectedByUsername || map.selectedBy || "?").slice(0, 1)}
          </div>
        )}
        <span className="text-sm text-(--pc-slate)">
          {map.selectedByUsername || map.selectedBy || "未知提名者"}
        </span>
        <MessageSquare className="ml-auto h-4 w-4 text-(--pc-faint)" />
      </div>

      {map.comment && (
        <p className="mt-3 rounded-lg bg-(--pc-paper) px-2 py-1.5 text-xs text-(--pc-faint)">
          备注：{map.comment}
        </p>
      )}
    </div>
  );
});

/** 预览弹窗右侧评论栏 */
export const ReplayComments = memo(function ReplayComments({ comments }: { comments: MapComment[] }) {
  return (
    <aside className="flex flex-col border-t border-(--pc-border) bg-(--pc-white) lg:min-h-0 lg:border-l lg:border-t-0">
      <div className="flex items-center gap-2 border-b border-(--pc-border) px-4 py-3">
        <MessageSquare className="h-4 w-4 text-pc-primary" />
        <h3 className="font-bold text-sm text-(--pc-ink)">评论</h3>
        <span className="rounded-full bg-(--pc-paper) px-2 py-0.5 text-xs text-(--pc-slate)">
          {comments.length}
        </span>
      </div>
      <div className="p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
        {comments.length === 0 ? (
          <p className="py-10 text-center text-xs text-(--pc-faint)">暂无评论</p>
        ) : (
          <div className="flex flex-col gap-4">
            {comments.map((c) => (
              <div key={c.id} className="flex gap-2.5 border-b border-(--pc-border) pb-4 last:border-0">
                <UserAvatar
                  username={c.username}
                  avatarUrl={c.avatarUrl}
                  osuId={c.userId}
                  className="h-8 w-8 shrink-0 rounded-lg"
                  fallbackClassName="bg-pc-yellow/30 text-[10px] font-bold text-(--pc-ink)"
                  uppercase
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-bold text-sm text-(--pc-ink)">{c.username}</span>
                    <span className="text-[10px] text-(--pc-faint)">
                      {c.createdAt ? formatDateTime(c.createdAt) : ""}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-(--pc-slate)">
                    {c.comment}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
});
