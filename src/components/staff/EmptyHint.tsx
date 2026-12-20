import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** 后台列表的空状态：一张居中的虚线纸片 */
export function EmptyHint({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "staff-empty-slip mx-auto my-4 w-fit max-w-lg border-2 border-dashed border-(--pc-border) bg-(--pc-white)/70 px-8 py-5 text-center text-sm text-(--pc-slate)",
        className,
      )}
    >
      <span>{children}</span>
    </div>
  );
}
