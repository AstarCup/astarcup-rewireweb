import { cn } from "@/lib/utils";

/** 数值格（卡片视图 / 预览面板共用） */
export function MapStatCell({
  label,
  value,
  color,
  bold = false,
  tint,
}: {
  label: string;
  value: string;
  color?: string;
  bold?: boolean;
  tint?: string;
}) {
  return (
    <div
      className="rounded-lg bg-(--pc-paper) px-2 py-1.5"
      style={tint ? { backgroundColor: `color-mix(in srgb, ${tint} 10%, transparent)` } : undefined}
    >
      <p
        className={cn("text-left text-[10px] leading-none text-(--pc-faint)", bold && "font-bold")}
      >
        {label}
      </p>
      <p
        className="mt-1 truncate text-right font-sans text-sm font-bold leading-none"
        style={{ color: color ?? "var(--pc-ink)" }}
      >
        {value}
      </p>
    </div>
  );
}
