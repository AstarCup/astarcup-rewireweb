import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { buildModRawJson } from "@/lib/mods";
import type { MapSelection, ModStatsResult, RawMod } from "@/lib/types";
import MapFields from "./MapFields";
import Modal from "./Modal";
import {
  mapTypeOf,
  statFormValues,
  toStatForm,
  type MapFieldsValue,
} from "./helpers";

export default function EditMapDialog({
  map,
  seasonOptions,
  onClose,
  onSaved,
}: {
  map: MapSelection;
  seasonOptions: { value: string; label: string }[];
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [fields, setFields] = useState<MapFieldsValue>(() => {
    const initialStats = toStatForm(map);
    return {
      season: map.season ?? "",
      category: map.category ?? "",
      modGroup: (map.modGroup ?? "NM").toUpperCase(),
      modPosition: map.modPosition != null ? String(map.modPosition) : "",
      comment: map.comment ?? "",
      mapType: mapTypeOf(map),
      stats: initialStats,
      baseStats: initialStats,
      modRawJson: map.modRawJson ?? buildModRawJson(map.modGroup ?? "NM"),
      approved: map.approved,
    };
  });
  const [saveBusy, setSaveBusy] = useState(false);
  const [calcBusy, setCalcBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const calcSeq = useRef(0);

  const recalc = async (mods: RawMod[]) => {
    const seq = ++calcSeq.current;
    setCalcBusy(true);
    setError(null);
    const beatmap = {
      id: map.beatmapId,
      beatmapsetId: map.beatmapsetId,
      title: map.title,
      artist: map.artist,
      creator: map.creator,
      version: map.version,
      starRating: map.starRating,
      bpm: map.bpm,
      totalLength: map.totalLength,
      maxCombo: map.maxCombo,
      ar: map.ar,
      cs: map.cs,
      od: map.od,
      hp: map.hp,
    };
    const res = await api.post<ModStatsResult>("/api/beatmaps/mod-stats", { beatmap, mods });
    if (seq !== calcSeq.current) return;
    setCalcBusy(false);
    if (res.ok) {
      setFields((prev) => ({ ...prev, stats: toStatForm(res.data.modStats) }));
    } else {
      setError(res.error.message);
    }
  };

  const handleModGroupChange = (next: string) => {
    const group = next.trim().toUpperCase() || "NM";
    const raw = buildModRawJson(group);
    setFields((prev) => ({ ...prev, modGroup: group, modRawJson: raw }));
    if (group !== "LZ" && group !== "TB") void recalc(raw);
  };

  const handleModRawChange = (raw: RawMod[]) => {
    setFields((prev) => ({ ...prev, modRawJson: raw }));
    void recalc(raw);
  };

  const save = async () => {
    setSaveBusy(true);
    setError(null);
    const body: Record<string, unknown> = { ...statFormValues(fields.stats, null) };

    if (fields.season !== (map.season ?? "")) body.season = fields.season || null;
    if (fields.category !== (map.category ?? "")) body.category = fields.category || null;
    body.modGroup = fields.modGroup;
    body.modRawJson = fields.modRawJson;

    const originalPos = map.modPosition != null ? String(map.modPosition) : "";
    const posRaw = fields.modPosition.trim();
    if (posRaw !== originalPos) {
      const pos = posRaw === "" ? null : Number(posRaw);
      body.modPosition = pos !== null && Number.isFinite(pos) ? pos : null;
    }
    if (fields.comment !== (map.comment ?? "")) body.comment = fields.comment.trim() || null;

    const originalType = mapTypeOf(map);
    if (fields.mapType !== originalType) {
      body.isCustome = fields.mapType === "custom";
      body.isOrigin = fields.mapType === "original";
    }

    const res = await api.patch(`/api/map-selections/${map.id}`, body);
    setSaveBusy(false);
    if (res.ok) {
      onSaved("已更新选图");
    } else {
      setError(res.error.message);
    }
  };

  return (
    <Modal
      title="编辑选图"
      subtitle={`${[map.artist, map.title].filter(Boolean).join(" - ")} [${map.version}]`}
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
            onClick={() => void save()}
            disabled={saveBusy}
          >
            {saveBusy ? "保存中…" : "保存"}
          </button>
        </>
      }
    >
      {error && <div className="admin-message admin-message--error">{error}</div>}
      <MapFields
        value={fields}
        seasonOptions={seasonOptions}
        onChange={(patch) => setFields((prev) => ({ ...prev, ...patch }))}
        onModGroupChange={handleModGroupChange}
        onModRawChange={handleModRawChange}
        onRecalc={() => void recalc(fields.modRawJson)}
        calcBusy={calcBusy}
      />
    </Modal>
  );
}
