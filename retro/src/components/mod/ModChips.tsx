import modsEntries from "@/data/OsuModsEntries.json";
import type { MapSelection } from "@/lib/types";
import ModIcon from "./ModIcon";

interface ModSettingDef {
  Name: string;
  Label?: string;
  Default?: unknown;
}

interface ModDef {
  Acronym: string;
  Name: string;
  Description?: string;
  Settings?: ModSettingDef[] | null;
}

const BY_ACRONYM = new Map(
  (modsEntries as unknown as ModDef[]).map((mod) => [mod.Acronym.toUpperCase(), mod]),
);

const GROUP_SKIP = new Set(["NM", "TB", "FM", "LZ"]);

const DA_SHORT: Record<string, string> = {
  circle_size: "cs",
  approach_rate: "ar",
  overall_difficulty: "od",
  drain_rate: "hp",
  extended_limits: "el",
};

function isModified(value: unknown, def: unknown): boolean {
  if (value === null || value === undefined || value === "" || value === false) return false;
  if (typeof value === "number" && typeof def === "number") {
    return Math.abs(value - def) > 1e-6;
  }
  return value !== def;
}

function showValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** 只展示额外 mod 或被修改的参数；默认组 mod 由 modLabel 展示。 */
export default function ModChips({
  map,
  className,
}: {
  map: MapSelection;
  className?: string;
}) {
  const raw = map.modRawJson;
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const groupMods = new Set(
    (map.modGroup ?? "")
      .toUpperCase()
      .split("+")
      .map((token) => token.trim())
      .filter((token) => token && !GROUP_SKIP.has(token)),
  );

  const chips = raw.flatMap((mod, index) => {
    const acronym = (mod.acronym ?? "").toUpperCase();
    if (!acronym) return [];
    const def = BY_ACRONYM.get(acronym);
    const settingsDef = def?.Settings ?? [];
    const modified = Object.entries(mod.settings ?? {}).filter(([name, value]) => {
      const setting = settingsDef.find((item) => item.Name === name);
      return isModified(value, setting?.Default);
    });
    if (modified.length === 0 && groupMods.has(acronym)) return [];
    const isDA = acronym === "DA";
    const values = modified.map(([name, value]) =>
      isDA ? `${DA_SHORT[name] ?? name}${showValue(value)}` : showValue(value),
    );
    const detail = modified.map(([name, value]) => {
      const setting = settingsDef.find((item) => item.Name === name);
      return `${setting?.Label ?? name}: ${showValue(value)}`;
    });
    return [
      {
        key: `${acronym}-${index}`,
        acronym,
        values: values.join(isDA ? " " : ","),
        title: [
          def?.Name ? `${acronym} · ${def.Name}` : acronym,
          def?.Description,
          ...detail,
        ]
          .filter(Boolean)
          .join("\n"),
      },
    ];
  });

  if (chips.length === 0) return null;
  return (
    <span className={className ? `mp-modchips ${className}` : "mp-modchips"}>
      {chips.map((chip) => (
        <span key={chip.key} className="mp-modchip" title={chip.title}>
          <ModIcon acronym={chip.acronym} size={14} />
          {chip.acronym}
          {chip.values ? `(${chip.values})` : ""}
        </span>
      ))}
    </span>
  );
}
