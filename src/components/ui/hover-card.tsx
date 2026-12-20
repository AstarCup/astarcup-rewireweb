import * as React from "react";
import * as HoverCardPrimitive from "@radix-ui/react-hover-card";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";

/** HoverCard / Popover 共用的浮层外观（宽度策略由各自追加，避免改变 Popover 的尺寸行为） */
export const CONTENT_BASE =
  "paper-pop-in z-50 rounded-[7px_7px_18px_7px] border-2 border-(--pc-border) bg-(--pc-white) p-4 text-(--pc-ink) shadow-[4px_4px_0px_rgba(0,0,0,0.1)] outline-none";
/** HoverCard 内容按文本宽度自适应，且不超过视口 */
const HOVER_CARD_WIDTH = "w-max max-w-[calc(100vw-1.5rem)]";

/** 触屏 / 无 hover 设备检测（媒体查询跟随系统变化） */
function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(hover: none), (pointer: coarse)");
    const sync = () => setCoarse(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return coarse;
}

const HoverCardTrigger = HoverCardPrimitive.Trigger;

type HoverCardContentProps = React.ComponentPropsWithoutRef<typeof HoverCardPrimitive.Content>;

const HoverCardContent = React.forwardRef<
  React.ElementRef<typeof HoverCardPrimitive.Content>,
  HoverCardContentProps
>(({ className, align = "center", sideOffset = 4, ...props }, ref) => (
  <HoverCardPrimitive.Portal>
    <HoverCardPrimitive.Content
      ref={ref}
      data-slot="hover-card-content"
      align={align}
      sideOffset={sideOffset}
      className={cn(CONTENT_BASE, HOVER_CARD_WIDTH, className)}
      {...props}
    />
  </HoverCardPrimitive.Portal>
));
HoverCardContent.displayName = HoverCardPrimitive.Content.displayName;

/**
 * Radix HoverCard 对 touch 事件做了硬性排除（pointerdown/tap 不会展开），
 * 触屏设备上「仅 hover 可见」的内容会完全不可达。
 * 这里在粗指针设备上把 <HoverCard><HoverCardTrigger/><HoverCardContent/></HoverCard>
 * 的合法结构自动降级为点击式 Popover；不符合结构的用法回退原始 hover 行为。
 */
const HoverCard = ({
  children,
  ...rootProps
}: React.ComponentProps<typeof HoverCardPrimitive.Root>) => {
  const coarse = useCoarsePointer();
  if (!coarse) {
    return <HoverCardPrimitive.Root {...rootProps}>{children}</HoverCardPrimitive.Root>;
  }

  const found: Partial<Record<"trigger" | "content", React.ReactElement<Record<string, unknown>>>> =
    {};
  React.Children.forEach(children, (c) => {
    if (!React.isValidElement(c)) return;
    if (c.type === HoverCardTrigger)
      found.trigger = c as React.ReactElement<Record<string, unknown>>;
    else if (c.type === HoverCardContent)
      found.content = c as React.ReactElement<Record<string, unknown>>;
  });
  const foundTrigger = found.trigger;
  const foundContent = found.content;
  if (!foundTrigger || !foundContent) {
    return <HoverCardPrimitive.Root {...rootProps}>{children}</HoverCardPrimitive.Root>;
  }

  const triggerProps = foundTrigger.props as { children?: React.ReactNode };
  const contentProps = foundContent.props as HoverCardContentProps & { children?: React.ReactNode };

  return (
    <PopoverPrimitive.Root>
      <PopoverPrimitive.Trigger asChild type={undefined}>
        {triggerProps.children}
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side={(contentProps.side as "top" | "bottom" | "left" | "right" | undefined) ?? "bottom"}
          align={(contentProps.align as "start" | "center" | "end" | undefined) ?? "center"}
          sideOffset={contentProps.sideOffset ?? 6}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(CONTENT_BASE, HOVER_CARD_WIDTH, contentProps.className)}
        >
          {contentProps.children}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
};
HoverCard.displayName = "HoverCard";

export { HoverCard, HoverCardTrigger, HoverCardContent };
