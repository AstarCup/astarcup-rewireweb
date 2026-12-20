import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarClock,
  DoorOpen,
  Gavel,
  History,
  House,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  Newspaper,
  Radio,
  Settings,
  Swords,
  Users,
  Timer,
  UserCog,
} from "lucide-react";
import { useApp } from "@/lib/app-context";
import { useStoredState } from "@/hooks/useStoredState";
import { cn } from "@/lib/utils";
import { safeLocalStorage } from "@/lib/storage";
import { LoadingBlock } from "@/components/paper/feedback";
import { EmptyState } from "@/components/paper/paper";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import ThemeToggle from "@/components/layout/ThemeToggle";
import OverviewManagement from "@/components/staff/OverviewManagement";
import MatchScheduleManagement from "@/components/staff/MatchScheduleManagement";
import StreamingManagement from "@/components/staff/StreamingManagement";
import MapSelectionManagement from "@/components/staff/MapSelectionManagement";
import ReplayCollectionManagement from "@/components/staff/ReplayCollectionManagement";
import RoomManagement from "@/components/staff/RoomManagement";
import MatchupManagement from "@/components/staff/MatchupManagement";
import UserManagement from "@/components/staff/UserManagement";
import SettingsManagement from "@/components/staff/SettingsManagement";
import TaskScheduleManagement from "@/components/staff/TaskScheduleManagement";
import StaffListManagement from "@/components/staff/StaffListManagement";
import ContentManagement from "@/components/staff/ContentManagement";
import RefereeConsole from "@/components/staff/RefereeConsole";

/** 四套邮票油墨，对应 staff-cartoon.css 中的色票 */
type Tone = "rose" | "teal" | "yellow" | "blue";

const TABS = [
  {
    key: "overview",
    label: "概览",
    tone: "rose" as Tone,
    Icon: LayoutDashboard,
    Comp: OverviewManagement,
  },
  {
    key: "mappool",
    label: "选图管理",
    tone: "blue" as Tone,
    Icon: MapIcon,
    Comp: MapSelectionManagement,
  },
  {
    key: "replays",
    label: "回放收集",
    tone: "teal" as Tone,
    Icon: History,
    Comp: ReplayCollectionManagement,
  },
  {
    key: "schedules",
    label: "比赛预约管理",
    tone: "yellow" as Tone,
    Icon: CalendarClock,
    Comp: MatchScheduleManagement,
  },
  {
    key: "matchups",
    label: "对战列表",
    tone: "rose" as Tone,
    Icon: Swords,
    Comp: MatchupManagement,
  },
  {
    key: "rooms",
    label: "房间管理",
    tone: "blue" as Tone,
    Icon: DoorOpen,
    Comp: RoomManagement,
  },
  {
    key: "referee",
    label: "裁判控制台",
    tone: "teal" as Tone,
    Icon: Gavel,
    Comp: RefereeConsole,
  },
  {
    key: "streaming",
    label: "房间加入",
    tone: "yellow" as Tone,
    Icon: Radio,
    Comp: StreamingManagement,
  },
  {
    key: "users",
    label: "用户管理",
    tone: "teal" as Tone,
    Icon: Users,
    Comp: UserManagement,
  },
  {
    key: "content",
    label: "内容管理",
    tone: "blue" as Tone,
    Icon: Newspaper,
    Comp: ContentManagement,
  },
  {
    key: "stafflist",
    label: "工作人员",
    tone: "rose" as Tone,
    Icon: UserCog,
    Comp: StaffListManagement,
  },
  {
    key: "tasks",
    label: "计划任务",
    tone: "teal" as Tone,
    Icon: Timer,
    Comp: TaskScheduleManagement,
  },
  {
    key: "settings",
    label: "系统设置",
    tone: "blue" as Tone,
    Icon: Settings,
    Comp: SettingsManagement,
  },
] as const;

type TabKey = (typeof TABS)[number]["key"];

/** 这些面板保留实时连接或未保存草稿，切到其他 Tab 时只隐藏、不卸载 */
const KEEP_ALIVE_TABS: ReadonlySet<TabKey> = new Set<TabKey>(["referee", "settings"]);

const TAB_MAP = new Map(TABS.map((t) => [t.key, t]));

/** 管理菜单的分组 */
const MENU_SECTIONS: { label: string; items: TabKey[] }[] = [
  { label: "总览", items: ["overview"] },
  { label: "图池与回放", items: ["mappool", "replays"] },
  { label: "比赛管理", items: ["schedules", "matchups", "rooms", "referee", "streaming"] },
  { label: "内容与系统", items: ["users", "content", "stafflist", "tasks", "settings"] },
];

const STORAGE_KEY = "staff-dashboard-active-tab";
const TOOL_STAMP = "stamp-button staff-tool-stamp";

/** 顶栏入口：打开管理菜单 */
function StaffMenuButton() {
  const { setMobileOpen, mobileOpen } = useSidebar();
  return (
    <button
      type="button"
      onClick={() => setMobileOpen(true)}
      className={cn(TOOL_STAMP, "staff-tool-stamp--rose")}
      aria-label="打开管理菜单"
      title="管理菜单"
      aria-controls="staff-mobile-nav"
      aria-expanded={mobileOpen}
    >
      <Menu className="h-5 w-5" />
    </button>
  );
}

