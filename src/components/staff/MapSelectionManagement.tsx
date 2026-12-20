import { startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  BarChart3,
  CheckSquare,
  LayoutGrid,
  LayoutList,
  Map as MapIcon,
  Plus,
  Search,
  SkipForward,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useApp } from "@/lib/app-context";
import { useAsync } from "@/hooks/useFetch";
import { useStoredState } from "@/hooks/useStoredState";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { api, qs, type ApiResult } from "@/lib/api";
import { safeLocalStorage } from "@/lib/storage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog";
import { ConfirmDeleteDialog } from "@/components/ui/ConfirmDeleteDialog";
import { useCrudDelete } from "@/hooks/useCrudDelete";
import { useAutoReplayPreview } from "@/components/mappool/useAutoReplayPreview";

import { cn, fmt } from "@/lib/utils";
import { groupMaps, modFilterOptions as buildModFilterOptions } from "@/lib/mappool";
import {
  CATEGORY_OPTIONS,
  CATEGORY_LABEL,
  STAGE_TO_CATEGORY,
  seasonLabel,
  seasonOptions as buildSeasonOptions,
} from "@/lib/types";
import { InlineAlert } from "@/components/paper/paper";
import type {
  MapSelection,
  BeatmapInfo,
  MapComment,
  StaffStats,
  SeasonMappoolStat,
} from "@/lib/types";

import { HoverCard, HoverCardTrigger, HoverCardContent } from "@/components/ui/hover-card";
import { modBase } from "@/lib/mods";
import { StageStatCard } from "./mappool/stats";
import { CommentDialog, BatchApproveDialog, AdjustStatsDialog } from "./mappool/dialogs";
import { MapMetaFields, MapModStatsFields } from "./mappool/MapFormFields";
import { useMapStatsForm } from "./mappool/useMapStatsForm";
import { statFormValues } from "./mappool/helpers";
import { MapCardView, MapTableView, type MapViewActions } from "./mappool/views";
import { EmptyHint } from "@/components/staff/EmptyHint";

/** 列表视图排序用的 MOD 顺序（未列出的 mod 排在最后） */
const MOD_LIST_ORDER: readonly string[] = ["NM", "HD", "HR", "DT", "LZ", "TB"];

type MappoolStatAverageKey = Exclude<keyof SeasonMappoolStat, "category" | "label">;
type MappoolStatWeightKey = "count" | "testingCount" | "pendingCount";

/** 统计接口按赛季拆行；赛季筛选为“全部”时按阶段合并，平均值按对应数量加权。 */
function mergeSeasonMappoolStats(rows: SeasonMappoolStat[]): SeasonMappoolStat[] {
  const byCategory = new Map<string, SeasonMappoolStat[]>();
  for (const row of rows) {
    const group = byCategory.get(row.category);
    if (group) group.push(row);
    else byCategory.set(row.category, [row]);
  }

  const total = (group: SeasonMappoolStat[], key: MappoolStatWeightKey) =>
    group.reduce((sum, row) => sum + row[key], 0);
  const average = (
    group: SeasonMappoolStat[],
    key: MappoolStatAverageKey,
    weightKey: MappoolStatWeightKey,
  ) => {
    const weight = total(group, weightKey);
    if (weight === 0) return 0;
    return group.reduce((sum, row) => sum + Number(row[key]) * row[weightKey], 0) / weight;
  };

  return Array.from(byCategory, ([category, group]) => {
    const base = group[0];
    return {
      category,
      label: base ? base.label : category,
      count: total(group, "count"),
      testingCount: total(group, "testingCount"),
      pendingCount: total(group, "pendingCount"),
      avgStarRating: average(group, "avgStarRating", "count"),
      avgStarRatingTesting: average(group, "avgStarRatingTesting", "testingCount"),
      avgStarRatingPending: average(group, "avgStarRatingPending", "pendingCount"),
      avgLength: Math.round(average(group, "avgLength", "count")),
      avgLengthTesting: Math.round(average(group, "avgLengthTesting", "testingCount")),
      avgLengthPending: Math.round(average(group, "avgLengthPending", "pendingCount")),
      avgAr: average(group, "avgAr", "count"),
      avgArTesting: average(group, "avgArTesting", "testingCount"),
      avgArPending: average(group, "avgArPending", "pendingCount"),
      avgCs: average(group, "avgCs", "count"),
      avgCsTesting: average(group, "avgCsTesting", "testingCount"),
      avgCsPending: average(group, "avgCsPending", "pendingCount"),
      avgOd: average(group, "avgOd", "count"),
      avgOdTesting: average(group, "avgOdTesting", "testingCount"),
      avgOdPending: average(group, "avgOdPending", "pendingCount"),
      avgHp: average(group, "avgHp", "count"),
      avgHpTesting: average(group, "avgHpTesting", "testingCount"),
      avgHpPending: average(group, "avgHpPending", "pendingCount"),
      avgBpm: average(group, "avgBpm", "count"),
      avgBpmTesting: average(group, "avgBpmTesting", "testingCount"),
      avgBpmPending: average(group, "avgBpmPending", "pendingCount"),
      avgMaxCombo: Math.round(average(group, "avgMaxCombo", "count")),
      avgMaxComboTesting: Math.round(average(group, "avgMaxComboTesting", "testingCount")),
      avgMaxComboPending: Math.round(average(group, "avgMaxComboPending", "pendingCount")),
    };
  });
}

/** 阶段统计列表：悬浮卡与统计弹窗共用（只差容器/空态间距） */
function StageStatsList({
  rows,
  listClassName,
  emptyClassName,
}: {
  rows: SeasonMappoolStat[];
  listClassName: string;
  emptyClassName: string;
}) {
  return rows.length > 0 ? (
    <div className={listClassName}>
      {rows.map((r) => (
        <StageStatCard key={r.category} row={r} />
      ))}
    </div>
  ) : (
    <p className={emptyClassName}>暂无该阶段的统计数据</p>
  );
}

