import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  CheckSquare,
  LayoutGrid,
  LayoutList,
  Plus,
  Search,
  SkipForward,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useApp } from "@/lib/app-context";
import { useAsync } from "@/hooks/useFetch";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { api, qs } from "@/lib/api";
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
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { cn, fmt } from "@/lib/utils";
import {
  MODS_ORDER,
  CATEGORY_OPTIONS,
  CATEGORY_LABEL,
  seasonLabel,
  seasonOptions as buildSeasonOptions,
} from "@/lib/types";
import type {
  MapSelection,
  BeatmapInfo,
  MapComment,
  ModStatsResult,
  StaffStats,
} from "@/lib/types";

import { HoverCard, HoverCardTrigger, HoverCardContent } from "@/components/ui/hover-card";
import { modBase, buildModRawJson } from "@/lib/mods";
import { StageStatCard, STAT_FIELDS } from "./mappool/stats";
import { CommentDialog, BatchApproveDialog, AdjustStatsDialog } from "./mappool/dialogs";
import ModPositionPicker from "./mappool/ModPositionPicker";
import ModPicker from "@/components/referee/ModPicker";
import type { RefMod } from "@/lib/ref";
import ModToggle from "./mappool/ModToggle";
import { groupMaps } from "./mappool/helpers";
import { MapCardView, MapTableView, type MapViewActions } from "./mappool/views";
// replayviewer-js / jszip 体积较大，只有点封面预览时才加载，避免拖慢选图页首屏
const AutoReplayDialog = lazy(() => import("./mappool/AutoReplayDialog"));

/** 列表视图排序用的 MOD 顺序（未列出的 mod 排在最后） */
const MOD_LIST_ORDER: readonly string[] = ["NM", "HD", "HR", "DT", "LZ", "TB"];

