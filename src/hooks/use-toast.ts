import type { ReactNode } from "react";
import { toast as toastManager } from "@/components/ui/toast";

export type ToastVariant = "default" | "destructive";

export interface ToastOptions {
  /** 相同 id 的提示会原地更新，而不是继续堆叠 */
  id?: string;
  title?: ReactNode;
  description?: ReactNode;
  variant?: ToastVariant;
}

function textOf(value: ReactNode): string {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

/**
 * 统一入口：所有 toast 都走 Base UI 的 toast manager（渲染在屏幕正中偏下的 Toaster）。
 * variant=destructive 映射为 error 类型（红色图标）。
 * 默认 3.5 秒后自动关闭（鼠标悬停时会暂停计时）。
 */
export function toast({ id, title, description, variant }: ToastOptions) {
  const type = variant === "destructive" ? "error" : "success";
  const dedupeId =
    id ?? ([type, textOf(title), textOf(description)].filter(Boolean).join("|") || undefined);
  toastManager.add({
    id: dedupeId,
    title,
    description,
    type,
    timeout: 3500,
  });
}
