import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Copy, Disc3, Download, ExternalLink, Loader2, MessageSquare, Send } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import UserAvatar from "@/components/UserAvatar";
import ModChips from "./ModChips";
import { MOD_COLORS, modBase, modBadgeStyle } from "@/lib/mods";
import { formatDate, formatDateTime } from "@/lib/utils";
import { copyText } from "@/lib/notify";
import { useApp } from "@/lib/app-context";
import { api, qs } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { osuMapUrl, sayobotUrl } from "./helpers";
import type { MapComment, MapSelection } from "@/lib/types";
import { MapInfo, MapStatsGrid } from "./MapDetailParts";
import { mapStatCells } from "./mapStatCells";

const actionTileClass =
  "group flex h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-[6px_6px_12px_6px] border border-(--pc-border) bg-(--pc-paper) text-[10px] font-bold leading-none text-(--pc-slate) transition hover:-translate-y-0.5 hover:border-pc-primary hover:bg-(--pc-white) hover:text-pc-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pc-primary";

/** 预览弹窗右侧的谱面信息：主信息（曲名/难度）在上，数值与备注按层级弱化 */
export const ReplayMapInfo = memo(function ReplayMapInfo({ map }: { map: MapSelection | null }) {
  if (!map) return null;
  const modColor = MOD_COLORS[modBase(map)] ?? "#666";
  const nominator = map.selectedByUsername || map.selectedBy || "未知提名者";
  const selectedDate = map.selectedAt ? formatDate(map.selectedAt) : "";

  return (
    <section aria-label="谱面信息" className="p-4 sm:p-5">
      <div className="flex items-center gap-2 pr-10">
        <span
          className="inline-flex h-5 items-center rounded-[4px_4px_9px_4px] px-2 text-[11px] font-black leading-none shadow-[2px_2px_0_rgba(0,0,0,0.08)]"
          style={modBadgeStyle(modColor)}
        >
          {modBase(map)}
          {map.modPosition != null ? ` ${map.modPosition}` : ""}
        </span>
      </div>

      <MapInfo
        map={map}
        titleClassName="mt-2 line-clamp-2 text-base font-bold leading-snug text-(--pc-ink)"
        metaClassName="mt-1 line-clamp-2 text-xs leading-relaxed text-(--pc-faint)"
      />

      <div className="mt-2 empty:hidden">
        <ModChips map={map} />
      </div>

      <MapStatsGrid className="mt-3 grid-cols-4 gap-1.5" cells={mapStatCells(map, { modColor })} />

      <div className="mt-3 flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-[10px] font-bold uppercase text-(--pc-faint)">提名</span>
        <UserAvatar
          username={nominator}
          avatarUrl={map.selectedByAvatar}
          osuId={map.selectedBy ?? undefined}
          className="h-6 w-6 shrink-0"
          fallbackClassName="bg-pc-yellow/30 text-[10px] font-bold text-(--pc-ink)"
          uppercase
        />
        <span
          className="min-w-0 truncate text-xs font-semibold text-(--pc-slate)"
          title={nominator}
        >
          {nominator}
        </span>
        {selectedDate && (
          <span className="ml-auto shrink-0 text-[10px] text-(--pc-faint)">{selectedDate}</span>
        )}
      </div>

      {map.comment && (
        <p className="mt-2 rounded-[6px_6px_12px_6px] bg-(--pc-paper) px-3 py-2 text-xs leading-relaxed text-(--pc-slate)">
          <span className="mr-1 font-bold text-(--pc-faint)">备注</span>
          {map.comment}
        </p>
      )}

      <div className="mt-3 grid grid-cols-4 gap-1.5">
        <a
          href={`osu://b/${map.beatmapId}`}
          title="osu!direct 打开"
          aria-label="用 osu!direct 打开"
          className={actionTileClass}
        >
          <Disc3 className="h-4 w-4" aria-hidden />
          <span>osu!direct</span>
        </a>
        <a
          href={sayobotUrl(map)}
          target="_blank"
          rel="noreferrer"
          title="Sayobot 下载谱面"
          aria-label="Sayobot 下载谱面"
          className={actionTileClass}
        >
          <Download className="h-4 w-4" aria-hidden />
          <span>下载</span>
        </a>
        <a
          href={osuMapUrl(map)}
          target="_blank"
          rel="noreferrer"
          title="在 osu! 官网打开谱面页"
          aria-label="在 osu! 官网打开谱面页"
          className={actionTileClass}
        >
          <ExternalLink className="h-4 w-4" aria-hidden />
          <span>网页</span>
        </a>
        <button
          type="button"
          onClick={() => void copyText(String(map.beatmapId), " BID")}
          title="复制 Beatmap ID"
          aria-label="复制 Beatmap ID"
          className={actionTileClass}
        >
          <Copy className="h-4 w-4" aria-hidden />
          <span>复制 BID</span>
        </button>
      </div>
    </section>
  );
});

