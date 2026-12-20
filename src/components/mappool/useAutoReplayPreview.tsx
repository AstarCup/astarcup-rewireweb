import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import type { MapComment, MapSelection } from "@/lib/types";
import { useAudioContext } from "@/hooks/useAudioContext";

// replayviewer-js / jszip 体积较大，只有点封面预览时才加载。
const AutoReplayDialog = lazy(() => import("@/components/staff/mappool/AutoReplayDialog"));
/** 稳定空数组，避免没有评论的选图每次预览都换一个新的 prop。 */
const EMPTY_COMMENTS: MapComment[] = [];

export interface AutoReplayPreviewOptions {
  /** 传了评论表就显示右侧评论栏；不传则使用单栏播放器（公开页）。 */
  commentsByMap?: Record<string, MapComment[]>;
  /** 查看器内新增评论后回传，供父页面同步卡片上的评论摘要 */
  onCommentsChange?: (mapId: number, comments: MapComment[]) => void;
}

/**
 * 后台选图页 / 公开图池共用的封面 Auto 回放预览。
 * 在点击回调里就创建 AudioContext，满足浏览器的自动播放策略；
 * 返回的 previewDialog 放在任意位置即可，弹窗通过 portal 渲染。
 */
export function useAutoReplayPreview({
  commentsByMap,
  onCommentsChange,
}: AutoReplayPreviewOptions = {}) {
  const [previewTarget, setPreviewTarget] = useState<MapSelection | null>(null);
  const ensureAudioContext = useAudioContext();
  const previewCtxRef = useRef<AudioContext | null>(null);

  const openPreview = useCallback(
    (map: MapSelection) => {
      previewCtxRef.current = ensureAudioContext();
      setPreviewTarget(map);
    },
    [ensureAudioContext],
  );

  // 只在组件卸载时关闭 AudioContext；关闭弹窗后复用，命中皮肤/音频解码缓存。
  useEffect(
    () => () => {
      previewCtxRef.current?.close().catch(() => {});
      previewCtxRef.current = null;
    },
    [],
  );

  const previewDialog = previewTarget ? (
    <Suspense fallback={null}>
      <AutoReplayDialog
        open
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPreviewTarget(null);
        }}
        map={previewTarget}
        comments={
          commentsByMap ? (commentsByMap[String(previewTarget.id)] ?? EMPTY_COMMENTS) : undefined
        }
        onCommentsChange={onCommentsChange}
        audioContext={previewCtxRef.current}
      />
    </Suspense>
  ) : null;

  return { openPreview, previewDialog };
}
