import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

/** 名字上方的小纸签：展示玩家名里的 [战队] 前缀，不占名字行高度 */
export default function ClanBadge({
  tag,
  accent = "var(--pc-teal)",
  className,
}: {
  tag: string;
  accent?: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-[4px_4px_10px_4px] border-2 border-(--pc-border) bg-(--pc-white) px-2 py-0.5 text-[10px] leading-none font-black tracking-[0.12em] whitespace-nowrap text-(--pc-ink) uppercase shadow-[2px_2px_0_rgba(0,0,0,0.14)]",
        className,
      )}
      style={{ "--clan-accent": accent } as CSSProperties}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-[1px_1px_2px_1px] bg-[var(--clan-accent)]" />
      {tag}
    </span>
  );
}
