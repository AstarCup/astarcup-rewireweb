/**
 * 站点导航元数据：顶栏、移动抽屉、页面转场标题、首页入口卡片共用。
 */
import {
  BookOpen,
  CalendarDays,
  Home,
  Map as MapIcon,
  MessageCircle,
  Newspaper,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  to: string;
  label: string;
  Icon: LucideIcon;
  color: string;
}

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "首页", Icon: Home, color: "text-pc-primary" },
  { to: "/news", label: "资讯", Icon: Newspaper, color: "text-pc-yellow" },
  { to: "/guide", label: "手册", Icon: BookOpen, color: "text-pc-blue" },
  { to: "/schedule", label: "赛程", Icon: CalendarDays, color: "text-pc-teal" },
  { to: "/mappool", label: "图池", Icon: MapIcon, color: "text-pc-primary" },
  { to: "/registrations", label: "选手", Icon: Users, color: "text-pc-teal" },
  { to: "/photos", label: "历届", Icon: Trophy, color: "text-pc-yellow" },
  { to: "/contact", label: "联系我们", Icon: MessageCircle, color: "text-pc-primary" },
];

/** 首页入口卡片按路径取图标 / 颜色，保留各自的自定义文案与坐标 */
export function navItemFor(to: string): NavItem | undefined {
  return NAV_ITEMS.find((item) => item.to === to);
}

/** 无需出现在导航里的页面标题（转场幕布用） */
const EXTRA_PAGE_TITLES: Array<[RegExp, string]> = [
  [/^\/register(\/|$)/, "报名"],
  [/^\/bind(\/|$)/, "绑定"],
  [/^\/player-info(\/|$)/, "个人中心"],
];

export function pageTitle(pathname: string): string {
  for (const item of NAV_ITEMS) {
    if (item.to === "/" ? pathname === "/" : pathname.startsWith(`${item.to}/`) || pathname === item.to) {
      return item.label;
    }
  }
  for (const [pattern, title] of EXTRA_PAGE_TITLES) {
    if (pattern.test(pathname)) return title;
  }
  return "404";
}
