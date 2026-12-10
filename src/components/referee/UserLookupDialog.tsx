/**
 * 「解析用户名 / osu! ID → 执行房间操作」的通用弹窗。
 * PlayersPanel 的邀请玩家与 RefereeTopBar 的添加裁判共用同一套校验 / 失败提示 / busy 状态。
 */
import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import type { ApiResult } from "@/lib/api";
import { notifyError } from "@/lib/notify";
import { toast } from "@/hooks/use-toast";
import { useResolveUser } from "@/components/referee/useResolveUser";
import { BusyButton } from "@/components/ui/busy-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface UserLookupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  label?: string;
  inputId: string;
  placeholder?: string;
  actionLabel?: string;
  cancelLabel?: string;
  /** 成功提示 */
  successTitle: string;
  successDescription?: (userId: number, raw: string) => string | undefined;
  /** 解析不到用户时的提示标题 */
  notFoundTitle?: string;
  /** 房间操作失败时的提示标题 */
  failureTitle: string;
  /** 解析成功后执行的房间操作 */
  action: (userId: number, raw: string) => Promise<ApiResult<unknown>>;
  /** 成功后的额外状态更新（如记录本次已邀请的人） */
  onSuccess?: (userId: number, raw: string) => void;
  closeOnSuccess?: boolean;
  clearOnSuccess?: boolean;
  /** 按钮前显示搜索图标（邀请玩家用） */
  showSearchIcon?: boolean;
  /** 输入框下方的附加说明（如「本次已邀请：…」） */
  note?: ReactNode;
}

export function UserLookupDialog({
  open,
  onOpenChange,
  title,
  description,
  label = "用户名 / 用户 ID",
  inputId,
  placeholder,
  actionLabel = "邀请",
  cancelLabel = "取消",
  successTitle,
  successDescription,
  notFoundTitle = "找不到该用户",
  failureTitle,
  action,
  onSuccess,
  closeOnSuccess = true,
  clearOnSuccess = true,
  showSearchIcon = false,
  note,
}: UserLookupDialogProps) {
  const [input, setInput] = useState("");
  const [acting, setActing] = useState(false);
  const { lookup, resolving } = useResolveUser(notFoundTitle);

  const submit = async () => {
    const raw = input.trim();
    const userId = await lookup(raw);
    if (userId == null) return;
    setActing(true);
    const res = await action(userId, raw);
    setActing(false);
    if (!res.ok) {
      notifyError(res, failureTitle);
      return;
    }
    if (clearOnSuccess) setInput("");
    onSuccess?.(userId, raw);
    toast({ title: successTitle, description: successDescription?.(userId, raw) });
    if (closeOnSuccess) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor={inputId}>{label}</Label>
          <Input
            id={inputId}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submit();
            }}
            placeholder={placeholder}
          />
        </div>
        {note}
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <BusyButton
            size="sm"
            onClick={() => void submit()}
            loading={resolving || acting}
            icon={showSearchIcon ? <Search className="h-3.5 w-3.5" /> : undefined}
          >
            {actionLabel}
          </BusyButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default UserLookupDialog;
