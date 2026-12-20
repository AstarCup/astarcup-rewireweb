import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Drawer as DrawerPrimitive } from "vaul";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/useMediaQuery";

/** vaul 与 Radix Dialog 共享 primitive / context，因此只在 Root 与 Content 层
 * 按 useIsMobile（<768px）切换，Title/Description/Close/Trigger 等调用点无需改动。 */

const DialogRootPrimitive = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

/** 移动端：底部滑出抽屉；桌面端：居中弹窗。两者底层都是 Radix Dialog，context 互通。 */
const Dialog = ({ children, ...props }: React.ComponentProps<typeof DialogPrimitive.Root>) => {
  const isMobile = useIsMobile();
  if (isMobile) {
    return (
      <DrawerPrimitive.Root shouldScaleBackground={false} autoFocus {...props}>
        {children}
      </DrawerPrimitive.Root>
    );
  }
  return <DialogRootPrimitive {...props}>{children}</DialogRootPrimitive>;
};
Dialog.displayName = "Dialog";

const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn("paper-overlay-in fixed inset-0 z-50 bg-(--pc-ink)/60", className)}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const CONTENT_BASE = "z-50 grid gap-4 bg-(--pc-paper) paper-texture outline-none";

const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    /** 覆盖右上角关闭按钮的样式（例如加背景） */
    closeClassName?: string;
  }
>(({ className, children, closeClassName, ...props }, ref) => {
  const isMobile = useIsMobile();

  // 移动端抽屉里，调用点针对居中弹窗的尺寸/内边距/滚动类会破坏抽屉布局，过滤掉
  const mobileClassName = className
    ?.split(/\s+/)
    .filter((c) => {
      const bare = c.replace(/^(max|min)-\[[^\]]+\]:/, "");
      return (
        !/^max-w-/.test(bare) &&
        !/^max-h-/.test(bare) &&
        !/^overflow-/.test(bare) &&
        !/^(p|px|py|pt|pb|pl|pr)-\d/.test(bare) &&
        !/^max-\[767px\]/.test(c)
      );
    })
    .join(" ");

  const closeButton = (
    <DialogPrimitive.Close
      className={cn(
        "paper-close-button absolute right-4 top-3 z-10 grid h-8 w-8 place-items-center rounded-full border-2 border-(--pc-border) bg-(--pc-white) shadow-[2px_2px_0_rgba(45,45,45,0.12)] transition hover:-translate-y-0.5 hover:border-pc-primary focus:outline-none",
        closeClassName,
      )}
    >
      <X className="h-4 w-4" />
      <span className="sr-only">关闭</span>
    </DialogPrimitive.Close>
  );

  // 注意：这里没有抽出与 drawer.tsx 共用的 DrawerContent base。
  // Dialog 的移动端内容依赖调用点传入的桌面 class 过滤（mobileClassName）、
  // data-vaul-no-drag 内层滚动区（避免拖拽手势与滚动冲突）、无 X 关闭按钮、
  // 以及不同的遮罩/描边/阴影/安全区留白；drawer.tsx 的 DrawerContent 是普通底部抽屉，
  // 结构与此不同。强行共用会把这些差异变成大量 options，风险高于收益，故保留两套标记。
  if (isMobile) {
    return (
      <DrawerPrimitive.Portal>
        <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-(--pc-ink)/60" />
        <DrawerPrimitive.Content
          ref={ref}
          data-slot="dialog-sheet"
          className={cn(
            CONTENT_BASE,
            // 从下往上滑出：无外边框，仅顶部描边 + 阴影勾勒轮廓
            // flex 列 + overflow-hidden：把手固定，内容在带 data-vaul-no-drag 的内层滚动，
            // 避免抽屉拖拽手势与内容滚动冲突。
            "fixed inset-x-0 bottom-0 mx-auto flex w-[calc(100%-1rem)] max-w-[32rem] flex-col " +
              "max-h-[min(85dvh,calc(100dvh-1rem))] overflow-hidden " +
              "rounded-t-[12px] border-t-2 border-x-2 border-(--pc-border) " +
              "shadow-[0_-4px_16px_rgba(0,0,0,0.12)] pb-[max(1rem,env(safe-area-inset-bottom))]",
            mobileClassName,
          )}
          {...props}
        >
          {/* 抽屉顶部把手（vaul 拖拽手势区） */}
          <div className="mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-(--pc-border)" />
          {/* 内容滚动区：data-vaul-no-drag 让触摸滚动归内容，抽屉只从把手拖拽关闭 */}
          <div
            data-vaul-no-drag
            className="flex w-full min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain px-4 pt-4 [&>*]:min-w-0"
          >
            {children}
          </div>
          {/* 移动端抽屉不显示 X：靠顶部把手下滑或点遮罩关闭 */}
        </DrawerPrimitive.Content>
      </DrawerPrimitive.Portal>
    );
  }

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        data-slot="dialog-content"
        className={cn(
          CONTENT_BASE,
          "fixed left-1/2 top-1/2 w-[calc(100%-1.5rem)] max-w-lg " +
            "max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain " +
            "paper-dialog-in -translate-x-1/2 -translate-y-1/2 p-4 pr-12 sm:p-6 sm:pr-12 rounded-[12px_12px_28px_12px] border-2 border-(--pc-border) " +
            "shadow-[6px_6px_0px_rgba(0,0,0,0.14)]",
          className,
        )}
        {...props}
      >
        {children}
        {closeButton}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogHeader = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("flex shrink-0 flex-col space-y-1.5 text-left", className)} {...props} />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex shrink-0 flex-col-reverse sm:flex-row sm:justify-end gap-2", className)}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-xl md:text-2xl font-bold text-(--pc-ink)", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-xs text-(--pc-slate)", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
