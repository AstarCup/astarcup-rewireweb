import { useEffect, useMemo, useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import ModChips from "@/components/mod/ModChips";
import ModIcon from "@/components/mod/ModIcon";
import { EmptyPane, ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import { fmtInt } from "@/lib/format";
import { groupMaps, starColor } from "@/lib/mappool";
import { MOD_COLORS, MOD_DISPLAY, modBadgeStyle } from "@/lib/mods";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import {
  CATEGORY_LABEL,
  CATEGORY_OPTIONS,
  STAGE_TO_CATEGORY,
  seasonLabel,
  seasonOptions,
  type MapSelection,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

function groupLabels(map: MapSelection) {
  const group = (map.modGroup || "NM").toUpperCase();
  const base = group.split("+")[0] || "NM";
  const pos = Number(map.modPosition ?? 0);
  return {
    group,
    base,
    color: MOD_COLORS[base] ?? "#6b7fb5",
    label: pos > 0 ? `${group}${pos}` : group,
    title: MOD_DISPLAY[base] ?? base,
  };
}

function fmtLength(seconds: number | null): string {
  if (seconds == null) return "-";
  const mm = Math.floor(seconds / 60);
  const ss = Math.floor(seconds % 60);
  return `${mm}:${String(ss).padStart(2, "0")}`;
}

function fmtStat(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "-";
  return String(Math.round(value * 10) / 10);
}

function MapCover({ map, href }: { map: MapSelection; href: string }) {
  const [failed, setFailed] = useState(false);
  const show = Boolean(map.coverUrl) && !failed;
  const category = map.category ? CATEGORY_LABEL[map.category] ?? map.category : null;
  return (
    <a
      className={`mappool-map__cover${show ? "" : " mappool-map__cover--fallback"}`}
      href={href}
      target="_blank"
      rel="noreferrer"
      title="在 osu! 查看谱面"
      aria-label={`在 osu! 查看 ${map.title} 的谱面`}
    >
      {show ? (
        <img
          src={map.coverUrl ?? ""}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        <XpIcon name="mappool" size={28} />
      )}
      {(map.isOrigin || map.isCustome) && (
        <span className="mappool-map__cover-flags">
          {map.isOrigin && <span className="mappool-tag mappool-tag--origin">原创</span>}
          {map.isCustome && <span className="mappool-tag mappool-tag--custom">定制</span>}
        </span>
      )}
      {category && (
        <span className="mappool-tag mappool-tag--category mappool-map__cover-category">
          {category}
        </span>
      )}
    </a>
  );
}

function MapRow({ map, unicode }: { map: MapSelection; unicode: boolean }) {
  const artist = unicode ? map.artist_unicode || map.artist || "" : map.artist || map.artist_unicode || "";
  const title = unicode ? map.title_unicode || map.title || "" : map.title || map.title_unicode || "";
  const url = map.url || site.urls.osuBeatmap(map.beatmapId);
  const sid = map.beatmapsetId ?? map.beatmapId;
  const label = groupLabels(map);
  const stars = map.starRating;
  const statCells: { label: string; value: string }[] = [];
  if (map.ar != null) statCells.push({ label: "AR", value: fmtStat(map.ar) });
  if (map.cs != null) statCells.push({ label: "CS", value: fmtStat(map.cs) });
  if (map.od != null) statCells.push({ label: "OD", value: fmtStat(map.od) });
  if (map.hp != null) statCells.push({ label: "HP", value: fmtStat(map.hp) });

  const minorStats: { label: string; value: string }[] = [
    { label: "星级", value: `★ ${stars != null ? stars.toFixed(2) : "-"}` },
  ];
  if (map.bpm != null) minorStats.push({ label: "BPM", value: String(Math.round(map.bpm)) });
  minorStats.push({ label: "时长", value: fmtLength(map.totalLength) });
  if (map.maxCombo != null) minorStats.push({ label: "连击", value: String(map.maxCombo) });
  if (map.moddedStats?.totalHitObjects != null) {
    minorStats.push({ label: "物件", value: fmtInt(map.moddedStats.totalHitObjects) });
  }

  return (
    <div className="mappool-map">
      <MapCover map={map} href={url} />
      <div className="mappool-map__main">
        <div className="mappool-map__title-row">
          <span
            className="mappool-map__mod"
            style={modBadgeStyle(label.color)}
            title={label.title}
          >
            <ModIcon acronym={label.base} size={13} tinted />
            <span>{label.label}</span>
          </span>
          <a
            className="mappool-map__title"
            href={url}
            target="_blank"
            rel="noreferrer"
          >
            <span className="mappool-map__name">
              {artist ? `${artist} - ` : ""}
              {title}
            </span>
            {map.version && (
              <span className="mappool-map__version"> [{map.version}]</span>
            )}
          </a>
        </div>
        <div className="mappool-map__stats-row">
          <div className="mappool-map__stats">
            {statCells.map((stat) => (
              <span key={stat.label} className="mappool-stat">
                <span className="mappool-stat__label">{stat.label}</span>
                <strong className="mappool-stat__value">
                  {stat.value}
                </strong>
              </span>
            ))}
          </div>
          <div className="mappool-map__meta">
            {minorStats.map((stat) => (
              <span key={stat.label} className="mappool-map__minor">
                <span className="mappool-map__key">{stat.label}</span>
                <span style={stat.label === "星级" ? { color: starColor(stars) } : undefined}>
                  {stat.value}
                </span>
              </span>
            ))}
          </div>
        </div>
        {Array.isArray(map.modRawJson) && map.modRawJson.length > 0 && (
          <div className="mappool-map__mods">
            <ModChips map={map} />
          </div>
        )}
        {(map.creator || map.selectedByUsername || map.selectedBy || map.comment) && (
          <div className="mappool-map__footer">
            {map.creator && (
              <span>
                <span className="mappool-map__key">谱师</span>
                <strong>{map.creator}</strong>
              </span>
            )}
            {(map.selectedByUsername || map.selectedBy) && (
              <span className="mappool-map__selector" title="选图人">
                <span className="mappool-map__key">选图人</span>
                <UserAvatar
                  src={
                    map.selectedByAvatar ||
                    (map.selectedBy ? site.urls.osuAvatar(map.selectedBy) : null)
                  }
                  size={16}
                  alt={map.selectedByUsername || map.selectedBy || "选图人"}
                />
                <strong>{map.selectedByUsername || map.selectedBy}</strong>
              </span>
            )}
            {map.comment && (
              <span className="mappool-map__comment" title={map.comment}>
                <span className="mappool-map__key">备注</span>
                {map.comment}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="mappool-map__links">
        <a href={url} target="_blank" rel="noreferrer">
          osu!
        </a>
        <a href={site.urls.sayobot(sid)} target="_blank" rel="noreferrer">
          下载
        </a>
      </div>
    </div>
  );
}

export default function MappoolApp() {
  const { settings, settingsLoaded } = useSystem();
  const [season, setSeason] = useState("");
  const [category, setCategory] = useState("");
  const [categoryTouched, setCategoryTouched] = useState(false);
  const [seasonTouched, setSeasonTouched] = useState(false);
  const [fallbackTried, setFallbackTried] = useState(false);
  const [unicode, setUnicode] = useState(() => {
    try {
      return window.localStorage.getItem("astarcup-retro:mappool-unicode") === "1";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem("astarcup-retro:mappool-unicode", unicode ? "1" : "0");
    } catch {
      // localStorage 不可用时忽略
    }
  }, [unicode]);

  const seasons = useMemo(() => {
    const list = seasonOptions(settings);
    const current = settings?.current_season;
    if (current && !list.some((s) => s.value.toLowerCase() === current.toLowerCase())) {
      list.push({ value: current, label: seasonLabel(settings, current) });
    }
    return list;
  }, [settings]);

  useEffect(() => {
    if (!settingsLoaded) return;
    setSeason((prev) => prev || settings?.current_season || seasons[seasons.length - 1]?.value || "");
    if (!categoryTouched) {
      const mapped = settings?.current_season_stage
        ? STAGE_TO_CATEGORY[settings.current_season_stage]
        : undefined;
      setCategory(mapped ?? "qualification");
    }
  }, [settingsLoaded, settings, seasons, categoryTouched]);

  const visible = String(settings?.mappool_visible ?? "true") !== "false";
  const path =
    visible && season && category
      ? `/api/map-selections?season=${encodeURIComponent(season)}&approved=true&category=${encodeURIComponent(category)}`
      : null;
  const { data, loading, error, reload } = useApi<MapSelection[]>(path);

  // 当前赛季（例如刚开始的 S2）还没有公开图池时，自动退到上一季有数据的图池。
  // 用户一旦手动切换赛季就不再自动跳转。
  useEffect(() => {
    if (!visible || seasonTouched || fallbackTried) return;
    if (loading || error || !data || data.length > 0) return;
    const index = seasons.findIndex((s) => s.value === season);
    if (index > 0) {
      setFallbackTried(true);
      setSeason(seasons[index - 1].value);
    }
  }, [visible, seasonTouched, fallbackTried, loading, error, data, seasons, season]);

  const maps = data ?? [];
  const groups = useMemo(() => groupMaps(maps), [maps]);

  return (
    <div className="app mappool-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="mappool" size={16} />
          图池
        </span>
        <span className="app-toolbar__spacer" />
        <label className="xp-field-inline">
          赛季：
          <select
            className="xp-select"
            value={season}
            onChange={(e) => {
              setSeasonTouched(true);
              setSeason(e.target.value);
            }}
            disabled={seasons.length === 0}
          >
            {seasons.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={`xp-btn xp-btn--small mappool-unicode${unicode ? " is-active" : ""}`}
          aria-pressed={unicode}
          title="切换显示谱面的原曲名"
          onClick={() => setUnicode((value) => !value)}
        >
          原曲名：{unicode ? "开" : "关"}
        </button>
        <button type="button" className="xp-btn xp-btn--small" onClick={reload} disabled={!path}>
          刷新
        </button>
      </div>
      <div className="players-tabs mappool-tabs">
        {CATEGORY_OPTIONS.map((c) => (
          <button
            key={c.value}
            type="button"
            className={`players-tab ${category === c.value ? "is-active" : ""}`}
            onClick={() => {
              setCategoryTouched(true);
              setCategory(c.value);
            }}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="app-scroll">
        {!visible && <EmptyPane text="图池尚未公开" />}
        {visible && loading && !data && <LoadingPane text="正在获取图池…" />}
        {visible && error && !loading && <ErrorPane message={error} onRetry={reload} />}
        {visible && !loading && !error && maps.length === 0 && <EmptyPane text="暂无图池" />}
        {visible && maps.length > 0 && (
          <div className="mappool-body">
            {groups.map((group) => {
              const base = group.mod;
              const color = MOD_COLORS[base] ?? "#6b7fb5";
              return (
                <section key={group.mod} className="mappool-group">
                  <div
                    className="mappool-group__head"
                    style={{ borderLeftColor: color }}
                  >
                    <span
                      className="mappool-group__mod"
                      style={modBadgeStyle(color)}
                      title={MOD_DISPLAY[base] ?? base}
                    >
                      <ModIcon acronym={base} size={15} tinted />
                      {group.mod}
                    </span>
                    <span className="mappool-group__name">
                      {MOD_DISPLAY[base] ?? base}
                    </span>
                    <span>{group.items.length} 张</span>
                  </div>
                  <div className="mappool-list">
                    {group.items.map((map) => (
                      <MapRow key={map.id} map={map} unicode={unicode} />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