/** 管理菜单：分组目录 + 当前页标记 */
function StaffDrawerContent({
  activeKey,
  onSelect,
}: {
  activeKey: TabKey;
  onSelect: (key: TabKey) => void;
}) {
  const { setMobileOpen } = useSidebar();

  const pick = (key: TabKey) => {
    onSelect(key);
    setMobileOpen(false);
  };

  return (
    <SidebarContent className="staff-drawer-content">
      {MENU_SECTIONS.map((section) => (
        <section key={section.label} className="staff-album-group">
          <div className="staff-album-group__label">{section.label}</div>
          {section.items.map((key) => {
            const t = TAB_MAP.get(key)!;
            const active = activeKey === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => pick(key)}
                aria-current={active ? "page" : undefined}
                className={cn("staff-album-row", `staff-tone-${t.tone}`, active && "is-active")}
              >
                <span
                  className={cn("stamp-button staff-menu-stamp", `staff-tone-${t.tone}`)}
                  aria-hidden
                >
                  <t.Icon className="staff-menu-stamp__icon" />
                </span>
                <span className="staff-album-row__label">{t.label}</span>
                <span className="staff-album-row__mark" aria-hidden>
                  {active ? "★" : "→"}
                </span>
              </button>
            );
          })}
        </section>
      ))}
    </SidebarContent>
  );
}

export default function StaffDashboardPage() {
  const { user, permissions, loading } = useApp();
  const isAdmin = !!permissions?.isadmin && !!user;

  const [activeTab, setActiveTab] = useStoredState<string>(STORAGE_KEY, "overview", {
    storage: safeLocalStorage,
  });
  const active = TABS.find((t) => t.key === activeTab) ?? TABS[0];
  const selectTab = (key: TabKey) => setActiveTab(key);
  const [mountedKeepAlive, setMountedKeepAlive] = useState<Set<TabKey>>(
    () => new Set<TabKey>(KEEP_ALIVE_TABS.has(active.key) ? [active.key] : []),
  );

  useEffect(() => {
    if (!KEEP_ALIVE_TABS.has(active.key)) return;
    setMountedKeepAlive((prev) => {
      if (prev.has(active.key)) return prev;
      const next = new Set(prev);
      next.add(active.key);
      return next;
    });
  }, [active.key]);

  // 裁判 OAuth 回跳固定落在 /staff-dashboard?ref_bound=1 / ref_error=...，
  // 回到后台后自动切到裁判控制台，由裁判页统一提示并清理查询参数。
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("ref_bound") || params.has("ref_error")) {
      setActiveTab("referee");
    }
  }, [setActiveTab]);

  if (loading) {
    return (
      <div className="min-h-screen bg-(--pc-paper)">
        <LoadingBlock label="加载会话中…" />
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-(--pc-paper)">
        <div className="mx-auto max-w-2xl px-4 py-12">
          <EmptyState
            title="没有访问权限"
            action={
              <Button asChild variant="teal" className="px-5">
                <Link to="/player-info">返回个人信息页</Link>
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const ActiveComp = active.Comp;
  const activeIsKeepAlive = KEEP_ALIVE_TABS.has(active.key);
  const persistentKeys = activeIsKeepAlive
    ? new Set<TabKey>([...mountedKeepAlive, active.key])
    : mountedKeepAlive;

  return (
    <SidebarProvider className="staff-shell">
      <Sidebar side="left" variant="sheet" sheetId="staff-mobile-nav">
        <SidebarHeader className="staff-drawer-head">
          <div className="staff-drawer-head__row">
            <h2 className="staff-drawer-head__title">管理菜单</h2>
          </div>
          <div className="staff-drawer-head__meta">AstarCup 管理后台</div>
        </SidebarHeader>
        <StaffDrawerContent activeKey={active.key} onSelect={selectTab} />
      </Sidebar>

      <SidebarInset>
        <div className="staff-stage">
          <header className="staff-masthead">
            <div className="staff-masthead__brand">
              <StaffMenuButton />
              <div className="staff-masthead__copy">
                <div className="staff-masthead__eyebrow">AstarCup</div>
                <h1 className="staff-masthead__title">管理后台</h1>
              </div>
            </div>

            <div className="staff-masthead__tools">
              <Link
                to="/"
                aria-label="返回首页"
                title="返回首页"
                className={cn(TOOL_STAMP, "staff-tool-stamp--paper")}
              >
                <House className="h-5 w-5" />
              </Link>
              <ThemeToggle className={cn(TOOL_STAMP, "staff-tool-stamp--yellow")} />
            </div>
          </header>

          <div className="staff-workbench">
            {Array.from(persistentKeys).map((key) => {
              const tab = TAB_MAP.get(key);
              if (!tab) return null;
              const Comp = tab.Comp;
              const visible = active.key === key;
              return (
                <div
                  key={key}
                  className={cn("staff-tab-panel", !visible && "hidden")}
                  aria-hidden={!visible}
                  inert={!visible}
                >
                  <Comp />
                </div>
              );
            })}
            {!activeIsKeepAlive && (
              <div key={active.key} className="staff-tab-panel">
                <ActiveComp />
              </div>
            )}
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
