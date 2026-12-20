import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

/** 后台通用的删除确认弹窗（原先在 5 个管理页各复制一份） */
export function ConfirmDeleteDialog({
  open,
  onOpenChange,
  title = "删除确认",
  description,
  busy = false,
  onConfirm,
  confirmText = "确认删除",
  busyText = "删除中…",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description: ReactNode;
  busy?: boolean;
  onConfirm: () => void;
  confirmText?: string;
  busyText?: string;
}) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        // 请求进行中禁止用 Esc / 点遮罩关闭，避免用户误以为操作已取消。
        if (!nextOpen && busy) return;
        onOpenChange(nextOpen);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>取消</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm} disabled={busy}>
            {busy ? busyText : confirmText}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
