import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "@radix-ui/react-slot";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { Separator } from "@/components/ui/separator";

const SIDEBAR_WIDTH = "15rem";

type SidebarContextProps = {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** 移动端抽屉（sheet）的开合，与桌面侧栏的 open 状态相互独立 */
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
};

const SidebarContext = React.createContext<SidebarContextProps | null>(null);

function useSidebar() {
  const context = React.useContext(SidebarContext);
  if (!context) {
    throw new Error("useSidebar must be used within a SidebarProvider.");
  }
  return context;
}

function SidebarProvider({
  children,
  className,
  breakpoint = 1024,
  ...props
}: React.ComponentProps<"div"> & { breakpoint?: number }) {
  const isMobile = useIsMobile(breakpoint);
  const [open, setOpen] = React.useState(true);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const toggleSidebar = React.useCallback(() => {
    if (isMobile) {
      setMobileOpen((v) => !v);
    } else {
      setOpen((v) => !v);
    }
  }, [isMobile]);

  const context = React.useMemo<SidebarContextProps>(
    () => ({ open, setOpen, mobileOpen, setMobileOpen, isMobile, toggleSidebar }),
    [open, mobileOpen, isMobile, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={context}>
      <div
        data-slot="sidebar-wrapper"
        style={{ "--sidebar-width": SIDEBAR_WIDTH } as React.CSSProperties}
        className={cn("group/sidebar-wrapper flex min-h-svh w-full", className)}
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

/** 抽屉内当前可聚焦的节点（过滤不可见/禁用/被 inert 隐藏的元素） */
function getFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) =>
      el.getAttribute("aria-hidden") !== "true" &&
      !el.closest("[inert]") &&
      el.getClientRects().length > 0,
  );
}

/**
 * 移动端侧栏面板：从屏幕侧边滑入的全高抽屉。
 * 自绘浮层（modal dialog）：打开时把背景设为 inert，Tab 困在面板内，
 * 关闭后把焦点还给触发它的按钮；拖拽手势仍与页面滚动互不干扰。
 */
