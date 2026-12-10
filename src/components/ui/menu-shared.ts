import { cn } from "@/lib/utils";

/**
 * ContextMenu / DropdownMenu 的 Item / Separator 外观共用部分。
 * 各菜单保留自己的 Radix 原语与状态类（focus 色、内边距、svg 尺寸），
 * 这里只统一公共结构、inset 语义与分隔线样式，避免两处 class 字面量漂移。
 */
export const MENU_ITEM_BASE =
  "relative flex cursor-pointer select-none items-center gap-2 rounded-lg px-2 text-sm outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50";

export const MENU_SEPARATOR_CLASS = "-mx-1 my-1 h-px bg-(--pc-border)";

/** 生成菜单项 class：variant 为各菜单的差异类，inset 统一缩进 */
export function menuItemClass(variant: string, inset: boolean | undefined, className?: string) {
  return cn(MENU_ITEM_BASE, variant, inset && "pl-8", className);
}

export function menuSeparatorClass(className?: string) {
  return cn(MENU_SEPARATOR_CLASS, className);
}
