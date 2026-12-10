/** 解析「用户名 / #ID / osu! ID」并统一处理解析失败的 toast */
import { useState } from "react";
import { resolveUserId } from "@/lib/ref";
import { toast } from "@/hooks/use-toast";

export function useResolveUser(notFoundTitle = "找不到该用户") {
  const [resolving, setResolving] = useState(false);

  const lookup = async (raw: string): Promise<number | null> => {
    const value = raw.trim();
    if (!value) {
      toast({ variant: "destructive", title: "请输入用户名或 osu! ID" });
      return null;
    }
    setResolving(true);
    const userId = await resolveUserId(value);
    setResolving(false);
    if (userId == null) {
      toast({ variant: "destructive", title: notFoundTitle, description: value });
    }
    return userId;
  };

  return { lookup, resolving };
}
