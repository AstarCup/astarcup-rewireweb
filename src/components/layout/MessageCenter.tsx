import { useCallback, useEffect, useState } from "react";
import { Bell, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "@/hooks/use-toast";
import { formatDateTime } from "@/lib/utils";
import type { Message } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const STATUS_LABEL: Record<string, string> = {
  unread: "未读",
  read: "已读",
  archived: "已归档",
};

export default function MessageCenter() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const unread = messages.filter((m) => m.status === "unread").length;

  // 仅在页面加载（组件挂载）时获取一次，不做轮询
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await api.get<Message[]>("/api/messages");
    if (res.ok) setMessages(res.data);
    else setError(res.error.message);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (m: Message, action: "read" | "accept" | "decline") => {
    setBusy(m.id);
    const res = await api.post("/api/messages", { messageId: m.id, action });
    setBusy(null);
    if (res.ok) void load();
    else toast({ variant: "destructive", title: "操作失败", description: res.error.message });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="relative grid h-10 w-10 place-items-center rounded-xl bg-(--pc-white) shadow-[2px_2px_0px_rgba(0,0,0,0.08)] transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 focus:outline-none"
          aria-label="消息通知"
        >
          <Bell className="h-5 w-5 text-(--pc-ink)" />
          {unread > 0 && (
            <span className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-pc-primary px-1 text-[10px] font-bold text-pc-cream">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="w-[min(360px,calc(100vw-1.5rem))] max-h-[min(70dvh,32rem)] overflow-y-auto overscroll-contain p-0"
      >
        <div className="flex items-center justify-between border-b-2 border-(--pc-border) px-4 py-3">
          <p className="font-bold text-(--pc-ink)">消息通知</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              aria-label="刷新消息"
              title="刷新消息"
              className="grid h-7 w-7 place-items-center rounded-full text-(--pc-faint) transition-colors hover:bg-(--pc-paper) hover:text-pc-primary disabled:opacity-50"
            >
              <RefreshCw className={loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"} />
            </button>
            <Badge variant={unread > 0 ? "primary" : "outline"}>{unread} 未读</Badge>
          </div>
        </div>
        <div className="max-h-96 overflow-y-auto">
          {error && messages.length > 0 && (
            <div className="flex items-center justify-between gap-2 border-b border-(--pc-border)/60 bg-pc-primary/10 px-4 py-2 text-xs text-pc-primary">
              <span className="min-w-0 truncate">刷新失败：{error}</span>
              <button
                type="button"
                onClick={() => void load()}
                className="shrink-0 font-bold underline underline-offset-2"
              >
                重试
              </button>
            </div>
          )}
          {loading && messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-(--pc-faint)">加载消息中…</p>
          ) : error && messages.length === 0 ? (
            <div className="px-4 py-8 text-center text-sm text-(--pc-slate)">
              <p>加载失败：{error}</p>
              <button
                type="button"
                onClick={() => void load()}
                className="mt-2 text-sm font-bold text-pc-primary underline underline-offset-2"
              >
                重新加载
              </button>
            </div>
          ) : messages.length === 0 ? (
            <p className="py-10 text-center text-sm text-(--pc-faint)">暂无消息</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="border-b border-(--pc-border)/60 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold text-(--pc-ink)">{m.title || "通知"}</p>
                  <Badge variant={m.status === "unread" ? "yellow" : "outline"}>
                    {STATUS_LABEL[m.status] ?? m.status}
                  </Badge>
                </div>
                {m.content && <p className="mt-1 text-xs text-(--pc-slate)">{m.content}</p>}
                <p className="mt-1 text-[10px] text-(--pc-faint)">
                  {m.senderUsername} · {formatDateTime(m.createdAt)}
                </p>
                {m.type === "match_invitation" && m.status === "unread" && (
                  <div className="mt-2 flex gap-2">
                    <Button
                      size="sm"
                      variant="teal"
                      onClick={() => void act(m, "accept")}
                      disabled={busy === m.id}
                    >
                      接受
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => void act(m, "decline")}
                      disabled={busy === m.id}
                    >
                      拒绝
                    </Button>
                  </div>
                )}
                {m.status === "unread" && m.type !== "match_invitation" && (
                  <div className="mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void act(m, "read")}
                      disabled={busy === m.id}
                    >
                      标记已读
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
