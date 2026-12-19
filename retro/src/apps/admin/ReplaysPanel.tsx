import { useEffect, useMemo, useState } from "react";
import { ErrorPane, LoadingPane } from "@/components/ui/AppBits";
import { api, fetchBlob, saveBlob } from "@/lib/api";
import { fmtLength, groupMaps, modFilterOptions, starColor, modLabel } from "@/lib/mappool";
import { MOD_COLORS, MOD_DISPLAY, modBadgeStyle, modBase } from "@/lib/mods";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import { CATEGORY_OPTIONS, seasonOptions, type MapSelection } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function ReplaysPanel() {
  const { user, settings, settingsLoaded } = useSystem();
  const seasons = useMemo(() => seasonOptions(settings), [settings]);
  const [season, setSeason] = useState("");
  const [category, setCategory] = useState("all");
  const [testingOnly, setTestingOnly] = useState(true);
  const [modFilter, setModFilter] = useState("全部");
  const [busy, setBusy] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);

  const notify = (text: string, isError = false) => {
    setMessage(text);
    setMessageError(isError);
  };

  useEffect(() => {
    if (!settingsLoaded) return;
    setSeason(
      (prev) => prev || settings?.current_season || seasons[seasons.length - 1]?.value || "",
    );
  }, [settingsLoaded, settings, seasons]);

  const maps = useApi<MapSelection[]>(
    season
      ? `/api/map-selections?season=${encodeURIComponent(season)}${
          category === "all" ? "" : `&category=${encodeURIComponent(category)}`
        }${testingOnly ? "&padding=true" : ""}`
      : null,
  );
  const uploaded = useApi<Record<string, string[]>>(
    season
      ? `/api/replays/uploaded?season=${encodeURIComponent(season)}&category=${encodeURIComponent(
          category === "all" ? "all" : category,
        )}`
      : null,
  );

  const list = useMemo(() => maps.data ?? [], [maps.data]);
  const uploadedMap = uploaded.data ?? {};
  const modOptions = useMemo(() => modFilterOptions(list, "display"), [list]);
  const filtered = useMemo(
    () => list.filter((map) => modFilter === "全部" || modBase(map) === modFilter),
    [list, modFilter],
  );
  const groups = useMemo(() => groupMaps(filtered), [filtered]);

  const categoryLabel = (value?: string | null) =>
    CATEGORY_OPTIONS.find((c) => c.value === value)?.label ?? value ?? "-";

  const keyOf = (map: MapSelection) => {
    const s = map.season || season;
    const c = map.category || (category === "all" ? "qualification" : category);
    return `${s}/${c}/${map.beatmapId}`;
  };

  const uploadedCountOf = (items: MapSelection[]) =>
    items.reduce(
      (count, map) => count + ((uploadedMap[keyOf(map)] ?? []).length > 0 ? 1 : 0),
      0,
    );
  const uploadedTotal = uploadedCountOf(filtered);
  const unuploadedTotal = filtered.length - uploadedTotal;

  const filenameOf = (map: MapSelection) => {
    if (!user) return "";
    const s = map.season || season;
    const c = map.category || (category === "all" ? "qualification" : category);
    const safeUsername = (user.username || "unknown").replace(/[^a-zA-Z0-9_-]/g, "_");
    return `${s}/${c}/${map.modGroup ?? "NM"}${map.modPosition ?? ""}_${map.beatmapId}_${user.osuId}_${safeUsername}.osr`;
  };

  const uploadFor = async (map: MapSelection, file: File) => {
    if (!user) return;
    if (!file.name.toLowerCase().endsWith(".osr")) {
      notify("请选择 .osr 文件", true);
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    fd.append("filename", filenameOf(map));
    setBusy(`upload-${map.id}`);
    setMessage(null);
    setMessageError(false);
    const res = await api.post<{ url: string }>("/api/replays", fd);
    setBusy(null);
    if (res.ok) {
      notify("已上传");
      uploaded.reload();
    } else {
      notify(res.error.message, true);
    }
  };

  const pickFile = (map: MapSelection) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".osr";
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) void uploadFor(map, file);
    };
    input.click();
  };

  const removeOwn = async (map: MapSelection) => {
    if (!user) return;
    setBusy(`delete-${map.id}`);
    setMessage(null);
    setMessageError(false);
    const res = await api.delete("/api/replays", {
      filename: filenameOf(map),
      userId: user.osuId,
    });
    setBusy(null);
    if (res.ok) {
      notify("已删除");
      uploaded.reload();
    } else {
      notify(res.error.message, true);
    }
  };

  const downloadAll = async () => {
    if (!season || downloading) return;
    setDownloading(true);
    setMessage(null);
    setMessageError(false);
    const res = await fetchBlob(
      `/api/replays/archive?season=${encodeURIComponent(season)}&category=${encodeURIComponent(
        category === "all" ? "all" : category,
      )}`,
    );
    setDownloading(false);
    if (res.ok) {
      saveBlob(res.data, `replays-${season}-${category}.zip`);
      notify("已开始下载");
    } else {
      notify(res.error.message, true);
    }
  };

  const refresh = () => {
    maps.reload();
    uploaded.reload();
  };

  if (maps.loading && !maps.data) return <LoadingPane text="正在获取图池…" />;
  if (maps.error && !maps.loading) return <ErrorPane message={maps.error} onRetry={maps.reload} />;

  return (
    <div className="admin-panel">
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
            onChange={(e) => {
              setSeason(e.target.value);
              setModFilter("全部");
            }}
          >
            {seasons.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <label className="xp-field-inline">
          阶段
          <select
            className="xp-select"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setModFilter("全部");
            }}
          >
            <option value="all">全部</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="xp-field-inline">
          MOD
          <select
            className="xp-select"
            value={modFilter}
            onChange={(e) => setModFilter(e.target.value)}
          >
            {modOptions.map((option) => (
              <option key={option.key} value={option.key}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="admin-check admin-replays-toggle">
          <input
            type="checkbox"
            checked={testingOnly}
            onChange={(e) => setTestingOnly(e.target.checked)}
          />
          仅测图中
        </label>
        <span className="xp-muted">
          {testingOnly ? `测图中 ${list.length} 张` : `共 ${list.length} 张`}
        </span>
        <span className="admin-toolbar__spacer" />
        <button
          type="button"
          className="xp-btn xp-btn--small"
          disabled={maps.loading || uploaded.loading}
          onClick={refresh}
        >
          {maps.loading || uploaded.loading ? "刷新中…" : "刷新"}
        </button>
        <button
          type="button"
          className="xp-btn xp-btn--small"
          disabled={downloading || !season}
          onClick={() => void downloadAll()}
        >
          {downloading ? "下载中…" : "下载全部"}
        </button>
      </div>
      <div className="admin-replay-coverage">
        {modFilter !== "全部" && (
          <span>MOD：{MOD_DISPLAY[modFilter] ?? modFilter}</span>
        )}
        <span>
          已上传 <strong>{uploadedTotal}</strong> / 共 <strong>{filtered.length}</strong> 张
        </span>
        <span className="admin-replay-coverage__pending">
          未上传 <strong>{unuploadedTotal}</strong>
        </span>
      </div>
      {uploaded.error && (
        <div className="admin-message admin-message--error">{uploaded.error}</div>
      )}
      {list.length === 0 ? (
        <div className="admin-empty admin-replay-empty">
          {testingOnly ? "暂无测图中的选图" : "暂无选图"}
        </div>
      ) : groups.length === 0 ? (
        <div className="admin-empty admin-replay-empty">当前 MOD 下没有选图</div>
      ) : (
        groups.map((group) => {
          const groupUploaded = uploadedCountOf(group.items);
          return (
            <section key={group.mod} className="admin-replay-group">
              <div className="admin-replay-group__head">
                <span
                  className="admin-replay-modbadge"
                  style={modBadgeStyle(MOD_COLORS[group.mod])}
                >
                  {MOD_DISPLAY[group.mod] ?? group.mod}
                </span>
                <span className="xp-muted">{group.items.length} 张</span>
                <span className="admin-replay-group__coverage">
                  已上传 {groupUploaded}/{group.items.length}
                </span>
              </div>
              <div className="admin-replay-grid">
                {group.items.map((map) => {
                const usernames = uploadedMap[keyOf(map)] ?? [];
                const isMine = !!user && usernames.includes(user.username);
                const song = [map.artist, map.title].filter(Boolean).join(" - ") || "未知曲目";
                return (
                  <article
                    key={map.id}
                    className={`admin-replay-card ${usernames.length > 0 ? "is-uploaded" : ""}`}
                  >
                    <div className="admin-replay-card__cover">
                      {map.coverUrl && (
                        <img
                          src={map.coverUrl}
                          alt=""
                          loading="lazy"
                          draggable={false}
                        />
                      )}
                      <span
                        className="admin-replay-card__mod"
                        style={modBadgeStyle(MOD_COLORS[modBase(map)])}
                      >
                        {modLabel(map)}
                      </span>
                      <span className="admin-replay-card__stage">
                        {categoryLabel(map.category)}
                      </span>
                    </div>
                    <div className="admin-replay-card__body">
                      <a
                        className="xp-link admin-replay-card__song"
                        href={map.url || site.urls.osuBeatmap(map.beatmapId)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {song}
                      </a>
                      <div className="admin-replay-card__line">
                        [{map.version}] by {map.creator || "-"}
                      </div>
                      <div className="admin-replay-card__stats">
                        <span style={{ color: starColor(map.starRating) }}>
                          ★ {map.starRating != null ? map.starRating.toFixed(2) : "-"}
                        </span>
                        <span>BID {map.beatmapId}</span>
                        <span>{fmtLength(map.totalLength)}</span>
                      </div>
                      <div className="admin-replay-card__uploaders">
                        {usernames.length === 0 ? (
                          <span className="xp-muted">还没人上传</span>
                        ) : (
                          usernames.map((username) => (
                            <span
                              key={username}
                              className={`admin-replay-badge ${
                                username === user?.username ? "is-me" : ""
                              }`}
                            >
                              {username}
                            </span>
                          ))
                        )}
                      </div>
                    </div>
                    <div className="admin-replay-card__actions">
                      <button
                        type="button"
                        className="xp-btn xp-btn--small"
                        disabled={busy !== null || !user}
                        onClick={() => pickFile(map)}
                      >
                        {busy === `upload-${map.id}` ? "上传中…" : "上传回放"}
                      </button>
                      {isMine && (
                        <button
                          type="button"
                          className="xp-btn xp-btn--small"
                          disabled={busy !== null}
                          onClick={() => void removeOwn(map)}
                        >
                          {busy === `delete-${map.id}` ? "删除中…" : "删除我的"}
                        </button>
                      )}
                    </div>
                  </article>
                );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
