import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ComponentType,
  type ReactNode,
} from "react";
import type { XpIconName } from "@/components/icons/XpIcon";
import AccountApp from "@/apps/AccountApp";
import AdminApp from "@/apps/AdminApp";
import AboutApp from "@/apps/AboutApp";
import ContactApp from "@/apps/ContactApp";
import DisplayApp from "@/apps/DisplayApp";
import GuideApp from "@/apps/GuideApp";
import HistoryApp from "@/apps/HistoryApp";
import HomeApp from "@/apps/HomeApp";
import MappoolApp from "@/apps/MappoolApp";
import MyComputerApp from "@/apps/MyComputerApp";
import NewsApp from "@/apps/NewsApp";
import NotepadApp from "@/apps/NotepadApp";
import PlayersApp from "@/apps/PlayersApp";
import RecycleApp from "@/apps/RecycleApp";
import RegisterApp from "@/apps/RegisterApp";
import RunApp from "@/apps/RunApp";
import ScheduleApp from "@/apps/ScheduleApp";
import ShutdownApp from "@/apps/ShutdownApp";
import { useWindowManager } from "@/lib/window-manager";

export interface AppProps {
  winId: string;
  appProps: Record<string, unknown>;
}

export interface AppDefinition {
  id: string;
  title: string;
  icon: XpIconName;
  width: number;
  height: number;
  minWidth?: number;
  minHeight?: number;
  resizable?: boolean;
  minimizable?: boolean;
  maximizable?: boolean;
  closable?: boolean;
  dialog?: boolean;
  /** 桌面图标 / 开始菜单显示名（默认用 title） */
  label?: string;
  component: ComponentType<AppProps>;
}

/**
 * 应用注册表：窗口管理器只认识 WindowSpec，应用定义与单例复用在这里统一处理。
 * 新加应用时，在 APPS 里加一项并把它放进 DESKTOP_ICON_APPS / START_PROGRAMS 即可。
 */
export const APPS: Record<string, AppDefinition> = {
  home: {
    id: "home",
    title: "AstarCup 主页",
    label: "AstarCup 主页",
    icon: "browser",
    width: 880,
    height: 700,
    minWidth: 600,
    minHeight: 520,
    component: HomeApp,
  },
  news: {
    id: "news",
    title: "资讯",
    icon: "news",
    width: 780,
    height: 580,
    minWidth: 480,
    minHeight: 360,
    component: NewsApp,
  },
  schedule: {
    id: "schedule",
    title: "赛程",
    icon: "schedule",
    width: 880,
    height: 580,
    minWidth: 560,
    minHeight: 360,
    component: ScheduleApp,
  },
  players: {
    id: "players",
    title: "选手",
    icon: "players",
    width: 820,
    height: 580,
    minWidth: 520,
    minHeight: 360,
    component: PlayersApp,
  },
  mappool: {
    id: "mappool",
    title: "图池",
    icon: "mappool",
    width: 960,
    height: 640,
    minWidth: 640,
    minHeight: 420,
    component: MappoolApp,
  },
  guide: {
    id: "guide",
    title: "手册",
    icon: "book",
    width: 860,
    height: 660,
    minWidth: 560,
    minHeight: 420,
    component: GuideApp,
  },
  history: {
    id: "history",
    title: "历届",
    icon: "trophy",
    width: 920,
    height: 620,
    minWidth: 600,
    minHeight: 420,
    component: HistoryApp,
  },
  contact: {
    id: "contact",
    title: "联系我们",
    icon: "mail",
    width: 880,
    height: 600,
    minWidth: 560,
    minHeight: 380,
    component: ContactApp,
  },
  register: {
    id: "register",
    title: "报名",
    icon: "register",
    width: 760,
    height: 640,
    minWidth: 500,
    minHeight: 420,
    component: RegisterApp,
  },
  account: {
    id: "account",
    title: "个人中心",
    icon: "user",
    width: 820,
    height: 660,
    minWidth: 560,
    minHeight: 420,
    component: AccountApp,
  },
  admin: {
    id: "admin",
    title: "事务后台",
    icon: "admin",
    width: 1160,
    height: 720,
    minWidth: 800,
    minHeight: 520,
    component: AdminApp,
  },
  mycomputer: {
    id: "mycomputer",
    title: "我的电脑",
    icon: "computer",
    width: 860,
    height: 560,
    minWidth: 560,
    minHeight: 380,
    component: MyComputerApp,
  },
  notepad: {
    id: "notepad",
    title: "记事本 - 未命名.txt",
    label: "记事本",
    icon: "notepad",
    width: 640,
    height: 480,
    minWidth: 360,
    minHeight: 260,
    component: NotepadApp,
  },
  display: {
    id: "display",
    title: "显示 属性",
    label: "显示 属性",
    icon: "display",
    width: 430,
    height: 470,
    resizable: false,
    minimizable: false,
    maximizable: false,
    dialog: true,
    component: DisplayApp,
  },
  run: {
    id: "run",
    title: "运行",
    label: "运行...",
    icon: "run",
    width: 390,
    height: 205,
    resizable: false,
    minimizable: false,
    maximizable: false,
    dialog: true,
    component: RunApp,
  },
  shutdown: {
    id: "shutdown",
    title: "关闭计算机",
    icon: "shutdown",
    width: 420,
    height: 250,
    resizable: false,
    minimizable: false,
    maximizable: false,
    dialog: true,
    component: ShutdownApp,
  },
  recycle: {
    id: "recycle",
    title: "回收站",
    icon: "recycle",
    width: 640,
    height: 440,
    minWidth: 460,
    minHeight: 300,
    component: RecycleApp,
  },
  about: {
    id: "about",
    title: "关于 AstarCup Retro",
    label: "关于 AstarCup Retro",
    icon: "about",
    width: 520,
    height: 400,
    resizable: false,
    minimizable: false,
    maximizable: false,
    dialog: true,
    component: AboutApp,
  },
};

