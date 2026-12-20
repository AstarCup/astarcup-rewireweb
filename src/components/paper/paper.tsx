import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A multi-layer paper stack card that splays on hover. */
export function PaperStack({
  children,
  className,
  layers = 2,
}: {
  children: ReactNode;
  className?: string;
  layers?: 1 | 2 | 3;
}) {
  return (
    <div className={cn("paper-stack", className)}>
      {layers >= 2 && (
        <span
          aria-hidden
          className="paper-stack__under paper-stack__under--1 rounded-[8px_8px_22px_8px] bg-pc-yellow/70"
        />
      )}
      {layers >= 3 && (
        <span
          aria-hidden
          className="paper-stack__under paper-stack__under--2 rounded-[8px_8px_22px_8px] bg-pc-teal/70"
        />
      )}
      <div className="relative rounded-[8px_8px_22px_8px] border-2 border-(--pc-border) bg-(--pc-white) shadow-[4px_4px_0px_rgba(0,0,0,0.08)]">
        {children}
      </div>
    </div>
  );
}

/** Section heading with a small colored paper tag (avoid standard eyebrow). */
export function SectionTitle({
  children,
  tag,
  accent = "var(--pc-primary)",
  className,
}: {
  children: ReactNode;
  tag?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-6", className)}>
      {tag && (
        <span
          className="mb-2 inline-block rounded-[4px_4px_10px_4px] border-2 border-(--pc-border) px-2 py-0.5 text-xs font-black text-pc-cream shadow-[2px_2px_0px_rgba(0,0,0,0.1)]"
          style={{ backgroundColor: accent }}
        >
          {tag}
        </span>
      )}
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="h-5 w-1.5 shrink-0 -rotate-3 rounded-[1px_1px_2px_1px] sm:h-6"
          style={{ backgroundColor: accent }}
        />
        <h2 className="font-display text-2xl font-black tracking-tight text-(--pc-ink) md:text-3xl">
          {children}
        </h2>
      </div>
    </div>
  );
}

/** 空状态占位（Paper Craft 风格） */
export function EmptyState({
  label,
  title,
  icon,
  action,
  className,
}: {
  label?: ReactNode;
  title?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative mx-auto max-w-2xl rounded-[10px_10px_26px_10px] border-2 border-dashed border-(--pc-border) bg-(--pc-white)/85 p-8 text-center shadow-[3px_3px_0px_rgba(0,0,0,0.06)]",
        className,
      )}
    >
      {icon && (
        <div className="mb-4 flex justify-center">
          <span className="inline-grid -rotate-3 place-items-center rounded-[6px_6px_16px_6px] border-2 border-(--pc-border) bg-(--pc-paper) p-3 shadow-[2px_2px_0px_rgba(0,0,0,0.08)]">
            {icon}
          </span>
        </div>
      )}
      {title && <p className="font-display text-2xl font-black text-pc-primary">{title}</p>}
      {label && (
        <p className={cn("font-sans text-sm text-(--pc-faint)", title && "mt-2")}>{label}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** 章节标题行：标题与操作按钮横向排布（操作区作为 children 跟在标题之后，自动靠右） */
export function SectionHeader({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-3", className)}>
      {children}
    </div>
  );
}

/** 内联提示条（错误/警告文案） */
export function InlineAlert({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      role="alert"
      className={cn(
        "relative overflow-hidden rounded-[6px_6px_14px_6px] border-2 border-pc-primary/40 bg-pc-primary/10 py-3 pl-7 pr-4 text-sm font-bold text-pc-primary",
        "before:absolute before:top-3 before:bottom-3 before:left-3 before:w-1 before:rounded-full before:bg-pc-primary/60",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** 页面顶部纸艺横幅：纸片标签 + 大标题 + 淡描边底字 */
export function PageHeader({
  title,
  subtitle,
  accent = "var(--pc-primary)",
  tag,
  children,
  className,
}: {
  title: string;
  subtitle?: ReactNode;
  accent?: string;
  tag?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn("page-masthead paper-texture", className)}
      style={{ "--masthead-accent": accent } as CSSProperties}
    >
      <span aria-hidden className="page-masthead__ghost">
        {title}
      </span>
      <div className="relative z-10 mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-6 px-4 py-10 md:px-8 md:py-14">
        <div className="min-w-0 max-w-2xl">
          {tag && (
            <span
              className="paper-kicker mb-4"
              style={{ "--masthead-accent": accent } as CSSProperties}
            >
              {tag}
            </span>
          )}
          <h1 className="font-display text-4xl leading-[0.95] font-black tracking-tight text-(--pc-ink) sm:text-5xl md:text-6xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-(--pc-slate) md:text-base">
              {subtitle}
            </p>
          )}
        </div>
        {children && <div className="relative shrink-0">{children}</div>}
      </div>
    </header>
  );
}
