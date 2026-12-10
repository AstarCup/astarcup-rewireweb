import { useState } from "react";
import { api } from "@/lib/api";
import { notifyResult } from "@/lib/notify";

/** 后台 CRUD 删除的公共流程：busy → api.delete → 提示 → 刷新 */
export function useCrudDelete(opts: {
  endpoint: (id: number) => string;
  failTitle?: string;
  okTitle?: string;
  onDeleted: () => void | Promise<void>;
}) {
  const [busy, setBusy] = useState<number | null>(null);
  const remove = async (id: number) => {
    if (busy !== null) return false;
    setBusy(id);
    try {
      const res = await api.delete(opts.endpoint(id));
      const ok = notifyResult(res, {
        ok: opts.okTitle ?? "已删除",
        fail: opts.failTitle ?? "删除失败",
      });
      if (ok) await opts.onDeleted();
      return ok;
    } finally {
      setBusy(null);
    }
  };
  return { busy, remove };
}
