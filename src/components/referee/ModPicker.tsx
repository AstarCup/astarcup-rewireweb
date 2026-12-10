/**
 * mod 选择器：已选 mod 列表（可调参数）+「添加 mod」弹出选择。
 * mod 种类与参数定义来自 src/data/OsuModsEntries.json，图标为 osu! 官方 mod 图标。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { RefMod } from "@/lib/ref";
import { cn } from "@/lib/utils";
import { Plus, Search, X } from "lucide-react";
import { ModBadge } from "@/components/referee/ModBadge";
import { MODS, MOD_BY_ACRONYM, ModIcon, type OsuModEntry } from "@/components/referee/ModIcon";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// 保持原有 `import { ModIcon } from "@/components/referee/ModPicker"` 调用方式
export { ModIcon } from "@/components/referee/ModIcon";

const GROUP_ORDER = [
  "DifficultyReduction",
  "DifficultyIncrease",
  "Conversion",
  "Automation",
  "Fun",
  "System",
];

const GROUP_LABEL: Record<string, string> = {
  DifficultyReduction: "减难",
  DifficultyIncrease: "增难",
  Conversion: "转换",
  Automation: "自动",
  Fun: "娱乐",
  System: "系统",
};

function defaultSettings(entry: OsuModEntry): Record<string, unknown> | undefined {
  const settings = entry.Settings ?? [];
  if (settings.length === 0) return undefined;
  return Object.fromEntries(settings.map((s) => [s.Name, s.Default]));
}

interface ModPickerProps {
  value: RefMod[];
  onChange: (mods: RefMod[]) => void;
}

/** 已选 mod 列表 + 内联展开的 mod 点选面板（不能用 Popover：模态 Dialog 的滚动锁会拦掉弹层滚轮） */
export default function ModPicker({ value, onChange }: ModPickerProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // 点「添加 mod」后焦点直接落在搜索框
  useEffect(() => {
    if (searchOpen) inputRef.current?.focus();
  }, [searchOpen]);

  // 按缩写 / 名称 / 类型过滤，缩写完全匹配排第一
  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return MODS;
    return MODS.filter(
      (m) =>
        m.Acronym.toLowerCase().includes(q) ||
        m.Name.toLowerCase().includes(q) ||
        m.Type.toLowerCase().includes(q),
    ).sort((a, b) => {
      const ae = a.Acronym.toLowerCase() === q ? 0 : 1;
      const be = b.Acronym.toLowerCase() === q ? 0 : 1;
      return ae - be;
    });
  }, [search]);

  const addMod = (acronym: string) => {
    if (value.some((m) => m.acronym === acronym)) return;
    const entry = MOD_BY_ACRONYM.get(acronym);
    if (!entry) return;
    const settings = defaultSettings(entry);
    onChange([...value, settings ? { acronym, settings } : { acronym }]);
    // 确认后重置搜索并收起选择面板
    closeSearch();
  };

  const toggleMod = (acronym: string) => {
    if (value.some((m) => m.acronym === acronym)) {
      onChange(value.filter((m) => m.acronym !== acronym));
      return;
    }
    addMod(acronym);
  };

  /** 回车：把当前匹配的第一个未添加 mod 加进去，随后重置并收起面板 */
  const pickSearchResult = () => {
    const first = searchResults.find((m) => !value.some((v) => v.acronym === m.Acronym));
    if (first) addMod(first.Acronym);
    else closeSearch();
  };

  const openSearch = () => {
    setSearch("");
    setAddOpen(true);
    setSearchOpen(true);
  };

  const closeSearch = () => {
    setSearchOpen(false);
    setSearch("");
    setAddOpen(false);
  };

  const setSetting = (acronym: string, name: string, v: unknown) => {
    onChange(
      value.map((m) =>
        m.acronym === acronym ? { ...m, settings: { ...(m.settings ?? {}), [name]: v } } : m,
      ),
    );
  };

  const removeMod = (acronym: string) => {
    onChange(value.filter((m) => m.acronym !== acronym));
  };

  return (
    <div className="grid gap-1.5">
      {/* 已选 mod 列表 */}
      {value.map((mod) => {
        const entry = MOD_BY_ACRONYM.get(mod.acronym);
        const settings = entry?.Settings ?? [];
        return (
          <div
            key={mod.acronym}
            className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-(--pc-border) bg-(--pc-white) px-2 py-1.5"
          >
            <ModBadge acronym={mod.acronym} />
            {entry && (
              <span className="max-w-32 truncate text-[10px] text-(--pc-faint)">{entry.Name}</span>
            )}
            {settings.map((s) => {
              const cur = mod.settings?.[s.Name] ?? s.Default;
              return (
                <label
                  key={s.Name}
                  className="flex items-center gap-1 text-[10px] text-(--pc-slate)"
                  title={s.Description}
                >
                  <span>{s.Label}</span>
                  {s.Type === "boolean" ? (
                    <Checkbox
                      checked={!!cur}
                      onCheckedChange={(v) => setSetting(mod.acronym, s.Name, !!v)}
                    />
                  ) : s.Type === "enum" ? (
                    <Select
                      value={String(cur)}
                      onValueChange={(v) => setSetting(mod.acronym, s.Name, v)}
                    >
                      <SelectTrigger className="h-7 w-28 text-[10px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(s.EnumValues ?? []).map((ev) => (
                          <SelectItem key={ev} value={ev}>
                            {ev}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input
                      type="number"
                      className="h-7 w-20 text-[10px]"
                      value={Number(cur)}
                      step={s.IsInteger ? 1 : Math.pow(10, -(s.DefaultPrecision ?? 2))}
                      onChange={(e) => setSetting(mod.acronym, s.Name, Number(e.target.value))}
                    />
                  )}
                </label>
              );
            })}
            <button
              type="button"
              className="ml-auto text-(--pc-faint) hover:text-pc-primary"
              onClick={() => removeMod(mod.acronym)}
              title={`移除 ${mod.acronym}`}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}

      {/* 添加 mod：点击后原位变成搜索框，回车直接选中首个匹配结果 */}
      {searchOpen ? (
        <div className="flex items-center gap-1.5 rounded-xl border-2 border-pc-primary bg-(--pc-white) px-2.5 shadow-[2px_2px_0px_rgba(0,0,0,0.08)]">
          <Search className="h-3.5 w-3.5 shrink-0 text-pc-primary" />
          <input
            ref={inputRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                pickSearchResult();
              } else if (e.key === "Escape") {
                closeSearch();
              }
            }}
            placeholder="搜索 mod（缩写 / 名称），回车添加…"
            className="h-9 min-w-0 flex-1 border-0 bg-transparent text-xs font-bold text-(--pc-ink) outline-none placeholder:text-(--pc-faint)"
          />
          <button
            type="button"
            onClick={closeSearch}
            title="关闭搜索"
            className="shrink-0 text-(--pc-faint) hover:text-pc-primary"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <Button variant="outline" size="sm" className="justify-start" onClick={openSearch}>
          <Plus className="h-3.5 w-3.5" /> 添加 mod
        </Button>
      )}
      {addOpen && (
        <div className="grid max-h-64 gap-2 overflow-y-auto rounded-lg border-2 border-(--pc-border) bg-(--pc-paper) p-2">
          {searchResults.length === 0 && (
            <p className="text-[11px] text-(--pc-faint)">没有匹配的 mod</p>
          )}
          {GROUP_ORDER.map((group) => {
            const mods = searchResults.filter((m) => m.Type === group);
            if (mods.length === 0) return null;
            return (
              <div key={group} className="grid gap-1">
                <p className="text-[10px] font-bold text-(--pc-faint)">
                  {GROUP_LABEL[group] ?? group}
                </p>
                <div className="flex flex-wrap gap-1">
                  {mods.map((m) => {
                    const on = value.some((v) => v.acronym === m.Acronym);
                    return (
                      <button
                        key={m.Acronym}
                        type="button"
                        title={`${m.Name} — ${m.Description}`}
                        onClick={() => toggleMod(m.Acronym)}
                        className={cn(
                          "flex items-center gap-1 rounded-lg border-2 px-1.5 py-0.5 text-[11px] font-bold transition-colors",
                          on
                            ? "border-pc-primary bg-pc-primary text-pc-cream"
                            : "border-(--pc-border) bg-(--pc-white) text-(--pc-ink) hover:border-pc-primary/50",
                        )}
                      >
                        <ModIcon acronym={m.Acronym} className="h-3 w-auto" onColor={on} />
                        {m.Acronym}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
