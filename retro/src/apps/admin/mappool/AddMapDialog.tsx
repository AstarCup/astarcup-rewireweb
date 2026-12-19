import { useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { buildModRawJson } from "@/lib/mods";
import type {
  BeatmapInfo,
  MapSelection,
  ModStatsResult,
  RawMod,
  Settings,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { MapMetaFields, MapModFields } from "./MapFields";
import Modal from "./Modal";
import {
  duplicateInfo,
  emptyStatForm,
  fmtNum,
  statFormValues,
  toStatForm,
  type MapFieldsValue,
  type StatForm,
} from "./helpers";

type SourceMode = "url" | "custom";

function defaultCategory(category: string): string {
  return category === "all" ? "qualification" : category;
}

/** 自定图池的默认属性（与后端 fallback 值一致） */
function customDefaultStats(): StatForm {
  return {
    star: "5",
    ar: "9",
    cs: "4",
    od: "8",
    hp: "6",
    bpm: "180",
    length: "120",
    maxCombo: "1000",
  };
}

interface CustomFields {
  title: string;
  artist: string;
  version: string;
  creator: string;
  beatmapId: string;
  beatmapsetId: string;
  url: string;
  coverUrl: string;
}

const EMPTY_CUSTOM: CustomFields = {
  title: "",
  artist: "",
  version: "",
  creator: "",
  beatmapId: "",
  beatmapsetId: "",
  url: "",
  coverUrl: "",
};

function toOptionalNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

export default function AddMapDialog({
  season,
  category,
  settings,
  seasonOptions,
  maps,
  onClose,
  onAdded,
}: {
  season: string;
  category: string;
  settings: Settings | null;
  seasonOptions: { value: string; label: string }[];
  maps: MapSelection[];
  onClose: () => void;
  onAdded: (season: string, category: string, id?: number, message?: string) => void;
}) {
  const [source, setSource] = useState<SourceMode>("url");
  const [url, setUrl] = useState("");
  const [parseResults, setParseResults] = useState<BeatmapInfo[]>([]);
  const [pickedId, setPickedId] = useState("");
  const [parseBusy, setParseBusy] = useState(false);
  const [addBusy, setAddBusy] = useState(false);
  const [calcBusy, setCalcBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [custom, setCustom] = useState<CustomFields>(EMPTY_CUSTOM);
  const calcSeq = useRef(0);

  const [fields, setFields] = useState<MapFieldsValue>(() => ({
    season: season || seasonOptions[seasonOptions.length - 1]?.value || "",
    category: defaultCategory(category),
    modGroup: "NM",
    modPosition: "1",
    comment: "",
    mapType: "normal",
    stats: emptyStatForm(),
    baseStats: emptyStatForm(),
    modRawJson: buildModRawJson("NM"),
    approved: false,
  }));
  const fieldsRef = useRef(fields);
  fieldsRef.current = fields;

  const pickedInfo = useMemo(
    () => parseResults.find((item) => String(item.id) === pickedId) ?? null,
    [parseResults, pickedId],
  );

  // 重复检测覆盖当前赛季全部阶段，而不是只看当前面板的筛选阶段
  const seasonMapsReq = useApi<MapSelection[]>(
    fields.season
      ? `/api/map-selections?season=${encodeURIComponent(fields.season)}`
      : null,
  );
  const duplicatePool = seasonMapsReq.data ?? maps;
  const duplicate = useMemo(
    () => (pickedInfo ? duplicateInfo(pickedInfo, duplicatePool, settings) : null),
    [pickedInfo, duplicatePool, settings],
  );

  const recalc = async (info: BeatmapInfo, mods: RawMod[]) => {
    if (source !== "url") return;
    const seq = ++calcSeq.current;
    setCalcBusy(true);
    setError(null);
    const res = await api.post<ModStatsResult>("/api/beatmaps/mod-stats", {
      beatmap: info,
      mods,
    });
    if (seq !== calcSeq.current) return;
    setCalcBusy(false);
    if (res.ok) {
      setFields((prev) => ({ ...prev, stats: toStatForm(res.data.modStats) }));
    } else {
      setError(res.error.message);
    }
  };

  const initFromBeatmap = (info: BeatmapInfo, modGroup: string, mods: RawMod[]) => {
    const base = toStatForm(info);
    setFields((prev) => ({ ...prev, baseStats: base, stats: base }));
    // 解析前也可以先调整 MOD 参数；解析后按现有 MOD 与参数重算属性。
    if (mods.length > 0 && modGroup !== "LZ" && modGroup !== "TB") {
      void recalc(info, mods);
    }
  };

  const parseUrl = async () => {
    if (!url.trim() || parseBusy) return;
    setParseBusy(true);
    setError(null);
    const res = await api.post<BeatmapInfo[]>("/api/beatmaps/parse-url", { url: url.trim() });
    setParseBusy(false);
    if (res.ok) {
      setParseResults(res.data);
      const first = res.data[0];
      setPickedId(first ? String(first.id) : "");
      if (first) {
        const current = fieldsRef.current;
        initFromBeatmap(first, current.modGroup, current.modRawJson);
      }
    } else {
      setParseResults([]);
      setPickedId("");
      setError(res.error.message);
    }
  };

  const chooseDifficulty = (id: string) => {
    setPickedId(id);
    const info = parseResults.find((item) => String(item.id) === id);
    if (!info) return;
    const current = fieldsRef.current;
    initFromBeatmap(info, current.modGroup, current.modRawJson);
  };

  const handleModGroupChange = (next: string) => {
    const group = next.trim().toUpperCase() || "NM";
    const raw = buildModRawJson(group);
    setFields((prev) => ({ ...prev, modGroup: group, modRawJson: raw }));
    if (pickedInfo && source === "url" && group !== "LZ" && group !== "TB") {
      void recalc(pickedInfo, raw);
    }
  };

  const handleModRawChange = (raw: RawMod[]) => {
    setFields((prev) => ({ ...prev, modRawJson: raw }));
    if (pickedInfo && source === "url") void recalc(pickedInfo, raw);
  };

  const switchSource = (next: SourceMode) => {
    if (next === source) return;
    setSource(next);
    setError(null);
    if (next === "custom" && !Object.values(fieldsRef.current.stats).some((v) => v.trim() !== "")) {
      const stats = customDefaultStats();
      setFields((prev) => ({ ...prev, stats: { ...stats }, baseStats: { ...stats } }));
    }
  };

  const statsFilled = Object.values(fields.stats).some((value) => value.trim() !== "");
  const commonReady = !!fields.season && !!fields.category && statsFilled;
  const urlReady =
    source === "url" &&
    !!pickedInfo &&
    !!pickedInfo.id &&
    !!pickedInfo.title?.trim() &&
    !!pickedInfo.version?.trim() &&
    commonReady;
  const customReady =
    source === "custom" &&
    !!custom.title.trim() &&
    !!custom.artist.trim() &&
    !!custom.version.trim() &&
    !!custom.creator.trim() &&
    commonReady;
  const ready = urlReady || customReady;

  const submit = async () => {
    if (!ready) {
      setError(
        source === "custom"
          ? "请填写赛季、阶段、标题、艺术家、难度名、谱师与谱面属性"
          : "请先解析谱面并补全赛季、阶段与谱面属性",
      );
      return;
    }
    setAddBusy(true);
    setError(null);
    const posRaw = fields.modPosition.trim();
    const pos = posRaw === "" ? null : Number(posRaw);
    const common = {
      season: fields.season,
      category: fields.category,
      modGroup: fields.modGroup,
      modRawJson: fields.modRawJson,
      modPosition: pos !== null && Number.isFinite(pos) ? pos : null,
      comment: fields.comment.trim() || null,
      approved: fields.approved,
      isOrigin: fields.mapType === "original",
      isCustome: fields.mapType === "custom",
    };
    let payload: Record<string, unknown>;
    if (source === "custom") {
      payload = {
        ...common,
        isCustomPool: true,
        title: custom.title.trim(),
        artist: custom.artist.trim(),
        version: custom.version.trim(),
        creator: custom.creator.trim(),
        beatmapId: toOptionalNumber(custom.beatmapId),
        beatmapsetId: toOptionalNumber(custom.beatmapsetId),
        url: custom.url.trim() || undefined,
        coverUrl: custom.coverUrl.trim() || undefined,
        ...statFormValues(fields.stats, undefined),
      };
    } else {
      if (!pickedInfo) return;
      payload = {
        ...common,
        isCustomPool: false,
        url: pickedInfo.url ?? url.trim(),
        moddedStats: statFormValues(fields.stats, undefined),
      };
    }
    const res = await api.post<{ id?: number }>("/api/map-selections", payload);
    setAddBusy(false);
    if (res.ok) {
      onAdded(fields.season, fields.category, res.data?.id, res.message);
    } else {
      setError(res.error.message);
    }
  };

  const setCustomField = (key: keyof CustomFields, value: string) =>
    setCustom((prev) => ({ ...prev, [key]: value }));

  const meta = (
    <MapMetaFields
      value={fields}
      seasonOptions={seasonOptions}
      onChange={(patch) => setFields((prev) => ({ ...prev, ...patch }))}
    />
  );

  return (
    <Modal
      title="添加选图"
      subtitle={
        source === "url"
          ? "解析 osu! 谱面链接后登记到图池。"
          : "手动登记谱面信息。"
      }
      onClose={onClose}
      wide
      footer={
        <>
          <button type="button" className="xp-btn xp-btn--small" onClick={onClose}>
            取消
          </button>
          <button
            type="button"
            className="xp-btn xp-btn--small xp-btn--primary"
            onClick={() => void submit()}
            disabled={addBusy || !ready}
          >
            {addBusy ? "提交中…" : "添加"}
          </button>
        </>
      }
    >
      {error && <div className="admin-message admin-message--error">{error}</div>}
      <div className="admin-form mp-form">{meta}</div>

      <div className="mp-source-tabs" role="tablist" aria-label="添加方式">
        <button
          type="button"
          role="tab"
          aria-selected={source === "url"}
          className={`mp-source-tab${source === "url" ? " is-active" : ""}`}
          onClick={() => switchSource("url")}
        >
          osu! 谱面链接
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={source === "custom"}
          className={`mp-source-tab${source === "custom" ? " is-active" : ""}`}
          onClick={() => switchSource("custom")}
        >
          自定图池
        </button>
      </div>

      {source === "url" && (
        <>
          <div className="mp-urlrow">
            <input
              className="xp-input"
              placeholder="https://osu.ppy.sh/b/..."
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void parseUrl();
              }}
            />
            <button
              type="button"
              className="xp-btn xp-btn--small"
              onClick={() => void parseUrl()}
              disabled={parseBusy || !url.trim()}
            >
              {parseBusy ? "解析中…" : "解析"}
            </button>
          </div>
          {parseResults.length > 0 && (
            <label className="admin-field mp-parse-field">
              <span>选择难度（{parseResults.length} 个）</span>
              <select
                className="xp-select"
                value={pickedId}
                onChange={(event) => chooseDifficulty(event.target.value)}
              >
                {parseResults.map((item) => (
                  <option key={item.id} value={item.id}>
                    {[item.artist, item.title].filter(Boolean).join(" - ") || item.title} [
                    {item.version}] ★{fmtNum(item.star_rating)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {pickedInfo && (
            <>
              <div className="mp-preview">
                {pickedInfo.cover_url ? (
                  <img className="mp-preview-cover" src={pickedInfo.cover_url} alt="" />
                ) : (
                  <div className="mp-preview-cover mp-preview-cover--empty">无封面</div>
                )}
                <div className="mp-preview-info">
                  <div className="mp-preview-title">
                    {[pickedInfo.artist, pickedInfo.title].filter(Boolean).join(" - ") ||
                      "未知曲目"}{" "}
                    [{pickedInfo.version}]
                  </div>
                  <div className="xp-muted">
                    by {pickedInfo.creator ?? "-"} · ★{fmtNum(pickedInfo.star_rating)} · BID{" "}
                    {pickedInfo.id}
                  </div>
                  <div className="mp-preview-stats">
                    <span>AR {fmtNum(pickedInfo.ar)}</span>
                    <span>CS {fmtNum(pickedInfo.cs)}</span>
                    <span>OD {fmtNum(pickedInfo.od)}</span>
                    <span>HP {fmtNum(pickedInfo.hp)}</span>
                    <span>BPM {fmtNum(pickedInfo.bpm)}</span>
                    <span>时长 {fmtNum(pickedInfo.total_length, 0)}s</span>
                    <span>MaxCombo {fmtNum(pickedInfo.maxCombo, 0)}</span>
                  </div>
                </div>
              </div>
              {duplicate && <div className="mp-warning">⚠ 检测到重复选图：{duplicate}</div>}
            </>
          )}
        </>
      )}

      {source === "custom" && (
        <div className="admin-form mp-custom-form">
          <label className="admin-field">
            <span>标题 *</span>
            <input
              className="xp-input"
              value={custom.title}
              onChange={(event) => setCustomField("title", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>艺术家 *</span>
            <input
              className="xp-input"
              value={custom.artist}
              onChange={(event) => setCustomField("artist", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>难度名 *</span>
            <input
              className="xp-input"
              value={custom.version}
              onChange={(event) => setCustomField("version", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>谱师 *</span>
            <input
              className="xp-input"
              value={custom.creator}
              onChange={(event) => setCustomField("creator", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>BID（可选）</span>
            <input
              className="xp-input"
              type="number"
              value={custom.beatmapId}
              onChange={(event) => setCustomField("beatmapId", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>SID（可选）</span>
            <input
              className="xp-input"
              type="number"
              value={custom.beatmapsetId}
              onChange={(event) => setCustomField("beatmapsetId", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>谱面链接（可选）</span>
            <input
              className="xp-input"
              value={custom.url}
              placeholder="custom://pool/..."
              onChange={(event) => setCustomField("url", event.target.value)}
            />
          </label>
          <label className="admin-field">
            <span>封面链接（可选）</span>
            <input
              className="xp-input"
              value={custom.coverUrl}
              onChange={(event) => setCustomField("coverUrl", event.target.value)}
            />
          </label>
        </div>
      )}

      <div className="admin-form mp-form">
        <MapModFields
          value={fields}
          onChange={(patch) => setFields((prev) => ({ ...prev, ...patch }))}
          onModGroupChange={handleModGroupChange}
          onModRawChange={handleModRawChange}
          onRecalc={() => {
            if (pickedInfo) void recalc(pickedInfo, fields.modRawJson);
          }}
          calcBusy={calcBusy}
          canRecalc={source === "url" && !!pickedInfo}
          showApproved
        />
      </div>
    </Modal>
  );
}
