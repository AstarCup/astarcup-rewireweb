import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { MOD_COLORS, modFg } from "@/lib/mods";

/** 主 MOD 选项（选图时用这套，不含 FM） */
const MOD_OPTIONS = ["NM", "HD", "HR", "DT", "LZ", "TB"] as const;

/** 主 MOD 单选按钮组：每个按钮用对应 MOD 配色，选中态为实色，未选中为底色描边。 */
export default function ModToggle({
  value,
  onChange,
  loading = false,
}: {
  value: string;
  onChange: (value: string) => void;
  /** 自动重算中：在按钮组中间显示转圈 */
  loading?: boolean;
}) {
  return (
    <div className="relative flex min-w-0 w-full items-center gap-1 rounded-xl border-2 border-(--pc-border) bg-(--pc-white) p-1">
      {loading && (
        <span
          className="absolute inset-0 z-10 grid place-items-center rounded-xl bg-(--pc-white)/80"
          aria-label="计算中"
        >
          <Loader2 className="h-4 w-4 animate-spin text-pc-primary" />
        </span>
      )}
      {MOD_OPTIONS.map((m) => {
        const color = MOD_COLORS[m] ?? "#666";
        const active = value === m;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onChange(m)}
            title={m}
            className={cn(
              "min-w-0 flex-1 rounded-lg px-1 py-1.5 text-xs font-bold transition-colors",
              active
                ? "shadow-[2px_2px_0px_rgba(0,0,0,0.08)]"
                : "border-2 border-(--pc-border) text-(--pc-slate) hover:text-(--pc-ink)",
            )}
            style={active ? { backgroundColor: color, color: modFg(color) } : undefined}
          >
            {m}
          </button>
        );
      })}
    </div>
  );
}
