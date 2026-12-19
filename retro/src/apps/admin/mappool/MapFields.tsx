import type { RawMod } from "@/lib/types";
import ModGroupToggle from "./ModGroupToggle";
import ModPicker from "./ModPicker";
import ModPositionPicker from "./ModPositionPicker";
import {
  categoryOptionsFor,
  STAT_FIELDS,
  type MapFieldsValue,
  type MapType,
  type StatFieldDef,
} from "./helpers";

interface SharedProps {
  value: MapFieldsValue;
  onChange: (patch: Partial<MapFieldsValue>) => void;
}

/** 赛季 / 阶段 / 类型（添加弹窗在解析前展示） */
export function MapMetaFields({
  value,
  seasonOptions,
  onChange,
}: SharedProps & { seasonOptions: { value: string; label: string }[] }) {
  return (
    <>
      <label className="admin-field">
        <span>赛季</span>
        <select
          className="xp-select"
          value={value.season}
          onChange={(event) => onChange({ season: event.target.value })}
        >
          <option value="">选择赛季</option>
          {seasonOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span>阶段</span>
        <select
          className="xp-select"
          value={value.category}
          onChange={(event) => onChange({ category: event.target.value })}
        >
          <option value="">选择阶段</option>
          {categoryOptionsFor(value.category).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-field">
        <span>类型</span>
        <select
          className="xp-select"
          value={value.mapType}
          onChange={(event) => onChange({ mapType: event.target.value as MapType })}
        >
          <option value="normal">普通谱面</option>
          <option value="original">原创图</option>
          <option value="custom">定制图</option>
        </select>
      </label>
    </>
  );
}

/** MOD 组 / 位 / 详细参数 + 谱面属性 + 备注 */
export function MapModFields({
  value,
  onChange,
  onModGroupChange,
  onModRawChange,
  onRecalc,
  calcBusy = false,
  canRecalc = true,
  showApproved = false,
}: SharedProps & {
  onModGroupChange: (next: string) => void;
  onModRawChange: (mods: RawMod[]) => void;
  onRecalc: () => void;
  calcBusy?: boolean;
  canRecalc?: boolean;
  showApproved?: boolean;
}) {
  const changeStat = (field: StatFieldDef, raw: string) => {
    let next = raw;
    if (raw !== "") {
      const num = Number(raw);
      if (Number.isFinite(num)) {
        if (field.min !== undefined && num < field.min) next = String(field.min);
        if (field.max !== undefined && num > field.max) next = String(field.max);
      }
    }
    onChange({ stats: { ...value.stats, [field.key]: next } });
  };

  return (
    <>
      <div className="admin-field">
        <span>MOD 组</span>
        <ModGroupToggle
          value={value.modGroup}
          onChange={onModGroupChange}
          loading={calcBusy}
        />
      </div>
      <div className="admin-field">
        <span>MOD 位</span>
        <ModPositionPicker
          value={value.modPosition}
          onChange={(modPosition) => onChange({ modPosition })}
        />
      </div>
      <div className="admin-field admin-field--wide">
        <span>MOD 参数</span>
        <ModPicker value={value.modRawJson} onChange={onModRawChange} />
      </div>
      <div className="admin-field admin-field--wide">
        <div className="mp-stats-head">
          <span>谱面属性</span>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            onClick={onRecalc}
            disabled={calcBusy || !canRecalc}
          >
            {calcBusy ? "计算中…" : "重新计算"}
          </button>
        </div>
        <div className="mp-stat-grid">
          {STAT_FIELDS.map((field) => {
            const base = value.baseStats[field.key];
            const current = value.stats[field.key];
            return (
              <label key={field.key} className="mp-stat-field">
                <span className="mp-stat-label">
                  {field.label}
                  {base && base !== current && (
                    <span className="mp-stat-diff">
                      {base} → {current || "-"}
                    </span>
                  )}
                </span>
                <input
                  className="xp-input mp-stat-input"
                  aria-label={field.label}
                  type="number"
                  step={field.step}
                  min={field.min}
                  max={field.max}
                  value={current}
                  onChange={(event) => changeStat(field, event.target.value)}
                />
              </label>
            );
          })}
        </div>
      </div>
      <label className="admin-field admin-field--wide">
        <span>备注</span>
        <textarea
          className="mp-textarea"
          value={value.comment}
          placeholder="可选备注"
          onChange={(event) => onChange({ comment: event.target.value })}
        />
      </label>
      {showApproved && (
        <label className="admin-check mp-check">
          <input
            type="checkbox"
            checked={value.approved}
            onChange={(event) => onChange({ approved: event.target.checked })}
          />
          直接通过
        </label>
      )}
    </>
  );
}

/** 添加 / 编辑选图共用的完整字段 */
export default function MapFields({
  value,
  seasonOptions,
  onChange,
  onModGroupChange,
  onModRawChange,
  onRecalc,
  calcBusy = false,
  canRecalc = true,
  showApproved = false,
}: SharedProps & {
  seasonOptions: { value: string; label: string }[];
  onModGroupChange: (next: string) => void;
  onModRawChange: (mods: RawMod[]) => void;
  onRecalc: () => void;
  calcBusy?: boolean;
  canRecalc?: boolean;
  showApproved?: boolean;
}) {
  return (
    <div className="admin-form mp-form">
      <MapMetaFields value={value} seasonOptions={seasonOptions} onChange={onChange} />
      <MapModFields
        value={value}
        onChange={onChange}
        onModGroupChange={onModGroupChange}
        onModRawChange={onModRawChange}
        onRecalc={onRecalc}
        calcBusy={calcBusy}
        canRecalc={canRecalc}
        showApproved={showApproved}
      />
    </div>
  );
}