/** 桌面图标顺序（单列，图标多时自动折到下一列） */
export const DESKTOP_ICON_APPS = [
  "mycomputer",
  "home",
  "news",
  "mappool",
  "schedule",
  "players",
  "history",
  "guide",
  "contact",
  "register",
  "account",
  "admin",
  "notepad",
  "display",
  "recycle",
];

/** 开始菜单左侧固定项目 */
export const START_PINNED = ["home", "news", "mappool", "schedule", "players"];

/** 开始菜单「所有程序」列表 */
export const START_PROGRAMS = [
  "home",
  "news",
  "guide",
  "mappool",
  "schedule",
  "players",
  "history",
  "contact",
  "register",
  "account",
  "admin",
  "mycomputer",
  "notepad",
  "display",
  "recycle",
  "about",
];

interface LauncherValue {
  openApp: (appId: string, props?: Record<string, unknown>) => void;
}

const LauncherContext = createContext<LauncherValue | undefined>(undefined);

export function LauncherProvider({ children }: { children: ReactNode }) {
  const wm = useWindowManager();

  const openApp = useCallback(
    (appId: string, props?: Record<string, unknown>) => {
      const def = APPS[appId];
      if (!def) return;
      const existing = wm.windows.find((w) => w.appId === appId);
      if (existing) {
        if (props) wm.setProps(existing.id, props);
        wm.focusWindow(existing.id);
        return;
      }
      wm.createWindow({
        appId,
        title: def.title,
        icon: def.icon,
        width: def.width,
        height: def.height,
        minWidth: def.minWidth,
        minHeight: def.minHeight,
        resizable: def.resizable,
        minimizable: def.minimizable,
        maximizable: def.maximizable,
        closable: def.closable,
        dialog: def.dialog,
        props: props ?? {},
      });
    },
    [wm],
  );

  const value = useMemo<LauncherValue>(() => ({ openApp }), [openApp]);

  return <LauncherContext.Provider value={value}>{children}</LauncherContext.Provider>;
}

export function useLauncher(): LauncherValue {
  const ctx = useContext(LauncherContext);
  if (!ctx) throw new Error("useLauncher must be used within LauncherProvider");
  return ctx;
}