export default function MapSelectionManagement() {
  const { user, settings, settingsLoaded } = useApp();
  // 管理后台自己的一套筛选偏好；不与公开图池共享，避免「全部赛季/全部阶段」污染前台。
  const [init, setInit] = useStoredState<boolean>("staff_mappool_init", false, {
    storage: safeLocalStorage,
  });
  const [season, setSeason] = useStoredState<string>("staff_mappool_season", "", {
    storage: safeLocalStorage,
  });
  const [category, setCategory] = useStoredState<string>(
    "staff_mappool_category",
    "qualification",
    { storage: safeLocalStorage },
  );
  const [modFilter, setModFilter] = useState("全部");
  const [paddingFilter, setPaddingFilter] = useState("全部");
  const [search, setSearch] = useState("");
  // 输入框保持即时响应，筛选延后 120ms，避免每敲一个字符就重排整张列表
  const [deferredSearch, setDeferredSearch] = useState(search);
  useEffect(() => {
    const timer = window.setTimeout(() => setDeferredSearch(search), 120);
    return () => window.clearTimeout(timer);
  }, [search]);
  const [view, setView] = useState<"card" | "table">("card");
  // 表格每行 ~13 列，比卡片重，默认少显示一页
  const pageSize = view === "table" ? 30 : 60;
  const [visible, setVisible] = useState(() => (view === "table" ? 30 : 60));
  // 只有筛选条件变化才折叠列表；数据刷新（审核/测图/删除）不应把「加载更多」重置。
  useEffect(() => {
    setVisible(view === "table" ? 30 : 60);
  }, [season, category, modFilter, paddingFilter, deferredSearch, view]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState("");
  const [batchOpen, setBatchOpen] = useState(false);
  const [commentsByMap, setCommentsByMap] = useState<Record<string, MapComment[]>>({});
  const commentsFetchedRef = useRef<Set<number>>(new Set());
  const [statsOpen, setStatsOpen] = useState(false);
  /** 添加成功后需要定位到的新图 id */
  const focusMapIdRef = useRef<number | null>(null);
  /** 打开「添加选图」的按钮：关闭时把焦点还回去，但不要触发页面滚动 */
  const addOpenerRef = useRef<HTMLButtonElement | null>(null);

  const seasonOptions = useMemo(() => buildSeasonOptions(settings), [settings]);

  // 拉取后台统计（用于阶段统计卡片 / HoverCard）
  const {
    data: staffStats,
    loading: statsLoading,
    error: statsError,
    run: loadStats,
  } = useAsync<StaffStats>();
  const reloadStats = useCallback(
    () => loadStats(() => api.get<StaffStats>("/api/staff/stats")),
    [loadStats],
  );
  useEffect(() => {
    void reloadStats();
  }, [reloadStats]);

  // 当前选中赛季 + 阶段对应的统计数据（类别为“全部”时展示该赛季全部阶段）
  const seasonStatRows = useMemo(() => {
    if (!staffStats) return [];
    if (season) return staffStats.seasonMappoolStats?.[season] ?? [];
    return mergeSeasonMappoolStats(Object.values(staffStats.seasonMappoolStats ?? {}).flat());
  }, [staffStats, season]);
  const statRows = useMemo(() => {
    if (seasonStatRows.length === 0) return [];
    if (category === "全部") return seasonStatRows;
    return seasonStatRows.filter((r) => r.category === category);
  }, [seasonStatRows, category]);

  // 首次载入：等 settings 返回后同步当前赛季与当前阶段，之后保持管理员的本地选择。
  useEffect(() => {
    if (init || !settingsLoaded) return;
    const cur = (settings?.current_season ?? "").trim().toLowerCase();
    if (cur && seasonOptions.some((o) => o.value.toLowerCase() === cur)) {
      setSeason(seasonOptions.find((o) => o.value.toLowerCase() === cur)!.value);
    } else if (seasonOptions.length > 0) {
      setSeason(seasonOptions[seasonOptions.length - 1].value);
    }
    const stage = (settings?.current_season_stage ?? "").trim().toLowerCase();
    const mapped = stage ? STAGE_TO_CATEGORY[stage] : undefined;
    if (mapped) setCategory(mapped);
    setInit(true);
  }, [init, settingsLoaded, settings, seasonOptions, setSeason, setCategory, setInit]);

  const seasonReady = init;

  const { data, loading, error, run } = useAsync<MapSelection[]>();
  /** 只允许最后一次列表请求写 dataKey，避免过期请求让当前筛选被误判为“没有新数据” */
  const loadSeqRef = useRef(0);
  const dataKeyRef = useRef<string | null>(null);
  const queryKey = `${season}\u0000${category}\u0000${
    season ? "" : seasonOptions.map((o) => o.value).join(",")
  }`;
  const load = useCallback(
    () =>
      run(async (): Promise<ApiResult<MapSelection[]>> => {
        const seq = ++loadSeqRef.current;
        const key = queryKey;
        const categoryQuery = category === "全部" ? undefined : category;
        const targets = season ? [season] : seasonOptions.map((o) => o.value);
        const seasonTargets = targets.length > 0 ? targets : [""];
        // 选“全部赛季”时接口不带 season 会默认回旧赛季，这里按赛季并发拉取后再合并。
        const results = await Promise.all(
          seasonTargets.map((s) =>
            api.get<MapSelection[]>(
              "/api/map-selections" +
                qs({
                  season: s || undefined,
                  category: categoryQuery,
                }),
            ),
          ),
        );
        for (const result of results) {
          if (!result.ok) return result;
        }
        const merged = results.flatMap((result) => (result.ok ? result.data : []));
        if (seq === loadSeqRef.current) dataKeyRef.current = key;
        return { ok: true, data: merged };
      }),
    [run, season, category, seasonOptions, queryKey],
  );

  const refreshAll = useCallback(() => {
    void load();
    void reloadStats();
  }, [load, reloadStats]);

  useEffect(() => {
    if (!seasonReady) return;
    // 返回用户若停在「全部赛季」，等 settings 返回后再并发拉取，避免先闪一次 S1；
    // settings 请求失败时 settingsLoaded 也会置 true，仍可回退到无赛季参数请求。
    if (!season && !settingsLoaded) return;
    void load();
  }, [seasonReady, season, settingsLoaded, load]);

  // 数据刷新后清理已不存在/已过审的选择，避免批量操作带上过期 id
  useEffect(() => {
    if (!data) return;
    setSelectedIds((prev) => {
      const valid = new Set(data.filter((m) => !m.approved).map((m) => m.id));
      let needsPrune = false;
      for (const id of prev) {
        if (!valid.has(id)) {
          needsPrune = true;
          break;
        }
      }
      if (!needsPrune) return prev;
      return new Set([...prev].filter((id) => valid.has(id)));
    });
  }, [data]);

  // 搜索支持：普通文字 / BID / SID，以及参数过滤（cs/ar/od/hp/bpm/时长/maxcombo/star，运算符 > < = >= <=）与 bid:/sid: 前缀；用空格或分号分隔多个条件，如 ar>6;cs=5;bid:114514
  const filtered = useMemo(() => {
    const maps = data ?? [];
    const q = deferredSearch.trim().toLowerCase();
    if (!q) {
      return maps.filter((m) => {
        if (modFilter !== "全部" && modBase(m) !== modFilter) return false;
        if (paddingFilter === "测图中" && !m.padding) return false;
        if (paddingFilter === "非测图" && m.padding) return false;
        return true;
      });
    }

    const paramRe = /^(cs|ar|od|hp|bpm|length|时长|maxcombo|star)\s*([><=]+)\s*([\d.]+)$/;
    const keyRe = /^(bid|sid)\s*[:：]\s*([\d]+)$/;
    const seasonRe = /^season\s*[:：]\s*([\w]+)$/;
    const paramTokens: { key: string; op: string; val: number }[] = [];
    const keyTokens: { key: "bid" | "sid"; val: string }[] = [];
    const seasonTokens: string[] = [];
    const textTokens: string[] = [];
    for (const tok of q.split(/[\s;]+/)) {
      if (!tok) continue;
      const pm = tok.match(paramRe);
      if (pm) {
        paramTokens.push({ key: pm[1], op: pm[2], val: Number(pm[3]) });
        continue;
      }
      const km = tok.match(keyRe);
      if (km) {
        keyTokens.push({ key: km[1] as "bid" | "sid", val: km[2] });
        continue;
      }
      const sm = tok.match(seasonRe);
      if (sm) {
        seasonTokens.push(sm[1].toLowerCase());
        continue;
      }
      textTokens.push(tok);
    }

    const fieldOf = (key: string, m: MapSelection): number | null | undefined => {
      switch (key) {
        case "cs":
          return m.cs;
        case "ar":
          return m.ar;
        case "od":
          return m.od;
        case "hp":
          return m.hp;
        case "bpm":
          return m.bpm;
        case "length":
        case "时长":
          return m.totalLength;
        case "maxcombo":
          return m.maxCombo;
        case "star":
          return m.starRating;
        default:
          return null;
      }
    };
    const cmp = (v: number, op: string, target: number): boolean => {
      switch (op) {
        case ">":
          return v > target;
        case "<":
          return v < target;
        case ">=":
          return v >= target;
        case "<=":
          return v <= target;
        case "=":
        case "==":
          return v === target;
        default:
          return false;
      }
    };

    return maps.filter((m) => {
      if (modFilter !== "全部" && modBase(m) !== modFilter) return false;
      if (paddingFilter === "测图中" && !m.padding) return false;
      if (paddingFilter === "非测图" && m.padding) return false;
      // 参数过滤：任一不满足即排除
      for (const p of paramTokens) {
        const v = fieldOf(p.key, m);
        if (v == null || !cmp(v, p.op, p.val)) return false;
      }
      // bid:/sid: 过滤：任一不匹配即排除
      for (const k of keyTokens) {
        const sv = k.key === "bid" ? String(m.beatmapId) : String(m.beatmapsetId ?? "");
        if (sv !== k.val) return false;
      }
      // season: 过滤：任一不匹配即排除
      for (const s of seasonTokens) {
        if ((m.season ?? "").toLowerCase() !== s) return false;
      }
      if (textTokens.length === 0) return true;
      const hay = [
        m.title,
        m.artist,
        m.version,
        m.creator,
        m.modGroup,
        m.modPosition,
        `${modBase(m)}${m.modPosition ?? ""}`,
        m.comment,
        String(m.beatmapId),
        String(m.beatmapsetId ?? ""),
        m.selectedByUsername,
        m.selectedBy,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return textTokens.every((t) => hay.includes(t));
    });
  }, [data, modFilter, paddingFilter, deferredSearch]);

  // 排序：先按 MOD 顺序（NM/HD/HR/DT/LZ/TB），再按 MOD 位，最后按添加时间
  const sorted = useMemo(() => {
    const maps = filtered.slice();
    const order = MOD_LIST_ORDER;
    return maps.sort((a, b) => {
      const ia = order.indexOf(modBase(a));
      const ib = order.indexOf(modBase(b));
      if (ia !== ib) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      const pa = Number(a.modPosition ?? 0);
      const pb = Number(b.modPosition ?? 0);
      if (pa !== pb) return pa - pb;
      return (a.selectedAt ?? a.createdAt ?? "").localeCompare(b.selectedAt ?? b.createdAt ?? "");
    });
  }, [filtered]);

  const lazyList = useMemo(() => sorted.slice(0, visible), [sorted, visible]);
  const groups = useMemo(() => groupMaps(lazyList), [lazyList]);

  // 新图不在已渲染的前 N 条里时，先把它纳入渲染范围
  useEffect(() => {
    const id = focusMapIdRef.current;
    if (id == null) return;
    const idx = sorted.findIndex((m) => m.id === id);
    if (idx >= 0) setVisible((v) => Math.max(v, idx + 1));
  }, [sorted]);

  // 渲染后滚动到新图并短暂高亮（仅卡片视图）
  useEffect(() => {
    const id = focusMapIdRef.current;
    if (id == null) return;
    if (view === "table") {
      focusMapIdRef.current = null;
      return;
    }
    if (!lazyList.some((m) => m.id === id)) return;
    // 等两帧：让 content-visibility:auto 的卡片完成真实布局后再取位置
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        const el = document.querySelector<HTMLElement>(`[data-map-id="${id}"]`);
        if (!el) return;
        focusMapIdRef.current = null;
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        el.style.outline = "3px solid var(--pc-primary)";
        el.style.outlineOffset = "2px";
        window.setTimeout(() => {
          el.style.outline = "";
          el.style.outlineOffset = "";
        }, 2400);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [lazyList, view]);

  // 只取当前已加载图的评论并缓存 id：首屏不再一次性拉全赛季几百条，加载更多时增量补齐
  useEffect(() => {
    const missing = lazyList.map((m) => m.id).filter((id) => !commentsFetchedRef.current.has(id));
    if (missing.length === 0) return;
    void api
      .get<Record<string, MapComment[]>>(
        "/api/map-selections/comments" + qs({ mapSelectionIds: missing.join(",") }),
      )
      .then((res) => {
        if (!res.ok) return;
        missing.forEach((id) => commentsFetchedRef.current.add(id));
        setCommentsByMap((prev) => ({ ...prev, ...res.data }));
      });
  }, [lazyList]);

  const handleCommentsChange = useCallback((mapId: number, list: MapComment[]) => {
    commentsFetchedRef.current.add(mapId);
    setCommentsByMap((prev) => ({ ...prev, [String(mapId)]: list }));
  }, []);

  // MOD 筛选：后台文案风格「HD 3 张」
  const modOptions = useMemo(() => buildModFilterOptions(data ?? [], "count"), [data]);

  // 快速跳转：在当前已显示的 MOD 分组之间循环滚动定位（不改筛选）
  const modSections = useMemo(() => groups.map((g) => g.mod), [groups]);
  const jumpModRef = useRef(-1);
  const cycleMod = () => {
    if (modSections.length === 0) return;
    const next = (jumpModRef.current + 1) % modSections.length;
    jumpModRef.current = next;
    document
      .getElementById(`mod-section-${modSections[next]}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const paddingCount = data?.filter((m) => m.padding).length ?? 0;
  const approvedCount = data?.filter((m) => m.approved).length ?? 0;

  const unapprovedFiltered = filtered.filter((m) => !m.approved);
  const allSelected =
    unapprovedFiltered.length > 0 && unapprovedFiltered.every((m) => selectedIds.has(m.id));

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const m of unapprovedFiltered) next.delete(m.id);
      } else {
        for (const m of unapprovedFiltered) next.add(m.id);
      }
      return next;
    });
  };

  // 与全局「返回顶部」同步：它出现时右下添加按钮左移让位
  const [backToTopVisible, setBackToTopVisible] = useState(false);
  useEffect(() => {
    const onScroll = () => setBackToTopVisible(window.scrollY > 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Add selection dialog state
  const [addOpen, setAddOpen] = useState(false);
  // 弹窗关闭后把焦点还给打开它的按钮；preventScroll 避免页面被拉回顶部。
  useEffect(() => {
    if (addOpen) return;
    const opener = addOpenerRef.current;
    if (!opener || !opener.isConnected) return;
    const frame = window.requestAnimationFrame(() => {
      if (opener.isConnected) opener.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [addOpen]);
  const [bmUrl, setBmUrl] = useState("");
  const [parseResult, setParseResult] = useState<BeatmapInfo[]>([]);
  const [parseBusy, setParseBusy] = useState(false);
  const parseSeqRef = useRef(0);
  const [picked, setPicked] = useState("");
  const [comment, setComment] = useState("");
  const [addSeason, setAddSeason] = useState("");
  const [addCategory, setAddCategory] = useState("");
  const [mapType, setMapType] = useState<"normal" | "original" | "custom">("normal");

  const parseUrl = async () => {
    const url = bmUrl.trim();
    if (!url || parseBusy) return;
    const seq = ++parseSeqRef.current;
    setParseBusy(true);
    setParseResult([]);
    setPicked("");
    const res = await api.post<BeatmapInfo[]>("/api/beatmaps/parse-url", {
      url,
      osu_id: user?.osuId ?? "",
    });
    if (seq !== parseSeqRef.current) return;
    setParseBusy(false);
    if (res.ok) {
      setParseResult(res.data);
      setPicked(res.data[0] ? String(res.data[0].id) : "");
    } else {
      setParseResult([]);
      toast({ variant: "destructive", title: "解析失败", description: res.error.message });
    }
  };

  /** 链接改变后旧解析结果立即作废，避免把上一张图当成当前链接提交 */
  const handleBmUrlChange = (value: string) => {
    setBmUrl(value);
    parseSeqRef.current += 1;
    setParseBusy(false);
    setParseResult([]);
    setPicked("");
  };

  const pickedInfo = parseResult.find((p) => String(p.id) === picked);
  const getAddBeatmap = useCallback(() => pickedInfo ?? null, [pickedInfo]);
  const {
    stats: formStats,
    setStats: setFormStats,
    baseStats,
    calcBusy,
    modGroup: mods,
    modPosition,
    setModPosition,
    modRaw,
    init: initStats,
    reset: resetStats,
    calculateModStats,
    applyModGroup,
    applyModsRaw,
  } = useMapStatsForm(getAddBeatmap);

  const resetAddDialog = () => {
    parseSeqRef.current += 1;
    setParseBusy(false);
    resetStats();
    setBmUrl("");
    setParseResult([]);
    setPicked("");
    setComment("");
    setAddSeason("");
    setAddCategory("");
    setMapType("normal");
  };

  const openAddDialog = (opener: HTMLButtonElement | null) => {
    resetAddDialog();
    const currentSetting = (settings?.current_season ?? "").trim().toLowerCase();
    const preferredSeason =
      season ||
      seasonOptions.find((o) => o.value.toLowerCase() === currentSetting)?.value ||
      seasonOptions[seasonOptions.length - 1]?.value ||
      "";
    setAddSeason(preferredSeason);
    if (category !== "全部") setAddCategory(category);
    addOpenerRef.current = opener;
    setAddOpen(true);
  };

  const closeAddDialog = () => {
    setAddOpen(false);
    resetAddDialog();
  };

  /** 谱面信息必须有效（有 id / 标题 / 版本），且属性不能全空 */
  const beatmapReady =
    !!pickedInfo &&
    !!pickedInfo.id &&
    !!pickedInfo.title?.trim() &&
    !!pickedInfo.version?.trim() &&
    Object.values(formStats).some((v) => v.trim() !== "");

  // 选中难度时用解析结果初始化表单参数（同时作为对比基线）
  useEffect(() => {
    if (!pickedInfo) return;
    initStats(pickedInfo);
  }, [pickedInfo, initStats]);

  // 解析后即时重复检测：相同 BID / SID / 歌曲名，并标出重复项已存在的位置（赛季 + 阶段）
  const duplicateInfo = useMemo(() => {
    if (!pickedInfo) return null;
    const maps = data ?? [];
    const sameBid = maps.filter((m) => m.beatmapId === pickedInfo.id);
    const sameSid = maps.filter(
      (m) => pickedInfo.beatmapsetId != null && m.beatmapsetId === pickedInfo.beatmapsetId,
    );
    const sameTitle = maps.filter((m) => pickedInfo.title && m.title === pickedInfo.title);
    const parts: string[] = [];
    if (sameBid.length > 0) parts.push(`BID 重复 ${sameBid.length} 张`);
    if (sameSid.length > 0) parts.push(`SID 重复 ${sameSid.length} 张`);
    if (sameTitle.length > 0) parts.push(`歌曲重复 ${sameTitle.length} 张`);
    if (parts.length === 0) return null;
    // 重复来源：如「S2 QUA」
    const sourceOf = (m: MapSelection) =>
      [
        m.season ? seasonLabel(settings, m.season) : "",
        m.category ? (CATEGORY_LABEL[m.category] ?? m.category) : "",
      ]
        .filter(Boolean)
        .join(" ");
    const sources = Array.from(
      new Set([...sameBid, ...sameSid, ...sameTitle].map(sourceOf).filter(Boolean)),
    );
    if (sources.length > 0) parts.push(`来源 ${sources.join("、")}`);
    return parts.join("，");
  }, [pickedInfo, data, settings]);

  // 自动重算与 MOD 组切换逻辑见 useMapStatsForm（添加 / 调整两个弹窗共用）

  const addSelection = async () => {
    if (!addSeason || !addCategory) {
      toast({ title: "请先选择赛季和阶段", variant: "destructive" });
      return;
    }
    if (!pickedInfo) {
      toast({ title: "请先解析并选择难度" });
      return;
    }
    if (!beatmapReady) {
      toast({ title: "谱面信息为空或不完整", variant: "destructive" });
      return;
    }
    setBusy("add");
    const res = await api.post<{ id?: number }>("/api/map-selections", {
      selectedBy: user?.osuId ?? "",
      url: pickedInfo.url ?? bmUrl,
      modGroup: mods,
      modRawJson: modRaw,
      modPosition: modPosition ? Number(modPosition) : null,
      comment: comment || null,
      moddedStats: statFormValues(formStats, undefined),
      beatmapId: pickedInfo.id,
      beatmapsetId: pickedInfo.beatmapsetId,
      season: addSeason || null,
      category: addCategory || null,
      isOrigin: mapType === "original",
      isCustome: mapType === "custom",
    });
    setBusy("");
    if (res.ok) {
      toast({ title: "选图已添加" });
      if (res.data?.id != null) focusMapIdRef.current = Number(res.data.id);
      // 切到刚添加的赛季/阶段，并清掉可能把新图筛掉的 mod / 审图状态 / 搜索条件
      setSeason(addSeason);
      setCategory(addCategory);
      setModFilter("全部");
      setPaddingFilter("全部");
      setSearch("");
      setDeferredSearch("");
      closeAddDialog();
      refreshAll();
    } else {
      toast({ variant: "destructive", title: "添加失败", description: res.error.message });
    }
  };

  const togglePadding = useCallback(
    async (m: MapSelection) => {
      setBusy(`padding-${m.id}`);
      const res = await api.patch(`/api/map-selections/${m.id}`, { padding: !m.padding });
      setBusy("");
      if (res.ok) refreshAll();
      else
        toast({
          variant: "destructive",
          title: "更新审图状态失败",
          description: res.error.message,
        });
    },
    [refreshAll],
  );

  const { busy: deleteBusy, remove: removeMap } = useCrudDelete({
    endpoint: (id) => `/api/map-selections/${id}`,
    okTitle: "选图已删除",
    failTitle: "删除失败",
    onDeleted: () => {
      refreshAll();
    },
  });

  const confirmBulkApprove = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBusy("bulk");
    let total = 0;
    let success = 0;
    let failed = 0;
    let requestFailed = false;
    // 后端单次最多 100 张；超限时分批提交，失败的条目留在已选集合里供重试。
    for (let index = 0; index < ids.length; index += 100) {
      const chunk = ids.slice(index, index + 100);
      const res = await api.post<{ total: number; success: number; failed: number }>(
        "/api/map-selections/bulk-approve",
        { selectionIds: chunk, approved: true },
      );
      if (!res.ok) {
        requestFailed = true;
        total += chunk.length;
        failed += chunk.length;
        break;
      }
      total += res.data.total;
      success += res.data.success;
      failed += res.data.failed;
    }
    setBusy("");
    setBatchOpen(false);
    if (requestFailed || failed > 0) {
      toast({
        variant: "destructive",
        title: "批量过审未全部完成",
        description: `成功 ${success} / 共 ${total}${failed > 0 ? `，失败 ${failed}` : ""}`,
      });
    } else {
      toast({ title: `批量过审完成：成功 ${success} / 共 ${total}` });
    }
    // 成功后由数据刷新清理已过审的选择；失败或未提交的条目会继续留在集合里
    refreshAll();
  };

  const toggleSelect = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelected = useCallback(() => setSelectedIds(new Set()), []);

  const copyBid = useCallback((m: MapSelection) => {
    void navigator.clipboard
      .writeText(String(m.beatmapId))
      .then(() => toast({ title: "已复制 BID", description: String(m.beatmapId) }))
      .catch(() => toast({ variant: "destructive", title: "复制失败" }));
  }, []);

  const [commentTarget, setCommentTarget] = useState<MapSelection | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<MapSelection | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MapSelection | null>(null);
  const { openPreview, previewDialog } = useAutoReplayPreview({
    commentsByMap,
    onCommentsChange: handleCommentsChange,
  });

  // 稳定的 actions 引用：避免弹窗/输入状态变化时整张列表跟着重渲染
  const viewActions = useMemo<MapViewActions>(
    () => ({
      onComment: setCommentTarget,
      onTogglePadding: (m) => void togglePadding(m),
      onAdjust: setAdjustTarget,
      onDelete: setDeleteTarget,
      onCopyBid: copyBid,
      onPreview: openPreview,
    }),
    [togglePadding, copyBid, openPreview],
  );

  if (!seasonReady) return <LoadingBlock label="加载选图中…" />;
  const hasFreshData = !!data && dataKeyRef.current === queryKey;
  // 只有当前筛选对应的数据已就绪才渲染列表；数据刷新时保留旧列表，避免滚动/加载更多丢失。
  if (loading && !hasFreshData) return <LoadingBlock label="加载选图中…" />;
  if (!data || !hasFreshData) {
    if (error) return <ErrorBlock message={error} onRetry={load} />;
    return <LoadingBlock label="加载选图中…" />;
  }

  const selectedMaps = data.filter((m) => selectedIds.has(m.id));
  const seasonSummary = season ? seasonLabel(settings, season) || season : "全部赛季";
  const categorySummary = category === "全部" ? "全部阶段" : (CATEGORY_LABEL[category] ?? category);
  const modSummary = modFilter === "全部" ? "全部 MOD" : modFilter;
  const paddingSummary = paddingFilter === "全部" ? "全部审图状态" : paddingFilter;

  return (
    <div>
      {/* Header */}
      <div className="staff-mappool-head mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="stamp-button staff-mappool-head__stamp staff-tone-blue"
            aria-hidden="true"
          >
            <MapIcon className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <h2 className="staff-mappool-head__title">选图管理</h2>
            <div className="staff-mappool-head__meta">
              <span className="staff-mappool-chip staff-mappool-chip--blue">
                共 {data.length} 张
              </span>
              <span className="staff-mappool-chip staff-mappool-chip--teal">
                已过审 {approvedCount}
              </span>
              <span className="staff-mappool-chip staff-mappool-chip--yellow">
                审图中 {paddingCount}
              </span>
            </div>
          </div>
        </div>
        <Dialog
          open={addOpen}
          onOpenChange={(o) => {
            if (o) return;
            if (busy === "add") return;
            closeAddDialog();
          }}
        >
          <Button
            variant="primary"
            className="ml-auto"
            aria-haspopup="dialog"
            aria-expanded={addOpen}
            onClick={(event) => openAddDialog(event.currentTarget)}
          >
            <Plus className="mr-1.5 h-4 w-4" /> 添加选图
          </Button>
          <DialogContent
            className="max-w-2xl"
            onCloseAutoFocus={(event) => {
              const opener = addOpenerRef.current;
              if (!opener || !opener.isConnected) return;
              event.preventDefault();
              opener.focus({ preventScroll: true });
            }}
          >
            <DialogHeader>
              <DialogTitle>添加选图</DialogTitle>
              <DialogDescription>粘贴 osu 谱面链接，解析后选择难度与 MOD。</DialogDescription>
            </DialogHeader>
            <div className="grid min-w-0 grid-cols-1 gap-3 overflow-x-hidden overflow-y-auto overscroll-contain [contain:paint] pr-1 max-h-[62vh] max-[767px]:max-h-none max-[767px]:overflow-visible max-[767px]:pr-0">
              <MapMetaFields
                seasonOptions={seasonOptions}
                season={addSeason}
                onSeason={setAddSeason}
                category={addCategory}
                onCategory={setAddCategory}
                mapType={mapType}
                onMapType={setMapType}
                selectTriggerClassName="w-full"
              />
              {(!addSeason || !addCategory) && (
                <p className="text-xs font-bold text-pc-primary">请先选择赛季和阶段</p>
              )}
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1 basis-full grid gap-1.5 min-[768px]:basis-auto">
                  <Label>谱面链接</Label>
                  <Input
                    value={bmUrl}
                    onChange={(e) => handleBmUrlChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void parseUrl();
                    }}
                    placeholder="https://osu.ppy.sh/b/..."
                  />
                </div>
                <Button
                  variant="teal"
                  onClick={parseUrl}
                  disabled={parseBusy || !bmUrl.trim()}
                  className="w-full min-[768px]:w-auto"
                >
                  {parseBusy ? "解析中…" : "解析"}
                </Button>
              </div>
              {parseResult.length > 0 && (
                <div className="grid min-w-0 gap-1.5">
                  <Label>选择难度</Label>
                  <Select value={picked} onValueChange={setPicked}>
                    <SelectTrigger className="w-full min-w-0">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {parseResult.map((b) => (
                        <SelectItem key={b.id} value={String(b.id)}>
                          {b.title} - {b.version} ★{fmt(b.star_rating)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              {pickedInfo && (
                <div className="flex items-center gap-3 rounded-xl border-2 border-(--pc-border) bg-(--pc-white) p-3">
                  {pickedInfo.cover_url ? (
                    <img
                      src={pickedInfo.cover_url}
                      alt={pickedInfo.title}
                      className="h-14 w-20 shrink-0 rounded-lg object-cover min-[768px]:h-16 min-[768px]:w-28"
                    />
                  ) : (
                    <div className="grid h-14 w-20 shrink-0 place-items-center rounded-lg bg-pc-yellow/30 text-xs font-bold text-(--pc-ink) min-[768px]:h-16 min-[768px]:w-28">
                      无封面
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-bold text-sm text-(--pc-ink)">
                      {[pickedInfo.artist, pickedInfo.title].filter(Boolean).join(" - ") ||
                        "未知曲目"}
                    </p>
                    <p className="truncate text-xs text-(--pc-faint)">
                      [{pickedInfo.version}] by {pickedInfo.creator ?? "-"}
                    </p>
                    {pickedInfo.star_rating != null && (
                      <p className="mt-1 text-xs font-bold text-pc-primary">
                        ★ {fmt(pickedInfo.star_rating)}
                      </p>
                    )}
                  </div>
                </div>
              )}
              {duplicateInfo && (
                <p className="break-words rounded-xl border-2 border-pc-yellow bg-pc-yellow/20 px-3 py-2 text-xs font-bold text-(--pc-ink)">
                  ⚠ 检测到重复选图：{duplicateInfo}
                </p>
              )}
              {pickedInfo && (
                <MapModStatsFields
                  modGroup={mods}
                  onModGroup={applyModGroup}
                  modPosition={modPosition}
                  onModPosition={setModPosition}
                  modRaw={modRaw}
                  onModRaw={applyModsRaw}
                  stats={formStats}
                  baseStats={baseStats}
                  onStatChange={(key, value) => setFormStats((s) => ({ ...s, [key]: value }))}
                  showCalcLoading={calcBusy}
                />
              )}
              <div className="grid gap-1.5">
                <Label>备注</Label>
                <Textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="可选备注"
                />
              </div>
            </div>
            <DialogFooter className="mt-3 max-[767px]:grid max-[767px]:grid-cols-2">
              <Button
                variant="outline"
                onClick={() => void calculateModStats()}
                disabled={calcBusy || !pickedInfo}
                className="mr-auto max-[767px]:col-span-2 max-[767px]:w-full"
              >
                {calcBusy ? "计算中…" : "手动重新计算"}
              </Button>
              <DialogClose asChild>
                <Button variant="outline" className="max-[767px]:w-full">
                  取消
                </Button>
              </DialogClose>
              <Button
                variant="primary"
                onClick={addSelection}
                disabled={
                  busy === "add" || parseBusy || !addSeason || !addCategory || !beatmapReady
                }
                className="max-[767px]:w-full"
              >
                {busy === "add" ? "提交中…" : "添加"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {error && (
        <InlineAlert className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <span>刷新列表失败：{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="font-bold underline underline-offset-2"
          >
            重试
          </button>
        </InlineAlert>
      )}

      {/*
        搜索框 + 筛选条件：
        移动端维持原布局（搜索框单独吸顶、筛选两列网格）—— 外层用 display:contents，
        让吸顶搜索框的包含块仍是页面级根节点；
        PC 端外层变为一行 flex（整条工具栏吸顶），搜索框与筛选条件并列同行，放不下时自动换行。
      */}
      <div className="staff-mappool-toolbar contents sm:sticky sm:top-2 sm:z-30 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
        <div className="sticky top-2 z-30 mb-2 min-w-0 sm:static sm:z-auto sm:mb-0 sm:grow sm:basis-64">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 z-10 h-4 w-4 -translate-y-1/2 text-(--pc-faint)" />
            <HoverCard openDelay={150} closeDelay={0}>
              <HoverCardTrigger asChild>
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="搜索 BID / 曲名 / 谱师…"
                  className="w-full pl-9"
                />
              </HoverCardTrigger>
              <HoverCardContent side="bottom" align="start" className="w-120">
                <p className="mb-1.5 text-xs font-bold text-(--pc-ink)">搜索支持的参数</p>
                <ul className="space-y-1 text-xs leading-relaxed text-(--pc-slate)">
                  <li>• 数字：BID / SID（谱面集 ID）</li>
                  <li>• 文字：曲名、艺术家、难度、谱师</li>
                  <li>• MOD：NM、HD、HR、DT、LZ、TB…</li>
                  <li>• 组合：MOD + 位号，如 NM1、HD2</li>
                  <li>
                    • 属性：cs/ar/od/hp/bpm/时长/maxcombo/star + 运算符，如
                    cs=6、ar&gt;8、bpm&lt;200
                  </li>
                  <li>• 前缀：bid:、sid:、season:，如 bid:114514、season:s2</li>
                  <li>• 分隔：空格或分号组合多种条件，如 ar&gt;6;cs=5;season:s2;songtitle</li>
                  <li>• 其他：备注、提名者用户名</li>
                </ul>
              </HoverCardContent>
            </HoverCard>
          </div>
        </div>

        {/* 筛选条件（移动端两列网格；PC 端与搜索同行，放不下时自动换行） */}
        <div className="staff-mappool-filter-grid grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Label className="staff-filter-label shrink-0 staff-tone-rose">赛季</Label>
            <Select value={season} onValueChange={(v) => setSeason(v)}>
              <SelectTrigger className="min-w-0 w-full sm:w-32">
                <SelectValue placeholder="全部" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">全部</SelectItem>
                {seasonOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <Label className="staff-filter-label shrink-0 staff-tone-teal">类别</Label>
            <Select value={category} onValueChange={(v) => setCategory(v)}>
              <SelectTrigger className="min-w-0 w-full sm:w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部">All</SelectItem>
                {CATEGORY_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <Label className="staff-filter-label shrink-0 staff-tone-blue">MOD</Label>
            <Select value={modFilter} onValueChange={setModFilter}>
              <SelectTrigger className="min-w-0 w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {modOptions.map((o) => (
                  <SelectItem key={o.key} value={o.key}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <Label className="staff-filter-label shrink-0 staff-tone-yellow">审图状态</Label>
            <Select value={paddingFilter} onValueChange={setPaddingFilter}>
              <SelectTrigger className="min-w-0 w-full sm:w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="全部">全部</SelectItem>
                <SelectItem value="测图中">审图中</SelectItem>
                <SelectItem value="非测图">非审图</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* 视图切换 / 统计：不吸顶，随页面滚动 */}
      <div className="mt-3 flex flex-wrap items-center gap-2 sm:justify-end sm:gap-3">
        <div className="staff-mappool-viewtoggle flex h-10 min-w-0 flex-1 items-center justify-center gap-1 sm:ml-auto sm:flex-none">
          {(["card", "table"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setView(v)}
              className={cn(
                "staff-mappool-viewtoggle__btn flex flex-1 items-center justify-center gap-1 text-sm sm:flex-none",
                view === v && "is-active",
              )}
            >
              {v === "card" ? (
                <LayoutGrid className="h-4 w-4" />
              ) : (
                <LayoutList className="h-4 w-4" />
              )}
              {v === "card" ? "卡片" : "列表"}
            </button>
          ))}
        </div>
        <HoverCard openDelay={150} closeDelay={0}>
          <HoverCardTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setStatsOpen(true)}
              className="h-10 shrink-0 gap-1.5"
            >
              <BarChart3 className="h-4 w-4" />
              统计
            </Button>
          </HoverCardTrigger>
          <HoverCardContent side="bottom" align="end" className="w-auto p-0">
            {statsLoading ? (
              <p className="p-4 text-xs text-(--pc-faint)">加载统计中…</p>
            ) : statsError ? (
              <div className="p-4 text-xs text-pc-primary">
                加载失败：{statsError}
                <button
                  type="button"
                  onClick={() => void reloadStats()}
                  className="ml-2 font-bold underline underline-offset-2"
                >
                  重试
                </button>
              </div>
            ) : (
              <StageStatsList
                rows={statRows}
                listClassName="flex max-h-[70vh] flex-col gap-2 overflow-y-auto overscroll-contain [contain:paint] p-3"
                emptyClassName="p-4 text-xs text-(--pc-faint)"
              />
            )}
          </HoverCardContent>
        </HoverCard>
      </div>

      {/* Summary：已选数量显示在左下浮动全选按钮角标上 */}
      <div className="staff-mappool-summary mt-4">
        <span className="staff-mappool-summary__label">当前筛选</span>
        <span className="staff-mappool-chip staff-mappool-chip--blue">{seasonSummary}</span>
        <span className="staff-mappool-chip staff-mappool-chip--teal">{categorySummary}</span>
        <span className="staff-mappool-chip staff-mappool-chip--rose">{modSummary}</span>
        <span className="staff-mappool-chip staff-mappool-chip--yellow">{paddingSummary}</span>
        <span className="staff-mappool-summary__total">
          共 {filtered.length} 张
          {lazyList.length < filtered.length && `（已显示 ${lazyList.length}）`}
        </span>
        {selectedIds.size > 0 && (
          <button
            type="button"
            onClick={clearSelected}
            className="text-xs font-bold text-pc-primary underline underline-offset-2 hover:text-pc-primary/80"
          >
            已选 {selectedIds.size} 张 · 清空
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyHint>{data.length === 0 ? "暂无选图" : "没有符合筛选条件的选图"}</EmptyHint>
      ) : view === "table" ? (
        <MapTableView
          groups={groups}
          commentsByMap={commentsByMap}
          actions={viewActions}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
        />
      ) : (
        <MapCardView
          groups={groups}
          commentsByMap={commentsByMap}
          category={category}
          season={season}
          settings={settings}
          selectedIds={selectedIds}
          onToggleSelect={toggleSelect}
          actions={viewActions}
        />
      )}

      {lazyList.length < filtered.length && (
        <div className="mt-6 flex justify-center">
          <Button
            variant="outline"
            onClick={() => startTransition(() => setVisible((v) => v + pageSize))}
          >
            加载更多（{lazyList.length} / {filtered.length}）
          </Button>
        </div>
      )}

      <BatchApproveDialog
        open={batchOpen}
        onOpenChange={setBatchOpen}
        maps={selectedMaps}
        onConfirm={() => void confirmBulkApprove()}
        busy={busy === "bulk"}
      />

      <ConfirmDeleteDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="删除选图"
        description={`确定删除「${
          [deleteTarget?.artist, deleteTarget?.title].filter(Boolean).join(" - ") ||
          deleteTarget?.version ||
          "该选图"
        }」吗？此操作不可撤销。`}
        busy={deleteBusy !== null}
        onConfirm={() => {
          if (!deleteTarget) return;
          void removeMap(deleteTarget.id).then(() => setDeleteTarget(null));
        }}
      />

      <CommentDialog
        open={!!commentTarget}
        onOpenChange={(o) => !o && setCommentTarget(null)}
        map={commentTarget}
        onCommentsChange={handleCommentsChange}
      />

      <AdjustStatsDialog
        open={!!adjustTarget}
        onOpenChange={(o) => !o && setAdjustTarget(null)}
        map={adjustTarget}
        onSaved={refreshAll}
      />

      {previewDialog}

      {/* 阶段统计弹窗（点击统计按钮打开） */}
      <Dialog open={statsOpen} onOpenChange={setStatsOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {category === "全部" ? "All Stages" : (CATEGORY_LABEL[category] ?? category)} Stats
            </DialogTitle>
            <DialogDescription>
              {season ? `赛季 ${seasonLabel(settings, season)}` : "全部赛季"} 图池统计数据
            </DialogDescription>
          </DialogHeader>
          {statsLoading ? (
            <p className="py-6 text-center text-xs text-(--pc-faint)">加载统计中…</p>
          ) : statsError ? (
            <div className="rounded-xl bg-pc-primary/10 p-4 text-center text-sm text-pc-primary">
              加载统计失败：{statsError}
              <button
                type="button"
                onClick={() => void reloadStats()}
                className="ml-2 font-bold underline underline-offset-2"
              >
                重试
              </button>
            </div>
          ) : (
            <StageStatsList
              rows={statRows}
              listClassName="flex max-h-[70vh] flex-col gap-2 overflow-y-auto overscroll-contain [contain:paint]"
              emptyClassName="py-4 text-center text-xs text-(--pc-faint)"
            />
          )}
        </DialogContent>
      </Dialog>

      {createPortal(
        <>
          {/* 左下浮动：一键全选（右上角角标显示已选数）/ 批量过审（选中后横向出现在右侧） */}
          <div className="fixed bottom-6 left-6 z-40 flex items-center gap-2">
            <div className="relative">
              <Button
                variant="custom"
                size="icon"
                onClick={toggleSelectAll}
                disabled={unapprovedFiltered.length === 0}
                title={allSelected ? "取消全选" : `一键全选 (${unapprovedFiltered.length})`}
                aria-label={allSelected ? "取消全选" : "一键全选"}
                className="h-12 w-12 rounded-full border-2 border-(--pc-border) bg-(--pc-white) p-0 text-pc-primary shadow-[3px_3px_0px_rgba(0,0,0,0.12)] hover:bg-(--pc-paper)"
              >
                <CheckSquare className="h-6 w-6" strokeWidth={2.5} />
              </Button>
              {selectedIds.size > 0 && (
                <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-(--pc-white) bg-pc-primary px-1 text-[10px] font-bold leading-none text-pc-cream shadow-xs">
                  {selectedIds.size > 99 ? "99+" : selectedIds.size}
                </span>
              )}
            </div>
            {selectedIds.size > 0 && (
              <Button
                variant="custom"
                onClick={() => setBatchOpen(true)}
                className="h-10 rounded-full border-2 border-(--pc-border) bg-pc-teal px-4 text-pc-cream shadow-[3px_3px_0px_rgba(0,0,0,0.12)] hover:bg-pc-teal/90"
              >
                批量过审 ({selectedIds.size})
              </Button>
            )}
          </div>

          {/* 右下浮动：快速跳下一个 MOD（固定 right-6，不随返回顶部移动） */}
          <Button
            variant="custom"
            size="icon"
            onClick={cycleMod}
            disabled={modSections.length === 0}
            title="跳转到下一个 MOD 区块"
            aria-label="跳转到下一个 MOD 区块"
            className={cn(
              "fixed bottom-20 right-6 z-40 grid h-12 w-12 place-items-center rounded-full border-2 border-(--pc-border) p-0",
              "bg-(--pc-white) text-pc-blue shadow-[3px_3px_0px_rgba(0,0,0,0.12)]",
              "transition-[background-color,box-shadow,transform] duration-200",
              "hover:bg-(--pc-paper) hover:shadow-[4px_4px_0px_rgba(0,0,0,0.14)] active:scale-95",
            )}
          >
            <SkipForward className="h-5 w-5" strokeWidth={2.5} />
          </Button>

          {/* 右下浮动：添加图池（返回顶部出现时左移让位） */}
          <Button
            variant="custom"
            size="icon"
            onClick={(event) => openAddDialog(event.currentTarget)}
            title="添加图池"
            aria-label="添加图池"
            aria-haspopup="dialog"
            aria-expanded={addOpen}
            className={cn(
              "fixed bottom-6 z-40 grid h-12 w-12 place-items-center rounded-full border-2 border-(--pc-border) p-0",
              "bg-(--pc-white) text-pc-primary shadow-[3px_3px_0px_rgba(0,0,0,0.12)]",
              "transition-[right,background-color,box-shadow,transform] duration-300 ease-out",
              "hover:bg-(--pc-paper) hover:shadow-[4px_4px_0px_rgba(0,0,0,0.14)] active:scale-95",
              backToTopVisible ? "right-20" : "right-6",
            )}
          >
            <Plus className="h-6 w-6" strokeWidth={2.5} />
          </Button>
        </>,
        document.body,
      )}
    </div>
  );
}
