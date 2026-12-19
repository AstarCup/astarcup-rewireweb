import { useMemo, useState } from "react";
import {
  MOD_BY_ACRONYM,
  MOD_GROUP_LABEL,
  MOD_GROUP_ORDER,
  MODS,
  defaultModSettings,
  type OsuModSetting,
} from "@/lib/modMeta";
import type { RawMod } from "@/lib/types";
import ModIcon from "@/components/mod/ModIcon";

function currentSetting(mod: RawMod, setting: OsuModSetting): unknown {
  return mod.settings?.[setting.Name] ?? setting.Default;
}

/** MOD 组 / 自定义参数编辑：参数为空表示使用游戏默认值。 */
export default function ModPicker({
  value,
  onChange,
}: {
  value: RawMod[];
  onChange: (mods: RawMod[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return MODS;
    return MODS.filter(
      (mod) =>
        mod.Acronym.toLowerCase().includes(q) ||
        mod.Name.toLowerCase().includes(q) ||
        mod.Type.toLowerCase().includes(q),
    );
  }, [search]);

  const addMod = (acronym: string) => {
    const key = acronym.toUpperCase();
    if (value.some((mod) => mod.acronym.toUpperCase() === key)) return;
    const entry = MOD_BY_ACRONYM.get(key);
    if (!entry) return;
    const settings = defaultModSettings(entry);
    onChange([...value, settings ? { acronym: key, settings } : { acronym: key }]);
  };

  const removeMod = (acronym: string) => {
    const key = acronym.toUpperCase();
    onChange(value.filter((mod) => mod.acronym.toUpperCase() !== key));
  };

  const toggleMod = (acronym: string) => {
    const key = acronym.toUpperCase();
    if (value.some((mod) => mod.acronym.toUpperCase() === key)) removeMod(key);
    else addMod(key);
  };

  const setSetting = (acronym: string, setting: OsuModSetting, next: unknown) => {
    onChange(
      value.map((mod) => {
        if (mod.acronym.toUpperCase() !== acronym.toUpperCase()) return mod;
        const settings = { ...(mod.settings ?? {}) };
        if (next === undefined) delete settings[setting.Name];
        else settings[setting.Name] = next;
        return { ...mod, settings };
      }),
    );
  };

  const hasMod = (acronym: string) =>
    value.some((mod) => mod.acronym.toUpperCase() === acronym.toUpperCase());

  return (
    <div className="mp-modpicker">
      {value.length === 0 && <span className="xp-muted">无附加 MOD</span>}
      {value.map((mod) => {
        const acronym = mod.acronym.toUpperCase();
        const entry = MOD_BY_ACRONYM.get(acronym);
        const settings = entry?.Settings ?? [];
        return (
          <div key={acronym} className="mp-mod-row">
            <div className="mp-mod-row__head">
              <span className="mp-mod-name">
                <ModIcon acronym={acronym} size={20} />
                <strong>{acronym}</strong>
                {entry && <span className="xp-muted">{entry.Name}</span>}
              </span>
              <button
                type="button"
                className="mp-mod-remove"
                title={`移除 ${acronym}`}
                onClick={() => removeMod(acronym)}
              >
                移除
              </button>
            </div>
            {settings.length > 0 && (
              <div className="mp-mod-settings">
                {settings.map((setting) => {
                  const current = currentSetting(mod, setting);
                  if (setting.Type === "boolean") {
                    return (
                      <label
                        key={setting.Name}
                        className="mp-mod-setting mp-mod-setting--check"
                        title={setting.Description}
                      >
                        <input
                          type="checkbox"
                          checked={!!current}
                          onChange={(event) =>
                            setSetting(acronym, setting, event.target.checked)
                          }
                        />
                        <span>{setting.Label}</span>
                      </label>
                    );
                  }
                  if (setting.Type === "enum") {
                    return (
                      <label
                        key={setting.Name}
                        className="mp-mod-setting"
                        title={setting.Description}
                      >
                        <span>{setting.Label}</span>
                        <select
                          className="xp-select"
                          value={String(current ?? "")}
                          onChange={(event) =>
                            setSetting(acronym, setting, event.target.value)
                          }
                        >
                          {(setting.EnumValues ?? []).map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  }
                  return (
                    <label
                      key={setting.Name}
                      className="mp-mod-setting"
                      title={setting.Description}
                    >
                      <span>{setting.Label}</span>
                      <input
                        className="xp-input"
                        type="number"
                        step={setting.IsInteger ? 1 : 0.01}
                        value={current == null ? "" : String(current)}
                        placeholder="默认"
                        onChange={(event) => {
                          const raw = event.target.value;
                          if (raw === "") {
                            setSetting(acronym, setting, undefined);
                          } else {
                            const num = Number(raw);
                            if (Number.isFinite(num)) {
                              setSetting(acronym, setting, num);
                            }
                          }
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      <div className="mp-mod-add">
        <button
          type="button"
          className="xp-btn xp-btn--small"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "收起 MOD 列表" : "＋ 添加 / 调整 MOD"}
        </button>
        {open && (
          <div className="mp-mod-panel">
            <input
              className="xp-input mp-mod-search"
              placeholder="搜索 MOD 缩写 / 名称…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <div className="mp-mod-list">
              {results.length === 0 && <div className="xp-muted">没有匹配的 MOD</div>}
              {MOD_GROUP_ORDER.map((group) => {
                const items = results.filter((mod) => mod.Type === group);
                if (items.length === 0) return null;
                return (
                  <div key={group} className="mp-mod-group">
                    <div className="mp-mod-group__label">
                      {MOD_GROUP_LABEL[group] ?? group}
                    </div>
                    <div className="mp-mod-group__items">
                      {items.map((mod) => {
                        const added = hasMod(mod.Acronym);
                        return (
                          <button
                            key={mod.Acronym}
                            type="button"
                            title={`${mod.Name} — ${mod.Description}`}
                            className={`mp-mod-option${added ? " is-added" : ""}`}
                            onClick={() => toggleMod(mod.Acronym)}
                          >
                            <ModIcon acronym={mod.Acronym} size={16} />
                            {mod.Acronym}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
