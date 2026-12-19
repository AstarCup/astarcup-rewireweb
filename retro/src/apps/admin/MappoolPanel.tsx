import { useEffect, useMemo, useState } from "react";
import { EmptyPane, ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { api } from "@/lib/api";
import { fmtLength, groupMaps, modFilterOptions, modLabel, starColor } from "@/lib/mappool";
import {
  MOD_COLORS,
  MOD_DISPLAY,
  modBadgeStyle,
  modTextOnPaper,
} from "@/lib/mods";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import {
  CATEGORY_OPTIONS,
  seasonOptions,
  type MapComment,
  type MapSelection,
  type StaffStats,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";
import AddMapDialog from "./mappool/AddMapDialog";
import AdminMapCard from "./mappool/AdminMapCard";
import BulkApproveDialog from "./mappool/BulkApproveDialog";
import CommentsDialog from "./mappool/CommentsDialog";
import DeleteMapDialog from "./mappool/DeleteMapDialog";
import EditMapDialog from "./mappool/EditMapDialog";
import ModChips from "@/components/mod/ModChips";
import ModIcon from "@/components/mod/ModIcon";
import StageStats from "./mappool/StageStats";
import {
  categoryLabel,
  filterMaps,
  fmtNum,
  groupStats,
  groupStatusStats,
} from "./mappool/helpers";

function MapCover({ map }: { map: MapSelection }) {
  const [failed, setFailed] = useState(false);
  if (!map.coverUrl || failed) {
    return <div className="mp-cover mp-cover--empty">无封面</div>;
  }
  return (
    <img
      className="mp-cover"
      src={map.coverUrl}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export default function MappoolPanel() {
  const { settings, settingsLoaded } = useSystem();
  const [season, setSeason] = useState("");
  const [category, setCategory] = useState("all");
  const [seasonTouched, setSeasonTouched] = useState(false);
  const [fallbackTried, setFallbackTried] = useState(false);
  const [search, setSearch] = useState("");
  const [deferredSearch, setDeferredSearch] = useState("");
  const [modFilter, setModFilter] = useState("全部");
  const [paddingFilter, setPaddingFilter] = useState("全部");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<MapSelection | null>(null);
  const [commentsMap, setCommentsMap] = useState<MapSelection | null>(null);
  const [commentLists, setCommentLists] = useState<Record<number, MapComment[]>>({});
  const [commentReloadTick, setCommentReloadTick] = useState(0);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [addedId, setAddedId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MapSelection | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [view, setView] = useState<"cards" | "table">(() => {
    try {
      return window.localStorage.getItem("astarcup-retro:admin-mappool-view") === "table"
        ? "table"
        : "cards";
    } catch {
      return "cards";
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem("astarcup-retro:admin-mappool-view", view);
    } catch {
      // localStorage 不可用时忽略
    }
  }, [view]);

  const commentCounts = useMemo(() => {
    const counts: Record<number, number> = {};
    for (const [id, list] of Object.entries(commentLists)) {
      counts[Number(id)] = list.length;
    }
    return counts;
  }, [commentLists]);

  const seasons = useMemo(
    () => seasonOptions(settings, [season, editing?.season]),
    [settings, season, editing?.season],
  );

  useEffect(() => {
    if (!settingsLoaded) return;
    setSeason((prev) => prev || settings?.current_season || seasons[seasons.length - 1]?.value || "");
  }, [settingsLoaded, settings, seasons]);

  const path = season
    ? `/api/map-selections?season=${encodeURIComponent(season)}${
        category === "all" ? "" : `&category=${encodeURIComponent(category)}`
      }`
    : null;
  const { data, loading, error, reload } = useApi<MapSelection[]>(path);
  const statsReq = useApi<StaffStats>("/api/staff/stats");

  useEffect(() => {
    if (seasonTouched || fallbackTried) return;
    if (loading || error || !data || data.length > 0) return;
    const index = seasons.findIndex((item) => item.value === season);
    if (index > 0) {
      setFallbackTried(true);
      setSeason(seasons[index - 1].value);
    }
  }, [seasonTouched, fallbackTried, loading, error, data, seasons, season]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDeferredSearch(search), 120);
    return () => window.clearTimeout(timer);
  }, [search]);

  const maps = useMemo(() => data ?? [], [data]);
  const commentIdsKey = useMemo(
    () =>
      maps
        .map((map) => map.id)
        .sort((a, b) => a - b)
        .join(","),
    [maps],
  );

  useEffect(() => {
    let cancelled = false;
    const ids = commentIdsKey
      ? commentIdsKey.split(",").map(Number).filter((id) => Number.isFinite(id))
      : [];
    if (ids.length === 0) {
      setCommentLists({});
      return;
    }
    void (async () => {
      const next: Record<number, MapComment[]> = {};
      for (const id of ids) next[id] = [];
      for (let index = 0; index < ids.length; index += 100) {
        if (cancelled) return;
        const chunk = ids.slice(index, index + 100);
        try {
          const res = await api.get<Record<string, MapComment[]>>(
            `/api/map-selections/comments?mapSelectionIds=${chunk.join(",")}`,
          );
          if (cancelled) return;
          if (!res.ok) continue;
          for (const id of chunk) {
            next[id] = res.data?.[String(id)] ?? [];
          }
        } catch {
          // 评论数只是附加信息，请求失败不影响选图表。
        }
      }
      if (!cancelled) setCommentLists(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [commentIdsKey, commentReloadTick]);

  const statRows = useMemo(() => {
    const all = statsReq.data?.seasonMappoolStats?.[season] ?? [];
    return category === "all" ? all : all.filter((row) => row.category === category);
  }, [statsReq.data, season, category]);

  const modOptions = useMemo(() => modFilterOptions(maps, "count"), [maps]);
  const filtered = useMemo(
    () =>
      filterMaps(maps, {
        search: deferredSearch,
        modFilter,
        paddingFilter,
      }),
    [maps, deferredSearch, modFilter, paddingFilter],
  );
  const groups = useMemo(
    () =>
      groupMaps(filtered).map((group) => ({
        ...group,
        items: group.items
          .slice()
          .sort(
            (a, b) =>
              Number(a.modPosition ?? 0) - Number(b.modPosition ?? 0) ||
              (a.selectedAt ?? a.createdAt ?? "").localeCompare(
                b.selectedAt ?? b.createdAt ?? "",
              ),
          ),
      })),
    [filtered],
  );
  const approvedCount = maps.filter((map) => map.approved).length;
  const testingCount = maps.filter((map) => !map.approved && map.padding).length;
  const pendingCount = maps.filter((map) => !map.approved && !map.padding).length;
  const commentMapCount = maps.reduce(
    (count, map) => count + ((commentCounts[map.id] ?? 0) > 0 ? 1 : 0),
    0,
  );
  const unapprovedFiltered = filtered.filter((map) => !map.approved);
  const selectedMaps = useMemo(
    () => filtered.filter((map) => selectedIds.has(map.id)),
    [filtered, selectedIds],
  );
  const allSelected =
    unapprovedFiltered.length > 0 && unapprovedFiltered.every((map) => selectedIds.has(map.id));

  useEffect(() => {
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const valid = new Set(filtered.filter((map) => !map.approved).map((map) => map.id));
      const next = new Set<number>();
      for (const id of prev) {
        if (valid.has(id)) next.add(id);
      }
      return next.size === prev.size ? prev : next;
    });
  }, [filtered]);

  const notify = (text: string, isError = false) => {
    setMessage(text);
    setMessageError(isError);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        for (const map of unapprovedFiltered) next.delete(map.id);
      } else {
        for (const map of unapprovedFiltered) next.add(map.id);
      }
      return next;
    });
  };

  const patchMap = async (
    map: MapSelection,
    body: Record<string, unknown>,
    busyKey: string,
  ) => {
    setBusy(busyKey);
    setMessage(null);
    const res = await api.patch(`/api/map-selections/${map.id}`, body);
    setBusy(null);
    if (res.ok) {
      reload();
    } else {
      notify(res.error.message, true);
    }
  };

  const toggleApproved = async (map: MapSelection) => {
    if (!map.approved) {
      setSelectedIds((prev) => {
        if (!prev.has(map.id)) return prev;
        const next = new Set(prev);
        next.delete(map.id);
        return next;
      });
    }
    await patchMap(map, { approved: !map.approved }, `approve-${map.id}`);
  };

  const togglePadding = async (map: MapSelection) => {
    await patchMap(map, { padding: !map.padding }, `padding-${map.id}`);
  };

  const remove = async (map: MapSelection) => {
    setBusy(`delete-${map.id}`);
    setMessage(null);
    setDeleteError(null);
    const res = await api.delete(`/api/map-selections/${map.id}`);
    setBusy(null);
    if (res.ok) {
      setSelectedIds((prev) => {
        if (!prev.has(map.id)) return prev;
        const next = new Set(prev);
        next.delete(map.id);
        return next;
      });
      notify("已删除选图");
      setDeleteTarget(null);
      reload();
    } else {
      setDeleteError(res.error.message);
    }
  };

  const copyBid = (map: MapSelection) => {
    if (!navigator.clipboard) {
      notify("复制失败", true);
      return;
    }
    void navigator.clipboard
      .writeText(String(map.beatmapId))
      .then(() => notify(`已复制 BID：${map.beatmapId}`))
      .catch(() => notify("复制失败", true));
  };

  const confirmBulk = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    setBulkBusy(true);
    setMessage(null);
    let success = 0;
    let failed = 0;
    let lastError: string | null = null;
    for (let index = 0; index < ids.length; index += 100) {
      const chunk = ids.slice(index, index + 100);
      const res = await api.post<{ total?: number; success?: number; failed?: number }>(
        "/api/map-selections/bulk-approve",
        { selectionIds: chunk, approved: true },
      );
      if (res.ok) {
        success += res.data.success ?? 0;
        failed += res.data.failed ?? 0;
      } else {
        failed += chunk.length;
        lastError = res.error.message;
      }
    }
    setBulkBusy(false);
    setSelectedIds(new Set());
    setBulkOpen(false);
    const suffix = failed > 0 ? `，失败 ${failed}${lastError ? `（${lastError}）` : ""}` : "";
    notify(`批量完成：成功 ${success} / 总 ${ids.length}${suffix}`, failed > 0);
    reload();
  };

  const handleAdded = (
    addedSeason: string,
    addedCategory: string,
    id?: number,
    serverMessage?: string,
  ) => {
    setAddOpen(false);
    setSeason(addedSeason);
    setCategory(addedCategory);
    setSeasonTouched(true);
    setModFilter("全部");
    setPaddingFilter("全部");
    setSearch("");
    setDeferredSearch("");
    setAddedId(id ?? null);
    notify(serverMessage || "已添加选图");
    reload();
  };

  // 添加成功后滚动定位并高亮新行
  useEffect(() => {
    if (addedId == null) return;
    if (!maps.some((map) => map.id === addedId)) return;
    let clearTimer: number | undefined;
    const timer = window.setTimeout(() => {
      const row = document.querySelector<HTMLElement>(`[data-map-id="${addedId}"]`);
      row?.scrollIntoView({ block: "center", behavior: "smooth" });
      clearTimer = window.setTimeout(() => setAddedId(null), 2400);
    }, 120);
    return () => {
      window.clearTimeout(timer);
      if (clearTimer !== undefined) window.clearTimeout(clearTimer);
    };
  }, [addedId, maps]);

  return (
    <div className="admin-panel mp-panel">
      {message && (
        <div className={`admin-message ${messageError ? "admin-message--error" : ""}`}>
          {message}
        </div>
      )}

      <div className="admin-toolbar">
        <label className="xp-field-inline">
          赛季
          <select
            className="xp-select"
            value={season}
            disabled={seasons.length === 0}
            onChange={(event) => {
              setSeasonTouched(true);
              setSeason(event.target.value);
            }}
          >
            {seasons.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="xp-field-inline">
          阶段
          <select
            className="xp-select"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="all">全部</option>
            {CATEGORY_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <span className="xp-muted">
          共 {maps.length} 张选图 · 已审核 {approvedCount} · 测图中 {testingCount} · 待审{" "}
          {pendingCount} · 有评论 {commentMapCount} 张
        </span>
        <span className="admin-toolbar__spacer" />
        <span className="mp-viewtoggle">
          <button
            type="button"
            className={`xp-btn xp-btn--small${view === "cards" ? " xp-btn--primary" : ""}`}
            aria-pressed={view === "cards"}
            onClick={() => setView("cards")}
          >
            卡片
          </button>
          <button
            type="button"
            className={`xp-btn xp-btn--small${view === "table" ? " xp-btn--primary" : ""}`}
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
          >
            表格
          </button>
        </span>
        <button
          type="button"
          className="xp-btn xp-btn--small"
          onClick={() => {
            reload();
            setCommentReloadTick((tick) => tick + 1);
          }}
        >
          刷新
        </button>
        <button
          type="button"
          className="xp-btn xp-btn--small xp-btn--primary"
          onClick={() => {
            setMessage(null);
            setAddOpen(true);
          }}
        >
          添加选图
        </button>
      </div>

      {season && (
        <StageStats
          rows={statRows}
          loading={statsReq.loading}
          error={statsReq.error}
          onRetry={statsReq.reload}
        />
      )}

      <div className="mp-filters">
        <input
          className="xp-input mp-search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="搜索 BID / 曲名 / 谱师 / 参数…"
          title="支持 bid: sid: season: 与 cs/ar/od/hp/bpm/length/maxcombo/star 比较，空格或分号分隔"
        />
        <label className="xp-field-inline">
          MOD
          <select
            className="xp-select"
            value={modFilter}
            onChange={(event) => setModFilter(event.target.value)}
          >
            {modOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="xp-field-inline">
          审图状态
          <select
            className="xp-select"
            value={paddingFilter}
            onChange={(event) => setPaddingFilter(event.target.value)}
          >
            <option value="全部">全部</option>
            <option value="测图中">测图中</option>
            <option value="非测图">非测图</option>
          </select>
        </label>
        <span className="xp-muted">
          当前筛选：{season || "全部赛季"} / {category === "all" ? "全部阶段" : categoryLabel(category)}{" "}
          / {modFilter} / {paddingFilter} · 共 {filtered.length} 张
        </span>
      </div>

      <div className="mp-listbar">
        <label className="admin-check">
          <input
            type="checkbox"
            checked={allSelected}
            disabled={unapprovedFiltered.length === 0}
            onChange={toggleSelectAll}
          />
          全选未审核（{unapprovedFiltered.length}）
        </label>
        {selectedIds.size > 0 && (
          <span className="mp-bulk-actions">
            <span>已选 {selectedIds.size} 张</span>
            <button
              type="button"
              className="xp-btn xp-btn--small xp-btn--primary"
              onClick={() => setBulkOpen(true)}
            >
              批量通过
            </button>
            <button
              type="button"
              className="xp-btn xp-btn--small"
              onClick={() => setSelectedIds(new Set())}
            >
              清除选择
            </button>
          </span>
        )}
      </div>

      {(!season || (loading && !data)) && <LoadingPane text="正在获取图池…" />}
      {error && !loading && <ErrorPane message={error} onRetry={reload} />}
      {season && !error && data && (
        <>
          {groups.length === 0 ? (
            <EmptyPane text={maps.length === 0 ? "暂无选图" : "没有符合筛选条件的选图"} />
          ) : (
            groups.map((group) => {
              const color = MOD_COLORS[group.mod] ?? "#666";
              const stats = groupStats(group.items);
              const statusStats = groupStatusStats(group.items);
              return (
                <section key={group.mod} className="mp-mod-section">
                  <div className="mp-mod-head">
                    <span
                      className="mp-mod-badge"
                      style={modBadgeStyle(MOD_COLORS[group.mod])}
                    >
                      {MOD_DISPLAY[group.mod] ?? group.mod}
                    </span>
                    <span className="xp-muted">{stats.count} 张图</span>
                    <span
                      className="mp-mod-summary"
                      tabIndex={0}
                      aria-label={`${MOD_DISPLAY[group.mod] ?? group.mod} 分组统计`}
                    >
                      <span>
                        ★ <b>{fmtNum(stats.avgStar)}</b>
                      </span>
                      <span>时长 {fmtNum(stats.avgLen, 0)}s</span>
                      <span>BPM {fmtNum(stats.avgBpm)}</span>
                      <span className="mp-t">T {stats.testing}</span>
                      <span className="mp-p">P {stats.pending}</span>
                      <span className="mp-status-pop" role="tooltip">
                        {statusStats.map((stat) => (
                          <span
                            key={stat.key}
                            className={`mp-status-col mp-status-col--${stat.key}`}
                          >
                            <strong>
                              {stat.label} · {stat.count} 张
                            </strong>
                            <span>★ {fmtNum(stat.avgStar)}</span>
                            <span>AR {fmtNum(stat.avgAr)}</span>
                            <span>CS {fmtNum(stat.avgCs)}</span>
                            <span>OD {fmtNum(stat.avgOd)}</span>
                            <span>HP {fmtNum(stat.avgHp)}</span>
                            <span>BPM {fmtNum(stat.avgBpm)}</span>
                            <span>时长 {fmtNum(stat.avgLen, 0)}s</span>
                            <span>MaxCombo {fmtNum(stat.avgMaxCombo, 0)}</span>
                          </span>
                        ))}
                      </span>
                    </span>
                  </div>
                  {view === "cards" ? (
                    <div className="mp-card-grid">
                      {group.items.map((map) => (
                        <AdminMapCard
                          key={map.id}
                          map={map}
                          comments={commentLists[map.id] ?? []}
                          selected={selectedIds.has(map.id)}
                          disabled={busy !== null}
                          added={map.id === addedId}
                          onToggleSelect={() => toggleSelect(map.id)}
                          onEdit={() => setEditing(map)}
                          onTogglePadding={() => void togglePadding(map)}
                          onToggleApproved={() => void toggleApproved(map)}
                          onComments={() => setCommentsMap(map)}
                          onDelete={() => {
                            setDeleteError(null);
                            setDeleteTarget(map);
                          }}
                        />
                      ))}
                    </div>
                  ) : (
                  <div className="admin-table-wrap">
                    <table className="xp-table admin-table mp-table">
                      <thead>
                        <tr>
                          <th className="mp-check-col" aria-label="选择" />
                          <th>MOD</th>
                          <th>BID</th>
                          <th>封面</th>
                          <th>歌曲</th>
                          <th>谱师</th>
                          <th>选图人</th>
                          <th className="xp-table__num">★</th>
                          <th className="xp-table__num">AR</th>
                          <th className="xp-table__num">CS</th>
                          <th className="xp-table__num">OD</th>
                          <th className="xp-table__num">HP</th>
                          <th className="xp-table__num">BPM</th>
                          <th className="xp-table__num">时长</th>
                          <th className="xp-table__num">MaxCombo</th>
                          <th>状态</th>
                          <th>备注</th>
                          <th>操作</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.items.map((map) => (
                          <tr
                            key={map.id}
                            data-map-id={map.id}
                            className={map.id === addedId ? "mp-row-new" : undefined}
                          >
                            <td className="mp-check-col">
                              {!map.approved && (
                                <input
                                  type="checkbox"
                                  checked={selectedIds.has(map.id)}
                                  disabled={busy !== null}
                                  onChange={() => toggleSelect(map.id)}
                                />
                              )}
                            </td>
                            <td className="mp-nowrap">
                              <div className="mp-mod-cell">
                                <span className="mp-mod-label-row">
                                  <ModIcon acronym={group.mod} size={18} />
                                  <span
                                    className="mp-mod-label"
                                    style={{ color: modTextOnPaper(color) }}
                                  >
                                    {modLabel(map)}
                                  </span>
                                </span>
                                <ModChips map={map} />
                              </div>
                            </td>
                            <td className="mp-nowrap">
                              <button
                                type="button"
                                className="mp-bid"
                                title="点击复制 BID"
                                onClick={() => copyBid(map)}
                              >
                                {map.beatmapId}
                            </button>
                          </td>
                          <td>
                            <MapCover map={map} />
                          </td>
                            <td className="mp-song">
                              <a
                                className="xp-link mp-song-title"
                                href={map.url || site.urls.osuBeatmap(map.beatmapId)}
                                target="_blank"
                                rel="noreferrer"
                              >
                                {[
                                  map.artist_unicode || map.artist,
                                  map.title_unicode || map.title,
                                ]
                                  .filter(Boolean)
                                  .join(" - ") || "未知曲目"}{" "}
                                <span>[{map.version}]</span>
                              </a>
                              <div className="mp-quicklinks">
                                <a
                                  className="mp-quicklink"
                                  href={map.url || site.urls.osuBeatmap(map.beatmapId)}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="打开 osu! beatmap 页面"
                                >
                                  osu!
                                </a>
                                <a
                                  className="mp-quicklink"
                                  href={site.urls.sayobot(map.beatmapsetId ?? map.beatmapId)}
                                  target="_blank"
                                  rel="noreferrer"
                                  title="Sayobot 下载谱面"
                                >
                                  Sayobot
                                </a>
                                <a
                                  className="mp-quicklink"
                                  href={`osu://b/${map.beatmapId}`}
                                  title={`osu!direct 打开（osu://b/${map.beatmapId}）`}
                                >
                                  osu!direct
                                </a>
                              </div>
                              {category === "all" && map.category && (
                                <div className="mp-song-meta">
                                  <span className="xp-badge mp-badge mp-badge--cat">
                                    {categoryLabel(map.category)}
                                  </span>
                                </div>
                              )}
                            </td>
                            <td>{map.creator ?? "-"}</td>
                            <td>
                              <span className="mp-selector">
                                <UserAvatar
                                  src={
                                    map.selectedByAvatar ||
                                    (map.selectedBy ? site.urls.osuAvatar(map.selectedBy) : null)
                                  }
                                  size={22}
                                  alt={map.selectedByUsername ?? ""}
                                />
                                <span
                                  className="mp-selector-name"
                                  title={map.selectedByUsername || map.selectedBy || ""}
                                >
                                  {map.selectedByUsername || map.selectedBy || "-"}
                                </span>
                              </span>
                            </td>
                            <td
                              className="xp-table__num mp-star"
                              style={{ color: starColor(map.starRating) }}
                            >
                              {fmtNum(map.starRating)}
                            </td>
                            <td className="xp-table__num">{fmtNum(map.ar)}</td>
                            <td className="xp-table__num">{fmtNum(map.cs)}</td>
                            <td className="xp-table__num">{fmtNum(map.od)}</td>
                            <td className="xp-table__num">{fmtNum(map.hp)}</td>
                            <td className="xp-table__num">{fmtNum(map.bpm)}</td>
                            <td className="xp-table__num">{fmtLength(map.totalLength)}</td>
                            <td className="xp-table__num">
                              {map.maxCombo != null ? map.maxCombo : "-"}
                            </td>
                            <td>
                              <div className="mp-badges">
                                {map.approved ? (
                                  <span className="xp-badge mp-badge mp-badge--approved">已审核</span>
                                ) : (
                                  <span className="xp-badge mp-badge mp-badge--pending">待审核</span>
                                )}
                                {map.padding && (
                                  <span className="xp-badge mp-badge mp-badge--testing">测图中</span>
                                )}
                                {map.isOrigin && (
                                  <span className="xp-badge mp-badge mp-badge--origin">原创</span>
                                )}
                                {map.isCustome && (
                                  <span className="xp-badge mp-badge mp-badge--custom">定制</span>
                                )}
                              </div>
                            </td>
                            <td>
                              <div className="mp-note-wrap">
                                <span className="mp-note" title={map.comment ?? ""}>
                                  {map.comment || "-"}
                                </span>
                                {(commentLists[map.id] ?? []).slice(0, 2).map((comment) => (
                                  <button
                                    key={comment.id}
                                    type="button"
                                    className="mp-comment-preview"
                                    title={`${comment.username}：${comment.comment}`}
                                    onClick={() => setCommentsMap(map)}
                                  >
                                    <strong>{comment.username}</strong>：{comment.comment}
                                  </button>
                                ))}
                                {(commentLists[map.id]?.length ?? 0) > 2 && (
                                  <span className="mp-comment-more">
                                    还有 {(commentLists[map.id]?.length ?? 0) - 2} 条…
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <div className="mp-row-actions">
                                <button
                                  type="button"
                                  className="xp-btn xp-btn--small"
                                  disabled={busy !== null}
                                  onClick={() => setEditing(map)}
                                >
                                  编辑
                                </button>
                                <button
                                  type="button"
                                  className="xp-btn xp-btn--small"
                                  disabled={busy !== null}
                                  onClick={() => void togglePadding(map)}
                                >
                                  {map.padding ? "取消测图" : "标为测图"}
                                </button>
                                <button
                                  type="button"
                                  className="xp-btn xp-btn--small"
                                  disabled={busy !== null}
                                  onClick={() => void toggleApproved(map)}
                                >
                                  {map.approved ? "取消通过" : "通过"}
                                </button>
                                <button
                                  type="button"
                                  className="xp-btn xp-btn--small"
                                  disabled={busy !== null}
                                  onClick={() => setCommentsMap(map)}
                                >
                                  {`评论${
                                    (commentCounts[map.id] ?? 0) > 0
                                      ? ` (${commentCounts[map.id]})`
                                      : ""
                                  }`}
                                </button>
                                <button
                                  type="button"
                                  className="xp-btn xp-btn--small"
                                  disabled={busy !== null}
                                  onClick={() => {
                                    setDeleteError(null);
                                    setDeleteTarget(map);
                                  }}
                                >
                                  删除
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  )}
                </section>
              );
            })
          )}
        </>
      )}

      {addOpen && (
        <AddMapDialog
          season={season}
          category={category}
          settings={settings}
          seasonOptions={seasons}
          maps={maps}
          onClose={() => setAddOpen(false)}
          onAdded={handleAdded}
        />
      )}
      {editing && (
        <EditMapDialog
          key={editing.id}
          map={editing}
          seasonOptions={seasons}
          onClose={() => setEditing(null)}
          onSaved={(text) => {
            setEditing(null);
            notify(text);
            reload();
          }}
        />
      )}
      {commentsMap && (
        <CommentsDialog
          map={commentsMap}
          onClose={() => setCommentsMap(null)}
          onChange={(mapId, comments) =>
            setCommentLists((prev) => ({ ...prev, [mapId]: comments }))
          }
        />
      )}
      {bulkOpen && (
        <BulkApproveDialog
          maps={selectedMaps}
          busy={bulkBusy}
          onClose={() => {
            if (!bulkBusy) setBulkOpen(false);
          }}
          onConfirm={() => void confirmBulk()}
        />
      )}
      {deleteTarget && (
        <DeleteMapDialog
          map={deleteTarget}
          busy={busy === `delete-${deleteTarget.id}`}
          error={deleteError}
          onClose={() => {
            if (busy !== null) return;
            setDeleteTarget(null);
            setDeleteError(null);
          }}
          onConfirm={() => void remove(deleteTarget)}
        />
      )}
    </div>
  );
}
