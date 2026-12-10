/**
 * mod 展示单元：图标 + 缩写（可选参数文本）。
 * 供 ModPicker、Mod 设置面板、图池队列共用，保持各处图标尺寸 / 文案一致。
 */
import type { ReactNode } from "react";
import { ModIcon } from "@/components/referee/ModIcon";
import type { RefMod } from "@/lib/ref";
import { modSettingsText } from "@/lib/ref";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export type ModBadgeSize = "xs" | "sm" | "md";

const ICON_CLASS: Record<ModBadgeSize, string> = {
  xs: "h-2.5 w-auto",
  sm: "h-3 w-auto",
  md: "h-3.5 w-auto",
};

export interface ModBadgeProps {
  acronym: string;
  /** 有值时在缩写后展示 `k=v` 参数文本 */
  settings?: Record<string, unknown> | null;
  size?: ModBadgeSize;
  /** 仅展示图标（玩家 mod 列表 / 图池队列中的一排 mod） */
  iconOnly?: boolean;
  /** 图标 + 缩写包在 outline Badge 中（Mod 设置面板） */
  badge?: boolean;
  iconClassName?: string;
  textClassName?: string;
  className?: string;
}

/** 单个 mod 的图标 / 缩写 / 参数文本（不负责数据获取与交互） */
export function ModBadge({
  acronym,
  settings,
  size = "md",
  iconOnly = false,
  badge = false,
  iconClassName,
  textClassName,
  className,
}: ModBadgeProps) {
  const icon = <ModIcon acronym={acronym} className={cn(ICON_CLASS[size], iconClassName)} />;
  if (iconOnly) return <>{icon}</>;

  const content: ReactNode = (
    <>
      {icon}
      <span className={cn("text-[11px] font-bold text-(--pc-ink)", textClassName)}>
        {acronym}
      </span>
    </>
  );
  const settingsText = settings ? modSettingsText({ acronym, settings }) : "";
  return (
    <>
      {badge ? (
        <Badge variant="outline" className={cn("flex items-center gap-1", className)}>
          {content}
        </Badge>
      ) : (
        content
      )}
      {settingsText && (
        <span className="font-mono text-xs text-(--pc-faint)">{settingsText}</span>
      )}
    </>
  );
}

/** 一行一个 mod：outline 徽章 + 参数文本（原先定义在 ModSettingsPanel 内） */
export function ModList({ mods }: { mods: RefMod[] }) {
  return (
    <div className="flex flex-col gap-1">
      {mods.map((m) => (
        <div key={m.acronym} className="flex flex-wrap items-center gap-1.5">
          <ModBadge acronym={m.acronym} settings={m.settings} size="xs" badge />
        </div>
      ))}
    </div>
  );
}