export default function MapSelectionManagement() {
  const { user, settings } = useApp();
  // 与图池页共用 mappool_init：首次载入自动同步到当前赛季，之后保持用户选择
  const [init] = useState(() => {
    const done = localStorage.getItem("mappool_init") === "true";
    try {
      localStorage.setItem("mappool_init", "true");
    } catch {
      /* ignore */
    }
    return done;
  });
  const [season, setSeason] = useState<string>(() => localStorage.getItem("mappool_season") ?? "");
  const [category, setCategory] = useState<string>(
    () => localStorage.getItem("mappool_category") ?? "qualification",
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
  const [visible, setVisible] = useState(60);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState("");
  const [batchOpen, setBatchOpen] = useState(false);
  const [commentsByMap, setCommentsByMap] = useState<Record<string, MapComment[]>>({});
  const commentsFetchedRef = useRef<Set<number>>(new Set());
  const [statsOpen, setStatsOpen] = useState(false);

  const seasonOptions = buildSeasonOptions(settings);

  // 拉取后台统计（用于阶段统计卡片 / HoverCard）
  const { data: staffStats, run: loadStats } = useAsync<StaffStats>();
  useEffect(() => {
    void loadStats(() => api.get<StaffStats>("/api/staff/stats"));
  }, [loadStats]);

  // 当前选中赛季 + 阶段对应的统计数据（类别为“全部”时展示该赛季全部阶段）
  const seasonStatRows = useMemo(
    () => staffStats?.seasonMappoolStats?.[season] ?? [],
    [staffStats, season],
  );
  const statRows = useMemo(() => {
    if (seasonStatRows.length === 0) return [];
    if (category === "全部") return seasonStatRows;
    return seasonStatRows.filter((r) => r.category === category);
  }, [seasonStatRows, category]);

  // 仅在第一次载入时同步赛季到当前赛季（未设置时取最新），并持久化；之后保持用户选择
  useEffect(() => {
    if (init) return;
    const cur = settings?.current_season;
    if (cur && seasonOptions.some((o) => o.value === cur)) {
      localStorage.setItem("mappool_season", cur);
      setSeason(cur);
    } else if (seasonOptions.length > 0) {
      const fallback = seasonOptions[seasonOptions.length - 1].value;
      localStorage.setItem("mappool_season", fallback);
      setSeason(fallback);
    }
  }, [settings, seasonOptions, init]);

  const seasonReady = init || !!settings?.seasons || !!settings?.current_season;

  const { data, loading, error, run } = useAsync<MapSelection[]>();
  const load = useCallback(
    () =>
      run(() =>
        api.get<MapSelection[]>(
          "/api/map-selections" +
            qs({
              season: season || undefined,
              category: category === "全部" ? undefined : category,
            }),
        ),
      ),
    [run, season, category],
  );

  useEffect(() => {
    if (!seasonReady) return;
    void load();
  }, [seasonReady, load]);

  // 数据刷新后清理已不存在的选择，避免批量操作带上过期 id
  useEffect(() => {
    if (!data) return;
    setSelectedIds((prev) => {
      const valid = new Set(data.map((m) => m.id));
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

  // 懒加载：筛选条件变化时重置为初始条数
  useEffect(() => {
    setVisible(60);
  }, [filtered]);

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

  // 只取当前已加载图的评论并缓存 id：首屏不再一次性拉全赛季几百条，加载更多时增量补齐
  useEffect(() => {
    const missing = lazyList
      .map((m) => m.id)
      .filter((id) => !commentsFetchedRef.current.has(id));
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

  const modFilterOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of data ?? []) {
      const k = modBase(m);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return [
      { key: "全部", label: `全部 (${data?.length ?? 0})` },
      ...(MODS_ORDER as readonly string[]).map((k) => ({
        key: k,
        label: `${k} ${counts.get(k) ?? 0} 张`,
      })),
    ];
  }, [data]);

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
  const [bmUrl, setBmUrl] = useState("");
  const [parseResult, setParseResult] = useState<BeatmapInfo[]>([]);
  const [parseBusy, setParseBusy] = useState(false);
  const [picked, setPicked] = useState("");
  const [mods, setMods] = useState<string>(MODS_ORDER[0]);
  const [modPosition, setModPosition] = useState("");
  const [comment, setComment] = useState("");
  const [approved, setApproved] = useState(false);
  const [addSeason, setAddSeason] = useState("");
  const [addCategory, setAddCategory] = useState("");
  const [mapType, setMapType] = useState<"normal" | "original" | "custom">("normal");
  const [calcBusy, setCalcBusy] = useState(false);
  const [modRaw, setModRaw] = useState<RefMod[]>([]);
  /** 解析出的原始数值（用于和新计算结果对比） */
  const [baseStats, setBaseStats] = useState<Record<string, string>>({});
  const [formStats, setFormStats] = useState<Record<string, string>>({
    star: "",
    ar: "",
    cs: "",
    od: "",
    hp: "",
    bpm: "",
    length: "",
    maxCombo: "",
  });

  const parseUrl = async () => {
    if (!bmUrl.trim()) return;
    setParseBusy(true);
    const res = await api.post<BeatmapInfo[]>("/api/beatmaps/parse-url", {
      url: bmUrl.trim(),
      osu_id: user?.osuId ?? "",
    });
    setParseBusy(false);
    if (res.ok) {
      setParseResult(res.data);
      setPicked(res.data[0] ? String(res.data[0].id) : "");
    } else {
      setParseResult([]);
      toast({ variant: "destructive", title: "解析失败" });
    }
  };

  const pickedInfo = parseResult.find((p) => String(p.id) === picked);
  /** 谱面信息必须有效（有 id / 标题 / 版本），且属性不能全空 */
  const beatmapReady =
    !!pickedInfo &&
    !!pickedInfo.id &&
    !!pickedInfo.title?.trim() &&
    !!pickedInfo.version?.trim() &&
    Object.values(formStats).some((v) => v.trim() !== "");

  // 选中难度时用解析结果初始化表单参数
  useEffect(() => {
    if (!pickedInfo) return;
    const initial = {
      star: pickedInfo.star_rating != null ? fmt(pickedInfo.star_rating, 2) : "",
      ar: pickedInfo.ar != null ? fmt(pickedInfo.ar, 2) : "",
      cs: pickedInfo.cs != null ? fmt(pickedInfo.cs, 2) : "",
      od: pickedInfo.od != null ? fmt(pickedInfo.od, 2) : "",
      hp: pickedInfo.hp != null ? fmt(pickedInfo.hp, 2) : "",
      bpm: pickedInfo.bpm != null ? fmt(pickedInfo.bpm, 2) : "",
      length: pickedInfo.total_length != null ? fmt(pickedInfo.total_length, 0) : "",
      maxCombo: pickedInfo.maxCombo != null ? fmt(pickedInfo.maxCombo, 0) : "",
    };
    setFormStats(initial);
    setBaseStats(initial);
  }, [pickedInfo]);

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

  // 自动重算：切换 MOD / DT 倍率输入完成时调用。
  // 允许显式传入当次的 mods / 倍率，避免 React setState 尚未生效导致拿到旧值。
  const calcSeq = useRef(0);
  const calculateModStats = async (opts?: { modsRaw?: RefMod[] }) => {
    if (!pickedInfo) return;
    // 数值一律以 MOD选择器（RefMod[]）为准，不再用 MOD组字符串。
    const reqRaw = opts?.modsRaw ?? modRaw;
    const seq = ++calcSeq.current;
    setCalcBusy(true);
    const res = await api.post<ModStatsResult>("/api/beatmaps/mod-stats", {
      beatmap: pickedInfo,
      mods: reqRaw,
    });
    if (seq !== calcSeq.current) return; // 已有更新的请求，丢弃旧结果
    setCalcBusy(false);
    if (res.ok) {
      const s = res.data.modStats;
      // JS 浮点运算会带出很长的尾数（如 6.008360000000001），统一格式化后回填
      setFormStats({
        star: fmt(s.starRating, 2),
        ar: fmt(s.ar, 2),
        cs: fmt(s.cs, 2),
        od: fmt(s.od, 2),
        hp: fmt(s.hp, 2),
        bpm: fmt(s.bpm, 2),
        length: fmt(s.totalLength, 0),
        maxCombo: fmt(s.maxCombo, 0),
      });
    }
  };

  // MOD 切换：给 MOD选择器填入默认配置，非 LZ / TB 自动重算
  const handleModChange = (v: string) => {
    setMods(v);
    const nextRaw = buildModRawJson(v);
    setModRaw(nextRaw);
    if (v !== "LZ" && v !== "TB") void calculateModStats({ modsRaw: nextRaw });
  };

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
    const num = (v: string) => (v.trim() === "" ? undefined : Number(v));
    const res = await api.post("/api/map-selections", {
      selectedBy: user?.osuId ?? "",
      url: pickedInfo.url ?? bmUrl,
      modGroup: mods,
      modRawJson: modRaw,
      modPosition: modPosition ? Number(modPosition) : null,
      comment: comment || null,
      approved,
      moddedStats: {
        ar: num(formStats.ar),
        cs: num(formStats.cs),
        od: num(formStats.od),
        hp: num(formStats.hp),
        bpm: num(formStats.bpm),
        totalLength: num(formStats.length),
        maxCombo: num(formStats.maxCombo),
        starRating: num(formStats.star),
      },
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
      setAddOpen(false);
      setBmUrl("");
      setParseResult([]);
      setPicked("");
      setComment("");
      setModPosition("");
      setApproved(false);
      void load();
    } else {
      toast({ variant: "destructive", title: "添加失败" });
    }
  };

  const toggleApproved = useCallback(
    async (m: MapSelection) => {
      setBusy(`approved-${m.id}`);
      const res = await api.patch(`/api/map-selections/${m.id}`, { approved: !m.approved });
      setBusy("");
      if (res.ok) void load();
      else toast({ variant: "destructive", title: "更新失败" });
    },
    [load, toast],
  );

  const togglePadding = useCallback(
    async (m: MapSelection) => {
      setBusy(`padding-${m.id}`);
      const res = await api.patch(`/api/map-selections/${m.id}`, { padding: !m.padding });
      setBusy("");
      if (res.ok) void load();
      else toast({ variant: "destructive", title: "更新失败" });
    },
    [load, toast],
  );

  const removeMap = async (m: MapSelection) => {
    setBusy(`delete-${m.id}`);
    const res = await api.delete(`/api/map-selections/${m.id}`);
    setBusy("");
    setDeleteTarget(null);
    if (res.ok) {
      toast({ title: "选图已删除" });
      void load();
    } else {
      toast({ variant: "destructive", title: "删除失败" });
    }
  };

  const confirmBulkApprove = async () => {
    if (selectedIds.size === 0) return;
    setBusy("bulk");
    const res = await api.post<{ total: number; success: number; failed: number }>(
      "/api/map-selections/bulk-approve",
      { selectionIds: Array.from(selectedIds), approved: true },
    );
    setBusy("");
    if (res.ok) {
      toast({ title: `批量完成：成功 ${res.data.success} / 总 ${res.data.total}` });
      setSelectedIds(new Set());
      setBatchOpen(false);
      void load();
    } else {
      toast({ variant: "destructive", title: "批量操作失败" });
    }
  };

  const toggleSelect = useCallback((id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const copyBid = useCallback(
    (m: MapSelection) => {
      void navigator.clipboard
        .writeText(String(m.beatmapId))
        .then(() => toast({ title: "已复制 BID", description: String(m.beatmapId) }))
        .catch(() => toast({ variant: "destructive", title: "复制失败" }));
    },
    [toast],
  );

  const [commentTarget, setCommentTarget] = useState<MapSelection | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<MapSelection | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MapSelection | null>(null);
  const [previewTarget, setPreviewTarget] = useState<MapSelection | null>(null);
  // AudioContext 必须在用户点击封面的手势里创建，否则会被自动播放策略拦住。
  const previewCtxRef = useRef<AudioContext | null>(null);
  const onPreview = useCallback((m: MapSelection) => {
    try {
      // 复用同一个 AudioContext：解码后的皮肤与音频 buffer 绑定 ctx，可跨预览命中缓存
      if (!previewCtxRef.current || previewCtxRef.current.state === "closed") {
        previewCtxRef.current = new AudioContext();
      }
      void previewCtxRef.current.resume();
    } catch {
      previewCtxRef.current = null;
    }
    setPreviewTarget(m);
  }, []);
  useEffect(
    () => () => {
      previewCtxRef.current?.close().catch(() => {});
      previewCtxRef.current = null;
    },
    [],
  );

  // 稳定的 actions 引用：避免弹窗/输入状态变化时整张列表跟着重渲染
  const viewActions = useMemo<MapViewActions>(
    () => ({
      onComment: setCommentTarget,
      onToggleApproved: (m) => void toggleApproved(m),
      onTogglePadding: (m) => void togglePadding(m),
      onAdjust: setAdjustTarget,
      onDelete: setDeleteTarget,
      onCopyBid: copyBid,
      onPreview,
    }),
    [toggleApproved, togglePadding, copyBid, onPreview],
  );

  if (!seasonReady || loading) return <LoadingBlock label="加载选图中…" />;
  if (error || !data) return <ErrorBlock message={error || "没有数据"} onRetry={load} />;

  const selectedMaps = data.filter((m) => selectedIds.has(m.id));

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-2xl text-(--pc-ink)">选图管理</h2>
          <p className="mt-1 text-xs text-(--pc-faint)">
            共 {data.length} 张选图 · {paddingCount} 张审图中
          </p>
        </div>
        <Dialog
          open={addOpen}
          onOpenChange={(o) => {
            setAddOpen(o);
            if (o) {
              setAddSeason(seasonOptions[seasonOptions.length - 1]?.value ?? "");
            } else {
              setModRaw([]);
              setAddSeason("");
              setMapType("normal");
              setFormStats({
                star: "",
                ar: "",
                cs: "",
                od: "",
                hp: "",
                bpm: "",
                length: "",
                maxCombo: "",
              });
            }
          }}
        >
          <DialogTrigger asChild>
            <Button variant="primary">+ 添加选图</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>添加选图</DialogTitle>
              <DialogDescription>粘贴 osu 谱面链接，解析后选择难度与 MOD。</DialogDescription>
            </DialogHeader>
            <div className="grid min-w-0 grid-cols-1 gap-3 overflow-x-hidden overflow-y-auto pr-1 max-h-[62vh] max-[767px]:max-h-none max-[767px]:overflow-visible max-[767px]:pr-0">
              {/* 移动端单列，彻底避免 Select 被挤到屏幕外 */}
              <div className="grid min-w-0 grid-cols-1 gap-3 min-[768px]:grid-cols-3">
                <div className="grid min-w-0 gap-1.5">
                  <Label>赛季</Label>
                  <Select value={addSeason} onValueChange={setAddSeason}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="选择赛季" />
                    </SelectTrigger>
                    <SelectContent>
                      {seasonOptions.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid min-w-0 gap-1.5">
                  <Label>阶段</Label>
                  <Select value={addCategory} onValueChange={setAddCategory}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="选择阶段" />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORY_OPTIONS.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid min-w-0 gap-1.5">
                  <Label>类型</Label>
                  <Select
                    value={mapType}
                    onValueChange={(v) => setMapType(v as "normal" | "original" | "custom")}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="normal">普通谱面</SelectItem>
                      <SelectItem value="original">原创图</SelectItem>
                      <SelectItem value="custom">定制图</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {(!addSeason || !addCategory) && (
                <p className="text-xs font-bold text-pc-primary">请先选择赛季和阶段</p>
              )}
              <div className="flex flex-wrap items-end gap-2">
                <div className="min-w-0 flex-1 basis-full grid gap-1.5 min-[768px]:basis-auto">
                  <Label>谱面链接</Label>
                  <Input
                    value={bmUrl}
                    onChange={(e) => setBmUrl(e.target.value)}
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
                <div className="grid grid-cols-1 gap-3 min-[768px]:grid-cols-2">
                  <div className="grid min-w-0 gap-1.5">
                    <Label>MOD组</Label>
                    <ModToggle value={mods} onChange={handleModChange} loading={calcBusy} />
                  </div>
                  <div className="grid min-w-0 gap-1.5">
                    <Label>MOD位</Label>
                    <ModPositionPicker value={modPosition} onChange={setModPosition} />
                  </div>
                </div>
              )}
              {pickedInfo && (
                <div className="grid min-w-0 gap-1.5">
                  <Label>MOD选择器</Label>
                  <ModPicker
                    value={modRaw}
                    onChange={(next) => {
                      setModRaw(next);
                      void calculateModStats({ modsRaw: next });
                    }}
                  />
                </div>
              )}
              {pickedInfo && (
                <div className="grid min-w-0 grid-cols-2 gap-1.5 min-[768px]:grid-cols-4">
                  {(["cs", "ar", "od", "hp", "length", "maxCombo", "bpm", "star"] as const).map(
                    (key) => {
                      const field = STAT_FIELDS.find((f) => f.key === key)!;
                      return (
                        <label
                          key={key}
                          className="block min-w-0 rounded-lg bg-(--pc-border)/40 px-2 py-1.5"
                        >
                          <span className="flex items-center justify-between gap-1 text-left text-[10px] leading-none text-(--pc-faint)">
                            {field.label}
                            {baseStats[key] && baseStats[key] !== formStats[key] && (
                              <span className="shrink-0 font-bold text-pc-primary">
                                {baseStats[key]} → {formStats[key] || "-"}
                              </span>
                            )}
                          </span>
                          <input
                            aria-label={field.label}
                            type="number"
                            step="any"
                            value={formStats[key]}
                            onChange={(e) => setFormStats((s) => ({ ...s, [key]: e.target.value }))}
                            className={cn(
                              "mt-1 block w-full min-w-0 border-0 bg-transparent p-0 text-right font-sans text-sm font-bold leading-none text-(--pc-ink) outline-none focus:border-0 focus:shadow-none",
                              baseStats[key] &&
                                baseStats[key] !== formStats[key] &&
                                "text-pc-primary",
                            )}
                          />
                        </label>
                      );
                    },
                  )}
                </div>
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
                disabled={busy === "add" || !addSeason || !addCategory || !beatmapReady}
                className="max-[767px]:w-full"
              >
                {busy === "add" ? "提交中…" : "添加"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/*
        搜索框 + 筛选条件：
        移动端维持原布局（搜索框单独吸顶、筛选两列网格）—— 外层用 display:contents，
        让吸顶搜索框的包含块仍是页面级根节点；
        PC 端外层变为一行 flex（整条工具栏吸顶），搜索框与筛选条件并列同行，放不下时自动换行。
      */}
      <div className="contents sm:sticky sm:top-2 sm:z-30 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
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
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <Label className="shrink-0 text-xs text-(--pc-faint)">赛季</Label>
            <Select
              value={season}
              onValueChange={(v) => {
                localStorage.setItem("mappool_season", v);
                setSeason(v);
              }}
            >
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
            <Label className="shrink-0 text-xs text-(--pc-faint)">类别</Label>
            <Select
              value={category}
              onValueChange={(v) => {
                localStorage.setItem("mappool_category", v);
                setCategory(v);
              }}
            >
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
            <Label className="shrink-0 text-xs text-(--pc-faint)">MOD</Label>
            <Select value={modFilter} onValueChange={setModFilter}>
              <SelectTrigger className="min-w-0 w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {modFilterOptions.map((o) => (
                  <SelectItem key={o.key} value={o.key}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex min-w-0 items-center gap-2">
            <Label className="shrink-0 text-xs text-(--pc-faint)">审图状态</Label>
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
        <div className="flex h-10 min-w-0 flex-1 items-center justify-center gap-1 rounded-xl border-2 border-(--pc-border) bg-(--pc-white) p-1 shadow-[2px_2px_0px_rgba(0,0,0,0.06)] sm:ml-auto sm:flex-none">
          {(["card", "table"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setView(v)}
              className={cn(
                "flex flex-1 items-center justify-center gap-1 rounded-lg px-3 py-1.5 text-sm font-bold transition-colors sm:flex-none",
                view === v
                  ? "bg-pc-blue text-pc-cream"
                  : "bg-transparent text-(--pc-slate) hover:text-(--pc-ink)",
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
            {statRows.length > 0 ? (
              <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto p-3">
                {statRows.map((r) => (
                  <StageStatCard key={r.category} row={r} />
                ))}
              </div>
            ) : (
              <p className="p-4 text-xs text-(--pc-faint)">暂无该阶段的统计数据</p>
            )}
          </HoverCardContent>
        </HoverCard>
      </div>

      {/* Summary：已选数量显示在左下浮动全选按钮角标上 */}
      <div className="mt-4 flex items-center text-xs text-(--pc-faint)">
        <span>
          当前筛选：{season || "全部赛季"} / {category} / {modFilter} / {paddingFilter} · 共{" "}
          {filtered.length} 张{lazyList.length < filtered.length && `（已显示 ${lazyList.length}）`}
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="py-10 text-center text-sm text-(--pc-faint)">
          {data.length === 0 ? "暂无选图" : "没有符合筛选条件的选图"}
        </p>
      ) : view === "table" ? (
        <MapTableView groups={groups} commentsByMap={commentsByMap} actions={viewActions} />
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
          <Button variant="outline" onClick={() => setVisible((v) => v + 60)}>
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

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>删除选图</AlertDialogTitle>
            <AlertDialogDescription>
              确定删除「
              {[deleteTarget?.artist, deleteTarget?.title].filter(Boolean).join(" - ") ||
                deleteTarget?.version ||
                "该选图"}
              」吗？此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy.startsWith("delete-")}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => deleteTarget && void removeMap(deleteTarget)}
              disabled={busy.startsWith("delete-")}
            >
              {busy.startsWith("delete-") ? "删除中…" : "确认删除"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <CommentDialog
        open={!!commentTarget}
        onOpenChange={(o) => !o && setCommentTarget(null)}
        map={commentTarget}
      />

      <AdjustStatsDialog
        open={!!adjustTarget}
        onOpenChange={(o) => !o && setAdjustTarget(null)}
        map={adjustTarget}
        onSaved={load}
      />

      {/* 封面 Auto 预览：replayviewer-js + Sayobot 谱面（按需加载） */}
      <Suspense fallback={null}>
        {previewTarget && (
          <AutoReplayDialog
            open
            onOpenChange={(o) => {
              if (o) return;
              setPreviewTarget(null);
              // 不关闭 AudioContext：下次预览复用，命中皮肤解码缓存
            }}
            map={previewTarget}
            comments={commentsByMap[String(previewTarget.id)] ?? []}
            audioContext={previewCtxRef.current}
          />
        )}
      </Suspense>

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
          <div className="flex max-h-[70vh] flex-col gap-2 overflow-y-auto">
            {statRows.length > 0 ? (
              statRows.map((r) => <StageStatCard key={r.category} row={r} />)
            ) : (
              <p className="py-4 text-center text-xs text-(--pc-faint)">暂无该阶段的统计数据</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* 左下浮动：一键全选（右上角角标显示已选数）/ 批量过审（选中后横向出现在右侧） */}
      <div className="fixed bottom-6 left-6 z-40 flex items-center gap-2">
        <div className="relative">
          <Button
            variant="outline"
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
            variant="teal"
            onClick={() => setBatchOpen(true)}
            className="h-10 rounded-full shadow-[3px_3px_0px_rgba(0,0,0,0.12)]"
          >
            批量过审 ({selectedIds.size})
          </Button>
        )}
      </div>

      {/* 右下浮动：快速跳下一个 MOD（固定 right-6，不随返回顶部移动） */}
      <Button
        variant="outline"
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
        variant="outline"
        size="icon"
        onClick={() => setAddOpen(true)}
        title="添加图池"
        aria-label="添加图池"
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
    </div>
  );
}
