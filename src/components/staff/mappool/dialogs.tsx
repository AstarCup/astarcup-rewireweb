import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useApp } from "@/lib/app-context";
import { api, qs } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog";
import { MOD_COLORS, modBadgeStyle, modBase, buildModRawJson } from "@/lib/mods";
import ModChips from "./ModChips";
import { seasonOptions as buildSeasonOptions } from "@/lib/types";
import { osuAvatarUrl } from "@/lib/utils";
import type { MapSelection, MapComment } from "@/lib/types";
import { MapFormFields, type MapType } from "./MapFormFields";
import { useMapStatsForm } from "./useMapStatsForm";
import { statFormValues } from "./helpers";

export function CommentDialog({
  open,
  onOpenChange,
  map,
  onCommentsChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  map: MapSelection | null;
  /** 评论增删或首次拉取成功后回传给父组件，保持卡片/预览中的评论同步 */
  onCommentsChange?: (mapId: number, comments: MapComment[]) => void;
}) {
  const [comments, setComments] = useState<MapComment[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [postBusy, setPostBusy] = useState(false);
  const [delBusy, setDelBusy] = useState<number | null>(null);
  const requestSeqRef = useRef(0);
  const onCommentsChangeRef = useRef(onCommentsChange);
  onCommentsChangeRef.current = onCommentsChange;

  const fetchComments = useCallback(async (mapId: number, silent = false) => {
    const seq = ++requestSeqRef.current;
    if (!silent) setLoading(true);
    setLoadError(null);
    const res = await api.get<Record<string, MapComment[]>>(
      "/api/map-selections/comments" + qs({ mapSelectionIds: String(mapId) }),
    );
    if (seq !== requestSeqRef.current) return;
    setLoading(false);
    if (!res.ok) {
      setLoadError(res.error.message);
      return;
    }
    const list = Object.values(res.data).flat();
    setComments(list);
    onCommentsChangeRef.current?.(mapId, list);
  }, []);

  const mapId = map?.id;
  useEffect(() => {
    if (!open || mapId == null) return;
    setComments([]);
    setLoadError(null);
    setText("");
    void fetchComments(mapId);
    return () => {
      // 关闭或切换到另一张图后，旧请求的结果不再允许覆盖当前内容
      requestSeqRef.current += 1;
    };
  }, [open, mapId, fetchComments]);

  const add = async () => {
    if (!map || !text.trim()) return;
    setPostBusy(true);
    const res = await api.post(`/api/map-selections/${map.id}/comments`, {
      comment: text.trim(),
    });
    setPostBusy(false);
    if (res.ok) {
      setText("");
      toast({ title: "评论已添加" });
      await fetchComments(map.id, true);
    } else {
      toast({ variant: "destructive", title: "评论失败", description: res.error.message });
    }
  };

  const remove = async (id: number) => {
    setDelBusy(id);
    const res = await api.delete(`/api/map-selections/comments/${id}`);
    setDelBusy(null);
    if (res.ok) {
      const next = comments.filter((c) => c.id !== id);
      setComments(next);
      if (map) onCommentsChangeRef.current?.(map.id, next);
      toast({ title: "评论已删除" });
    } else {
      toast({ variant: "destructive", title: "删除评论失败", description: res.error.message });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>选图评论</DialogTitle>
          <DialogDescription>{map ? `${map.title} - ${map.version}` : ""}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {loading ? (
            <p className="py-4 text-center text-xs text-(--pc-faint)">加载评论中…</p>
          ) : loadError && comments.length === 0 ? (
            <p className="py-4 text-center text-xs text-pc-primary">
              加载评论失败：{loadError}
              <button
                type="button"
                onClick={() => map && void fetchComments(map.id)}
                className="ml-2 font-bold underline underline-offset-2"
              >
                重试
              </button>
            </p>
          ) : comments.length === 0 ? (
            <p className="py-4 text-center text-xs text-(--pc-faint)">暂无评论。</p>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="rounded-xl border-2 border-(--pc-border) p-3">
                <div className="flex items-start gap-2.5">
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarImage src={c.avatarUrl || osuAvatarUrl(c.userId)} alt={c.username} />
                    <AvatarFallback>{c.username?.[0]?.toUpperCase() ?? "?"}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-(--pc-ink)">{c.username}</span>
                      <button
                        onClick={() => void remove(c.id)}
                        disabled={delBusy === c.id}
                        className="text-xs text-pc-primary hover:underline"
                      >
                        {delBusy === c.id ? "…" : "删除"}
                      </button>
                    </div>
                    <p className="mt-1 text-sm text-(--pc-slate)">{c.comment}</p>
                  </div>
                </div>
              </div>
            ))
          )}
          <Separator />
          <div className="grid gap-1.5">
            <Label>添加评论</Label>
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="写下评论…"
            />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">关闭</Button>
          </DialogClose>
          <Button variant="primary" onClick={add} disabled={postBusy || !text.trim()}>
            提交
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BatchApproveDialog({
  open,
  onOpenChange,
  maps,
  onConfirm,
  busy,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  maps: MapSelection[];
  onConfirm: () => void;
  busy: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>批量过审确认</DialogTitle>
          <DialogDescription>将下列 {maps.length} 张选图标记为已审核。</DialogDescription>
        </DialogHeader>
        <div className="max-h-72 overflow-y-auto rounded-xl border-2 border-(--pc-border)">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-(--pc-paper)">
              <tr className="border-b-2 border-(--pc-border)">
                <th className="px-3 py-2 font-bold text-(--pc-slate)">MOD</th>
                <th className="px-3 py-2 font-bold text-(--pc-slate)">歌曲</th>
                <th className="px-3 py-2 font-bold text-(--pc-slate)">难度</th>
                <th className="px-3 py-2 font-bold text-(--pc-slate)">提名者</th>
              </tr>
            </thead>
            <tbody>
              {maps.map((m) => (
                <tr key={m.id} className="border-b border-(--pc-border)/60">
                  <td className="px-3 py-2">
                    <span
                      className="rounded-lg px-2 py-0.5 text-xs font-bold"
                      style={modBadgeStyle(MOD_COLORS[modBase(m)])}
                    >
                      {`${modBase(m)}${m.modPosition ?? ""}`}
                    </span>
                    <ModChips map={m} className="ml-1" />
                  </td>
                  <td className="px-3 py-2 font-bold text-(--pc-ink)">{m.title}</td>
                  <td className="px-3 py-2 text-(--pc-slate)">{m.version}</td>
                  <td className="px-3 py-2 text-(--pc-faint)">
                    {m.selectedByUsername || m.selectedBy || "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            取消
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={busy}>
            {busy ? "处理中…" : `确认过审 ${maps.length} 张`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function AdjustStatsDialog({
  open,
  onOpenChange,
  map,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  map: MapSelection | null;
  onSaved: () => void;
}) {
  const { settings } = useApp();
  const seasonOptions = buildSeasonOptions(settings);
  const [busy, setBusy] = useState(false);
  const [season, setSeason] = useState("");
  const [category, setCategory] = useState("");
  const [comment, setComment] = useState("");
  const [mapType, setMapType] = useState<MapType>("normal");
  const getBeatmap = useCallback(
    () => (map ? { id: map.beatmapId, beatmapsetId: map.beatmapsetId } : null),
    [map],
  );
  const {
    stats: values,
    setStats: setFormStatField,
    baseStats: baseValues,
    calcBusy,
    modGroup: mods,
    setModGroup: setMods,
    modPosition,
    setModPosition,
    modRaw,
    setModRaw,
    init: initStats,
    calculateModStats,
    applyModGroup,
    applyModsRaw,
  } = useMapStatsForm(getBeatmap);

  useEffect(() => {
    if (!map) return;
    initStats(map);
    setSeason(map.season ?? "");
    setCategory(map.category ?? "");
    setMods(modBase(map));
    setModRaw(map.modRawJson ?? buildModRawJson(modBase(map)));
    setModPosition(map.modPosition != null ? String(map.modPosition) : "");
    setComment(map.comment ?? "");
    setMapType(map.isCustome ? "custom" : map.isOrigin ? "original" : "normal");
  }, [map, initStats, setMods, setModRaw, setModPosition]);

  const save = async () => {
    if (!map) return;
    const body: Record<string, unknown> = statFormValues(values, null);
    // 赛季/阶段/MOD/MOD 位仅当发生变化时才提交，避免覆盖自定义 MOD 配置
    if (season !== (map.season ?? "")) body.season = season || null;
    if (category !== (map.category ?? "")) body.category = category || null;
    body.modGroup = mods;
    body.modRawJson = modRaw;
    if (modPosition !== (map.modPosition != null ? String(map.modPosition) : "")) {
      body.modPosition = modPosition.trim() === "" ? null : Number(modPosition);
    }
    if (comment !== (map.comment ?? "")) body.comment = comment || null;
    const origType = map.isCustome ? "custom" : map.isOrigin ? "original" : "normal";
    if (mapType !== origType) {
      body.isCustome = mapType === "custom";
      body.isOrigin = mapType === "original";
    }
    setBusy(true);
    const res = await api.patch(`/api/map-selections/${map.id}`, body);
    setBusy(false);
    if (res.ok) {
      toast({ title: "参数已更新" });
      onOpenChange(false);
      onSaved();
    } else {
      toast({ variant: "destructive", title: "更新失败" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>调整参数</DialogTitle>
          <DialogDescription>{map ? `${map.title} - ${map.version}` : ""}</DialogDescription>
        </DialogHeader>
        {/* 赛季 / 阶段 / 类型 + MOD 与数值：与添加选图共用同一套字段 */}
        <MapFormFields
          seasonOptions={seasonOptions}
          season={season}
          onSeason={setSeason}
          category={category}
          onCategory={setCategory}
          mapType={mapType}
          onMapType={setMapType}
          modGroup={mods}
          onModGroup={applyModGroup}
          modPosition={modPosition}
          onModPosition={setModPosition}
          modRaw={modRaw}
          onModRaw={applyModsRaw}
          stats={values}
          baseStats={baseValues}
          onStatChange={(key, value) => setFormStatField((s) => ({ ...s, [key]: value }))}
        />
        <div className="grid gap-1.5">
          <Label>备注</Label>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="可选备注"
          />
        </div>
        <DialogFooter className="max-[767px]:grid-cols-3">
          <Button
            variant="outline"
            onClick={() => void calculateModStats()}
            disabled={calcBusy || !map}
            className="mr-auto max-[767px]:w-full"
          >
            {calcBusy ? "计算中…" : "重新计算"}
          </Button>
          <DialogClose asChild>
            <Button variant="outline">取消</Button>
          </DialogClose>
          <Button variant="primary" onClick={save} disabled={busy}>
            {busy ? "保存中…" : "保存"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
