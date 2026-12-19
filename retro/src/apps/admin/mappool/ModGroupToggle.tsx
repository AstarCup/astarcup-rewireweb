import { MOD_COLORS, modFg } from "@/lib/mods";

/** 与旧后台一致的 MOD 组：NM / HD / HR / DT / LZ / TB（不提供组合 Mod） */
const MOD_GROUP_OPTIONS = ["NM", "HD", "HR", "DT", "LZ", "TB"] as const;

export default function ModGroupToggle({
  value,
  onChange,
  loading = false,
}: {
  value: string;
  onChange: (value: string) => void;
  loading?: boolean;
}) {
  const current = (value || "NM").toUpperCase();
  return (
    <div className="mp-modgroup" role="group" aria-label="MOD 组">
      {MOD_GROUP_OPTIONS.map((mod) => {
        const color = MOD_COLORS[mod] ?? "#6b7fb5";
        const active = current === mod;
        return (
          <button
            key={mod}
            type="button"
            title={mod}
            aria-pressed={active}
            className={`mp-modgroup__btn${active ? " is-active" : ""}`}
            style={active ? { backgroundColor: color, color: modFg(color) } : undefined}
            onClick={() => onChange(mod)}
          >
            {mod}
          </button>
        );
      })}
      {loading && <span className="mp-modgroup__loading">重算中…</span>}
    </div>
  );
}
