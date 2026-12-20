import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useConfirm } from "@/hooks/use-confirm";
import { useApp } from "@/lib/app-context";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { EmptyHint } from "@/components/staff/EmptyHint";
import { api, qs, blob, downloadBlob } from "@/lib/api";
import { SectionTitle } from "@/components/paper/paper";
import { FilterSelect } from "@/components/ui/filter-select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SelectItem } from "@/components/ui/select";
import { seasonOptions as buildSeasonOptions, CATEGORY_OPTIONS } from "@/lib/types";
import type { MapSelection } from "@/lib/types";
import { MOD_COLORS, MOD_DISPLAY, modBadgeStyle, modBase } from "@/lib/mods";
import { groupMaps, modFilterOptions, starColor } from "@/lib/mappool";
import { cn, fmt } from "@/lib/utils";

export default function ReplayCollectionManagement() {
  const { user, settings } = useApp();
  const confirm = useConfirm();
  const seasonOptions = buildSeasonOptions(settings);
  const [season, setSeason] = useState("");
  const [category, setCategory] = useState("全部");
  const [modFilter, setModFilter] = useState("全部");
  const [maps, setMaps] = useState<MapSelection[]>([]);
  const [uploaded, setUploaded] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [uploadingIds, setUploadingIds] = useState<Set<number>>(new Set());
  const [deletingIds, setDeletingIds] = useState<Set<number>>(new Set());
  const [downloading, setDownloading] = useState(false);

  const poolReqRef = useRef(0);
  const uploadedReqRef = useRef(0);

  const curSeason = season || seasonOptions[seasonOptions.length - 1]?.value || "";

  // 默认直接选中最新赛季，不提供「最新赛季」占位选项
  useEffect(() => {
    if (season) return;
    const latest = seasonOptions[seasonOptions.length - 1]?.value;
    if (latest) setSeason(latest);
  }, [season, seasonOptions]);

  const loadPool = async () => {
    const id = ++poolReqRef.current;
    setLoading(true);
    setError(null);
    const res = await api.get<MapSelection[]>(
      "/api/map-selections" +
        qs({
          season: curSeason,
          category: category === "全部" ? undefined : category,
          padding: true,
        }),
    );
    if (id !== poolReqRef.current) return;
    setLoading(false);
    if (res.ok) setMaps(res.data);
    else setError(res.error.message);
  };

  const loadUploaded = async () => {
    const id = ++uploadedReqRef.current;
    const res = await api.get<Record<string, string[]>>(
      "/api/replays/uploaded" +
        qs({
          season: curSeason,
          category: category === "全部" ? "all" : category,
        }),
    );
    if (id !== uploadedReqRef.current) return;
    if (res.ok) setUploaded(res.data);
  };

  useEffect(() => {
    void loadPool();
    void loadUploaded();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [season, category]);

  const filtered = useMemo(
    () => maps.filter((m) => modFilter === "全部" || modBase(m) === modFilter),
    [maps, modFilter],
  );

  const groups = useMemo(() => groupMaps(filtered), [filtered]);

  // 回放页的 MOD 文案风格：Hidden (3)
  const modOptions = useMemo(() => modFilterOptions(maps, "display"), [maps]);
  // 切换赛季/阶段后，若原来的 MOD 已不存在，自动回到「全部」，不要留下无效筛选
  useEffect(() => {
    if (modFilter !== "全部" && !modOptions.some((o) => o.key === modFilter)) {
      setModFilter("全部");
    }
  }, [modFilter, modOptions]);

  const replayKey = (m: MapSelection) => {
    const s = m.season || curSeason;
    const c = m.category || (category === "全部" ? "qualification" : category);
    return `${s}/${c}/${m.beatmapId}`;
  };

  const buildFilename = (m: MapSelection) => {
    if (!user) return "";
    const s = m.season || curSeason;
    const c = m.category || (category === "全部" ? "qualification" : category);
    const safeUsername = (user.username || "unknown").replace(/[^a-zA-Z0-9_-]/g, "_");
    return `${s}/${c}/${m.modGroup ?? "NM"}${m.modPosition ?? ""}_${m.beatmapId}_${user.osuId}_${safeUsername}.osr`;
  };

  const uploadFor = (m: MapSelection, file: File) => {
    if (!user) {
      toast({ variant: "destructive", title: "请先登录" });
      return;
    }
    if (!file.name.toLowerCase().endsWith(".osr")) {
      toast({ variant: "destructive", title: "请上传 .osr 回放文件" });
      return;
    }
    if (uploadingIds.has(m.id) || deletingIds.has(m.id)) return;
    setUploadingIds((prev) => new Set(prev).add(m.id));
    void (async () => {
      try {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("filename", buildFilename(m));
        fd.append("userId", user.osuId);
        const res = await api.post<{ url: string }>("/api/replays", fd, { json: false });
        if (res.ok) {
          toast({ title: "上传成功" });
          setUploaded((prev) => {
            const key = replayKey(m);
            const list = prev[key] ?? [];
            return {
              ...prev,
              [key]: list.includes(user.username) ? list : [...list, user.username],
            };
          });
        } else {
          toast({ variant: "destructive", title: "上传失败", description: res.error.message });
        }
      } finally {
        setUploadingIds((prev) => {
          const next = new Set(prev);
          next.delete(m.id);
          return next;
        });
      }
    })();
  };

  const pickFile = (m: MapSelection) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".osr";
    input.onchange = (e) => {
      const target = e.target as HTMLInputElement;
      if (target.files?.[0]) uploadFor(m, target.files[0]);
    };
    input.click();
  };

  const deleteOwn = async (m: MapSelection) => {
    if (!user) return;
    if (uploadingIds.has(m.id) || deletingIds.has(m.id)) return;
    setDeletingIds((prev) => new Set(prev).add(m.id));
    try {
      const res = await api.delete("/api/replays", {
        filename: buildFilename(m),
        userId: user.osuId,
      });
      if (res.ok) {
        toast({ title: "已删除" });
        setUploaded((prev) => {
          const key = replayKey(m);
          return {
            ...prev,
            [key]: (prev[key] ?? []).filter((u) => u !== user.username),
          };
        });
      } else {
        toast({ variant: "destructive", title: "删除失败", description: res.error.message });
      }
    } finally {
      setDeletingIds((prev) => {
        const next = new Set(prev);
        next.delete(m.id);
        return next;
      });
    }
  };

  const requestDeleteOwn = async (m: MapSelection) => {
    const label = [m.artist, m.title].filter(Boolean).join(" - ") || m.version || "这张图";
    const ok = await confirm({
      title: "删除已上传回放",
      description: `确定删除你在「${label}」上传的回放吗？此操作不可撤销。`,
      confirmText: "确认删除",
    });
    if (ok) await deleteOwn(m);
  };

  const downloadAll = async () => {
    setDownloading(true);
    try {
      const b = await blob(
        "/api/replays/archive" +
          qs({
            season: curSeason,
            category: category === "全部" ? "all" : category,
          }),
      );
      downloadBlob(b, `replays-${curSeason}-${category}.zip`);
      toast({ title: "已开始下载" });
    } catch {
      toast({ variant: "destructive", title: "下载失败" });
    }
    setDownloading(false);
  };

  return (
    <div>
      <SectionTitle>已上传回放</SectionTitle>

      {/* Filters + actions */}
      <div className="paper-toolbar flex flex-wrap items-center gap-3 p-3">
        <FilterSelect
          label="赛季"
          value={season}
          onValueChange={setSeason}
          placeholder="最新"
          className="w-36"
        >
          {seasonOptions.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </FilterSelect>
        <FilterSelect label="阶段" value={category} onValueChange={setCategory} className="w-32">
          <SelectItem value="全部">All</SelectItem>
          {CATEGORY_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </FilterSelect>
        <FilterSelect label="MOD" value={modFilter} onValueChange={setModFilter} className="w-32">
          {modOptions.map((o) => (
            <SelectItem key={o.key} value={o.key}>
              {o.label}
            </SelectItem>
          ))}
        </FilterSelect>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="teal" onClick={downloadAll} disabled={downloading}>
            {downloading ? "下载中…" : "下载全部回放"}
          </Button>
        </div>
      </div>

      <p className="mt-3 text-xs text-(--pc-faint)">共 {maps.length} 张测图中选图</p>

      {loading ? (
        <LoadingBlock label="加载图池…" />
      ) : error ? (
        <ErrorBlock message={error} onRetry={() => void loadPool()} />
      ) : filtered.length === 0 ? (
        <EmptyHint>当前条件下没有测图中的选图。</EmptyHint>
      ) : (
        <div className="mt-4 flex flex-col gap-8">
          {groups.map((g) => (
            <section key={g.mod}>
              <div className="mb-3 flex items-center gap-3">
                <span
                  className="rounded-xl px-3 py-1 text-sm font-bold shadow-[3px_3px_0px_rgba(0,0,0,0.1)]"
                  style={modBadgeStyle(MOD_COLORS[g.mod])}
                >
                  {MOD_DISPLAY[g.mod] ?? g.mod}
                </span>
                <span className="text-xs text-(--pc-slate)">{g.items.length} 张图</span>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {g.items.map((m) => {
                  const usernames = uploaded[replayKey(m)] ?? [];
                  const uploadedByMe = usernames.includes(user?.username ?? "");
                  const isUploading = uploadingIds.has(m.id);
                  const isDeleting = deletingIds.has(m.id);
                  return (
                    <Card
                      key={m.id}
                      className={cn("overflow-hidden p-0", usernames.length > 0 && "border-l-8")}
                      style={
                        usernames.length > 0 ? { borderLeftColor: "var(--pc-teal)" } : undefined
                      }
                    >
                      <div className="relative h-24 w-full overflow-hidden bg-gradient-to-br from-pc-teal/40 to-pc-blue/40">
                        {m.coverUrl && (
                          <img src={m.coverUrl} alt="" className="h-full w-full object-cover" />
                        )}
                        <span
                          className="absolute left-2 top-2 rounded-lg px-2 py-0.5 text-xs font-bold"
                          style={modBadgeStyle(MOD_COLORS[modBase(m)])}
                        >
                          {m.modGroup ?? "NM"}
                          {m.modPosition ?? ""}
                        </span>
                      </div>
                      <div className="p-4">
                        <p className="line-clamp-2 font-bold text-(--pc-ink)">
                          {[m.artist, m.title].filter(Boolean).join(" - ") || "未知曲目"}
                        </p>
                        <p className="text-xs text-(--pc-faint)">
                          [{m.version}] by {m.creator ?? "-"}
                        </p>
                        <p
                          className="mt-1 text-xs font-bold"
                          style={{ color: starColor(m.starRating) }}
                        >
                          ★ {fmt(m.starRating)}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5">
                          {usernames.length === 0 ? (
                            <span className="text-xs text-(--pc-faint)">还没人上传</span>
                          ) : (
                            usernames.map((u) => (
                              <Badge key={u} variant={u === user?.username ? "teal" : "outline"}>
                                {u}
                              </Badge>
                            ))
                          )}
                        </div>

                        <div className="mt-3 flex gap-2">
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={isUploading || isDeleting}
                            onClick={() => pickFile(m)}
                          >
                            {isUploading ? "上传中…" : "上传回放"}
                          </Button>
                          {uploadedByMe && (
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={isUploading || isDeleting}
                              onClick={() => void requestDeleteOwn(m)}
                            >
                              {isDeleting ? "删除中…" : "删除"}
                            </Button>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