/** 预览弹窗右侧评论栏：位于谱面信息之后，空态保持紧凑，不抢占主要信息空间 */
export const ReplayComments = memo(function ReplayComments({
  mapId,
  comments,
  onCommentsChange,
}: {
  mapId: number | null;
  comments: MapComment[];
  onCommentsChange?: (mapId: number, comments: MapComment[]) => void;
}) {
  const { user } = useApp();
  const [items, setItems] = useState(comments);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const requestSeqRef = useRef(0);
  const onCommentsChangeRef = useRef(onCommentsChange);
  onCommentsChangeRef.current = onCommentsChange;

  // 父页面评论变化（例如在卡片评论弹窗里删改）时同步当前列表。
  useEffect(() => {
    setItems(comments);
  }, [comments]);

  useEffect(() => {
    setText("");
  }, [mapId]);

  const refreshComments = useCallback(async () => {
    if (mapId == null) return;
    const seq = ++requestSeqRef.current;
    const res = await api.get<MapComment[]>(
      "/api/map-selections/comments" + qs({ mapSelectionId: mapId }),
    );
    if (seq !== requestSeqRef.current || !res.ok) return;
    setItems(res.data);
    onCommentsChangeRef.current?.(mapId, res.data);
  }, [mapId]);

  // 打开时静默刷新一次，避免点击过快时看到父级尚未完成的旧评论列表。
  useEffect(() => {
    void refreshComments();
    return () => {
      requestSeqRef.current += 1;
    };
  }, [refreshComments]);

  const submit = async () => {
    const clean = text.trim();
    if (!clean || mapId == null || !user || submitting) return;
    setSubmitting(true);
    const res = await api.post(`/api/map-selections/${mapId}/comments`, { comment: clean });
    if (!res.ok) {
      setSubmitting(false);
      toast({ variant: "destructive", title: "评论发送失败", description: res.error.message });
      return;
    }

    // 先乐观插入，网络刷新失败也能立即看到自己刚发的评论；随后用服务端结果校准。
    const optimistic: MapComment = {
      id: -Date.now(),
      mapSelectionId: mapId,
      userId: user.osuId,
      username: user.username,
      avatarUrl: user.avatarUrl,
      comment: clean,
      createdAt: new Date().toISOString(),
    };
    const next = [optimistic, ...items];
    setItems(next);
    onCommentsChangeRef.current?.(mapId, next);
    setText("");
    toast({ title: "评论已添加" });
    await refreshComments();
    setSubmitting(false);
  };

  const canSubmit = !!user && mapId != null && !submitting && text.trim().length > 0;

  return (
    <section aria-label="评论" className="border-t border-(--pc-border)">
      <div className="flex items-center gap-2 px-4 py-3 sm:px-5">
        <MessageSquare className="h-4 w-4 text-pc-primary" />
        <h3 className="text-sm font-bold text-(--pc-ink)">评论</h3>
        <span className="rounded-[4px_4px_10px_4px] bg-(--pc-paper) px-2 py-0.5 text-xs text-(--pc-slate)">
          {items.length}
        </span>
      </div>

      {user ? (
        <form
          className="flex items-start gap-2 px-4 pb-3 sm:px-5"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <UserAvatar
            username={user.username}
            avatarUrl={user.avatarUrl}
            osuId={user.osuId}
            className="mt-0.5 h-7 w-7 shrink-0"
            fallbackClassName="bg-pc-yellow/30 text-[10px] font-bold text-(--pc-ink)"
            uppercase
          />
          <Textarea
            rows={1}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
                return;
              }
              if (!text.trim() || submitting) return;
              event.preventDefault();
              void submit();
            }}
            maxLength={500}
            disabled={submitting}
            placeholder="写下评论…"
            aria-label="添加评论"
            title="Enter 发送，Shift + Enter 换行"
            className="replay-comment-input min-h-0 flex-1 resize-none bg-(--pc-paper) py-2"
          />
          <button
            type="submit"
            disabled={!canSubmit}
            aria-label="发送评论"
            title="发送评论（Enter），Shift + Enter 换行"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-pc-teal text-pc-cream shadow-[0_3px_10px_rgba(92,184,165,0.3)] transition hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-pc-teal disabled:pointer-events-none disabled:opacity-40"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </button>
        </form>
      ) : (
        <p className="mx-4 mb-3 rounded-[6px_6px_12px_6px] border border-dashed border-(--pc-border) px-3 py-2 text-xs text-(--pc-slate) sm:mx-5">
          <Link to="/register" className="font-bold text-pc-primary underline underline-offset-2">
            登录
          </Link>
          后参与评论
        </p>
      )}

      {items.length === 0 ? (
        <p className="mx-4 mb-4 rounded-[6px_6px_12px_6px] border border-dashed border-(--pc-border) px-3 py-3 text-center text-xs text-(--pc-faint) sm:mx-5">
          {user ? "还没有评论，来写第一条吧" : "暂无评论"}
        </p>
      ) : (
        <div className="flex flex-col gap-3 px-4 pb-4 sm:px-5">
          {items.map((c) => (
            <div
              key={c.id}
              className="flex gap-2.5 border-b border-(--pc-border) pb-3 last:border-0 last:pb-0"
            >
              <UserAvatar
                username={c.username}
                avatarUrl={c.avatarUrl}
                osuId={c.userId}
                className="h-8 w-8 shrink-0 rounded-full"
                fallbackClassName="bg-pc-yellow/30 text-[10px] font-bold text-(--pc-ink)"
                uppercase
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-sm font-bold text-(--pc-ink)">{c.username}</span>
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
    </section>
  );
});