function SidebarMobileSheet({
  side,
  open,
  onOpenChange,
  children,
  showCloseButton = true,
  sheetId,
}: {
  side: "left" | "right";
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
  /** 是否显示右上角关闭按钮（点遮罩 / ESC / 拖拽仍可关闭） */
  showCloseButton?: boolean;
  sheetId?: string;
}) {
  const panelRef = React.useRef<HTMLDivElement>(null);
  const dragRef = React.useRef<{ x0: number; y0: number; dir: number } | null>(null);
  /** 拖拽结束后抑制随之而来的 click，避免误触发面板里的链接/按钮 */
  const draggedRef = React.useRef(false);

  // 打开时锁定页面滚动、把背景设为 inert，并把焦点移入面板；Tab 在面板内闭环。
  React.useEffect(() => {
    if (!open) return;
    const previousActive =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    const appRoot = document.getElementById("root");
    const hadRootInert = appRoot?.hasAttribute("inert") ?? false;

    document.body.style.overflow = "hidden";
    appRoot?.setAttribute("inert", "");

    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const first = getFocusable(panel)[0] ?? panel;
      first.focus({ preventScroll: true });
    }, 0);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onOpenChange(false);
        return;
      }
      if (e.key !== "Tab") return;
      const panel = panelRef.current;
      if (!panel) return;
      const focusables = getFocusable(panel);
      if (focusables.length === 0) {
        e.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !panel.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last || !panel.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
      if (appRoot && !hadRootInert) appRoot.removeAttribute("inert");
      if (previousActive?.isConnected) {
        window.requestAnimationFrame(() => previousActive.focus({ preventScroll: true }));
      }
    };
  }, [open, onOpenChange]);

  // 向关闭方向拖拽面板可滑出关闭（带方向锁：横向位移明显大于竖向才接管手势）
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    dragRef.current = { x0: e.clientX, y0: e.clientY, dir: side === "left" ? -1 : 1 };
    draggedRef.current = false;
    e.currentTarget.style.transition = "none";
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = panelRef.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x0;
    const dy = e.clientY - d.y0;
    if (Math.abs(dy) > Math.abs(dx) * 1.5 && Math.abs(dy) > 8) {
      // 判定为纵向滚动手势，让内容自己滚
      dragRef.current = null;
      el.style.transform = "";
      el.style.transition = "";
      return;
    }
    if (Math.abs(dx) > 6 && !draggedRef.current && e.pointerType !== "mouse") {
      // 确认横向拖拽意图后才捕获指针：
      // 若 pointerdown 即捕获，普通点击的目标会被重定向，链接就点不动了
      draggedRef.current = true;
      el.setPointerCapture(e.pointerId);
    }
    const clamped = d.dir === -1 ? Math.min(0, dx) : Math.max(0, dx);
    el.style.transform = `translateX(${clamped}px)`;
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const el = panelRef.current;
    if (!d || !el) return;
    const moved = (e.clientX - d.x0) * d.dir;
    dragRef.current = null;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    el.style.transform = "";
    el.style.transition = "";
    if (moved > 72) onOpenChange(false);
  };
  // 捕获阶段拦截拖拽结束时派发的 click（onClickCapture 会先于子元素的 React onClick）
  const onClickCapture = (e: React.MouseEvent) => {
    if (draggedRef.current) {
      draggedRef.current = false;
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return createPortal(
    <div
      id={sheetId}
      data-slot="sidebar-sheet"
      className={cn("fixed inset-0 z-50", open ? "pointer-events-auto" : "pointer-events-none")}
    >
      {/* 遮罩 */}
      <button
        type="button"
        aria-label="关闭菜单"
        tabIndex={open ? 0 : -1}
        onClick={() => onOpenChange(false)}
        className={cn(
          "absolute inset-0 cursor-default bg-(--pc-ink)/60 transition-opacity duration-200",
          open ? "opacity-100" : "opacity-0",
        )}
      />
      {/* 面板 */}
      <div
        ref={panelRef}
        data-side={side}
        role="dialog"
        aria-modal="true"
        aria-label="导航菜单"
        tabIndex={-1}
        aria-hidden={!open}
        inert={!open}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClickCapture}
        style={{ "--sidebar-width": "min(18rem, 84vw)" } as React.CSSProperties}
        className={cn(
          "absolute inset-y-0 flex w-(--sidebar-width) flex-col bg-(--pc-white) paper-texture",
          "shadow-[0_0_32px_rgba(0,0,0,0.22)] transition-transform duration-300 ease-out select-none outline-none",
          side === "left"
            ? "left-0 rounded-r-2xl border-r-2 border-(--pc-border)"
            : "right-0 rounded-l-2xl border-l-2 border-(--pc-border)",
          open
            ? "translate-x-0"
            : // 收起时多移出 40px：让面板连同 32px 投影完全离开视口，避免屏幕边缘残留暗影
              side === "left"
              ? "-translate-x-[calc(100%+40px)]"
              : "translate-x-[calc(100%+40px)]",
        )}
      >
        {showCloseButton && (
          <button
            type="button"
            aria-label="关闭菜单"
            onClick={() => onOpenChange(false)}
            className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-lg border-2 border-(--pc-border) bg-(--pc-paper) text-(--pc-slate) transition-colors hover:text-pc-primary"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}

function Sidebar({
  side = "right",
  variant = "static",
  hideCloseButton = false,
  sheetId,
  className,
  children,
  ...props
}: React.ComponentProps<"aside"> & {
  side?: "left" | "right";
  /** static：桌面固定列 + 移动端自动抽屉；sheet：所有断点都用侧滑抽屉 */
  variant?: "static" | "sheet";
  /** 抽屉形态下隐藏右上角关闭按钮（点遮罩 / ESC / 拖拽仍可关闭） */
  hideCloseButton?: boolean;
  /** 抽屉容器的 id，供触发按钮的 aria-controls 指向 */
  sheetId?: string;
}) {
  const { open, mobileOpen, setMobileOpen, isMobile } = useSidebar();

  // 抽屉形态：移动端自动启用，或显式声明 variant="sheet" 时全断点启用
  if (isMobile || variant === "sheet") {
    return (
      <SidebarMobileSheet
        side={side}
        open={mobileOpen}
        onOpenChange={setMobileOpen}
        showCloseButton={!hideCloseButton}
        sheetId={sheetId}
      >
        {children}
      </SidebarMobileSheet>
    );
  }

  return (
    <aside
      data-slot="sidebar"
      data-side={side}
      className={cn(
        "sticky top-0 hidden h-svh w-(--sidebar-width) shrink-0 flex-col",
        "bg-(--pc-white)",
        side === "right" ? "border-l-2" : "border-r-2",
        "border-(--pc-border)",
        open && "lg:flex",
        className,
      )}
      {...props}
    >
      {children}
    </aside>
  );
}

function SidebarInset({ className, ...props }: React.ComponentProps<"main">) {
  return (
    <main
      data-slot="sidebar-inset"
      className={cn("relative flex min-w-0 flex-1 flex-col", className)}
      {...props}
    />
  );
}

function SidebarHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn("flex flex-col gap-2 border-b-2 border-(--pc-border) p-4", className)}
      {...props}
    />
  );
}

function SidebarFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-footer"
      className={cn("mt-auto flex flex-col gap-2 border-t-2 border-(--pc-border) p-4", className)}
      {...props}
    />
  );
}

function SidebarContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn("flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-3", className)}
      {...props}
    />
  );
}

/** 分组容器与分组内容容器结构完全相同，仅 data-slot 不同：共用同一个实现 */
function SidebarGroupBase({
  slot,
  className,
  ...props
}: React.ComponentProps<"div"> & { slot: string }) {
  return <div data-slot={slot} className={cn("flex flex-col gap-1", className)} {...props} />;
}

const SidebarGroup = (props: React.ComponentProps<"div">) => (
  <SidebarGroupBase slot="sidebar-group" {...props} />
);
SidebarGroup.displayName = "SidebarGroup";

function SidebarGroupLabel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sidebar-group-label"
      className={cn(
        "px-2 pt-3 pb-1 text-xs font-bold tracking-wide text-(--pc-faint) uppercase",
        className,
      )}
      {...props}
    />
  );
}

const SidebarGroupContent = (props: React.ComponentProps<"div">) => (
  <SidebarGroupBase slot="sidebar-group-content" {...props} />
);
SidebarGroupContent.displayName = "SidebarGroupContent";

function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn("flex w-full flex-col gap-1", className)}
      {...props}
    />
  );
}

function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">) {
  return (
    <li data-slot="sidebar-menu-item" className={cn("relative list-none", className)} {...props} />
  );
}

/** SidebarMenuButton / SidebarMenuSubButton 共用：asChild 切 Slot，统一输出 data-slot / data-active */
function MenuButtonBase({
  slot,
  isActive,
  asChild = false,
  className,
  ...props
}: React.ComponentProps<"button"> & {
  slot: string;
  isActive?: boolean | null;
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp data-slot={slot} data-active={isActive} className={className} {...props} />;
}

const sidebarMenuButtonVariants = cva(
  "peer/menu-button flex w-full items-center gap-2 overflow-hidden rounded-[5px_5px_14px_5px] border-2 px-3 py-2 text-left text-sm font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 outline-none disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      isActive: {
        true: "border-pc-primary bg-pc-primary text-pc-cream shadow-[3px_3px_0px_rgba(0,0,0,0.1)]",
        false: "border-transparent text-(--pc-ink) hover:bg-pc-primary/10 hover:text-pc-primary",
      },
      size: {
        default: "h-10",
        sm: "h-9 text-xs",
      },
    },
    defaultVariants: { isActive: false, size: "default" },
  },
);

function SidebarMenuButton({
  className,
  isActive = false,
  size = "default",
  asChild,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof sidebarMenuButtonVariants> & { asChild?: boolean }) {
  return (
    <MenuButtonBase
      slot="sidebar-menu-button"
      isActive={isActive}
      asChild={asChild}
      className={cn(sidebarMenuButtonVariants({ isActive, size }), className)}
      {...props}
    />
  );
}

function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      className={cn("ml-3 flex flex-col gap-1 border-l-2 border-(--pc-border) pl-2", className)}
      {...props}
    />
  );
}

function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<"li">) {
  return <li data-slot="sidebar-menu-sub-item" className={cn("relative", className)} {...props} />;
}

function SidebarMenuSubButton({
  className,
  isActive = false,
  asChild,
  ...props
}: React.ComponentProps<"button"> & { isActive?: boolean; asChild?: boolean }) {
  return (
    <MenuButtonBase
      slot="sidebar-menu-sub-button"
      isActive={isActive}
      asChild={asChild}
      className={cn(
        "flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm font-bold transition-colors",
        isActive
          ? "bg-pc-primary/15 text-pc-primary"
          : "text-(--pc-slate) hover:bg-pc-primary/10 hover:text-pc-primary",
        className,
      )}
      {...props}
    />
  );
}

function SidebarSeparator({ className, ...props }: React.ComponentProps<typeof Separator>) {
  // 复用通用 Separator（Radix 用 data-orientation 标记方向），保留原有 role 与槽位标记
  return (
    <Separator
      data-slot="sidebar-separator"
      role="separator"
      className={cn("my-2 h-px w-full bg-(--pc-border)", className)}
      {...props}
    />
  );
}

export {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarProvider,
  SidebarSeparator,
  useSidebar,
};
