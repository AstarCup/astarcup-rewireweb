import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * 后台列表的空状态短句：原有各页面写法一致（居中淡色小字），
 * 个别页需要在外面加白纸片时用 className 覆盖。
 */
export function EmptyHint({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("py-10 text-center text-sm text-(--pc-faint)", className)}>{children}</p>
  );
}
