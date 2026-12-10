/**
 * API 结果 → 统一 toast 提示，避免每个 CRUD 处理器重复写
 * `if (!res.ok) toast(失败) else toast(成功)`。
 */
import type { ApiResult } from "@/lib/api";
import { toast } from "@/hooks/use-toast";

export interface NotifyOptions<T> {
  ok?: string;
  fail?: string;
  /** 成功提示的描述（如服务器返回的 name） */
  okDescription?: (data: T) => string | undefined;
}

/** 返回是否成功，便于调用方决定是否继续后续动作 */
export function notifyResult<T>(res: ApiResult<T>, opts: NotifyOptions<T>): boolean {
  if (!res.ok) {
    toast({
      variant: "destructive",
      title: opts.fail ?? "操作失败",
      description: res.error.message || undefined,
    });
    return false;
  }
  toast({
    title: opts.ok ?? "操作成功",
    description: opts.okDescription?.(res.data),
  });
  return true;
}

/** 仅提示失败（需要自定义成功文案时用） */
export function notifyError(res: { ok: false; error: { message: string } }, title: string) {
  toast({ variant: "destructive", title, description: res.error.message || undefined });
}

/** 复制到剪贴板并给出统一反馈 */
export async function copyText(
  text: string,
  label = "内容",
  successTitle = `已复制${label}`,
): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: successTitle, description: text });
    return true;
  } catch {
    toast({ variant: "destructive", title: "复制失败", description: "请手动选择复制" });
    return false;
  }
}
