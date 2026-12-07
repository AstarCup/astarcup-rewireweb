import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarClock,
  DoorOpen,
  Gavel,
  History,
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
import { LoadingBlock } from "@/components/paper/feedback";
import { EmptyState } from "@/components/paper/paper";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarSeparator,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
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

const TABS = [
  { key: "overview", label: "概览", Icon: LayoutDashboard, Comp: OverviewManagement },
  { key: "mappool", label: "选图管理", Icon: MapIcon, Comp: MapSelectionManagement },
  { key: "replays", label: "回放收集", Icon: History, Comp: ReplayCollectionManagement },
  { key: "users", label: "用户管理", Icon: Users, Comp: UserManagement },
  { key: "matchups", label: "对战列表", Icon: Swords, Comp: MatchupManagement },
  { key: "rooms", label: "房间管理", Icon: DoorOpen, Comp: RoomManagement },
  { key: "referee", label: "裁判控制台", Icon: Gavel, Comp: RefereeConsole },
  { key: "schedules", label: "比赛预约管理", Icon: CalendarClock, Comp: MatchScheduleManagement },
  { key: "streaming", label: "房间加入", Icon: Radio, Comp: StreamingManagement },
  { key: "content", label: "内容管理", Icon: Newspaper, Comp: ContentManagement },
  { key: "settings", label: "系统设置", Icon: Settings, Comp: SettingsManagement },
  { key: "tasks", label: "计划任务", Icon: Timer, Comp: TaskScheduleManagement },
  { key: "stafflist", label: "工作人员", Icon: UserCog, Comp: StaffListManagement },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const TAB_MAP = new Map(TABS.map((t) => [t.key, t]));

/** 侧边栏分组（桌面静态侧栏与移动抽屉共用一份数据源，杜绝漏项） */
const SIDEBAR_SECTIONS: { label?: string; items: TabKey[] }[] = [
  { items: ["overview", "mappool", "replays"] },
  { label: "比赛管理", items: ["schedules", "matchups", "rooms", "referee", "users"] },
  { items: ["streaming", "content", "stafflist", "tasks", "settings"] },
];

const STORAGE_KEY = "staff-dashboard-active-tab";

/** 打开侧滑管理菜单抽屉（全断点统一入口） */
function StaffMenuButton() {
  const { setMobileOpen } = useSidebar();
  return (
    <button
      type="button"
      onClick={() => setMobileOpen(true)}
      className="inline-flex h-11 items-center gap-2 rounded-xl border-2 border-(--pc-border) bg-(--pc-white) px-4 text-sm font-bold text-(--pc-ink) shadow-[2px_2px_0px_rgba(0,0,0,0.06)] transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0.5"
      aria-label="打开管理菜单"
    >
      <Menu className="h-4 w-4 text-pc-primary" />
      管理菜单
    </button>
  );
}

/** 侧栏菜单：选中后自动收起抽屉 */
function StaffSidebarMenu({
  activeKey,
  onSelect,
}: {
  activeKey: string;
  onSelect: (key: TabKey) => void;
}) {
  const { setMobileOpen } = useSidebar();
  const pick = (key: TabKey) => {
    onSelect(key);
    setMobileOpen(false);
  };
  return (
    <SidebarContent>
      {SIDEBAR_SECTIONS.map((section, index) => (
        <div key={section.label ?? index}>
          {index > 0 && <SidebarSeparator />}
          <SidebarGroup>
            {section.label && <SidebarGroupLabel>{section.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {section.items.map((key) => {
                  const t = TAB_MAP.get(key)!;
                  return (
                    <SidebarMenuItem key={key}>
                      <SidebarMenuButton
                        isActive={activeKey === key}
                        onClick={() => pick(key)}
                        className={section.label ? "pl-4" : undefined}
                      >
                        <t.Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{t.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </div>
      ))}
    </SidebarContent>
  );
}

export default function StaffDashboardPage() {
  const { user, permissions, loading } = useApp();
  const isAdmin = !!permissions?.isadmin && !!user;

  const [activeTab, setActiveTab] = useState<string>(
    () => localStorage.getItem(STORAGE_KEY) || "overview",
  );
  const selectTab = (key: TabKey) => {
    setActiveTab(key);
    localStorage.setItem(STORAGE_KEY, key);
  };

  const active = TABS.find((t) => t.key === activeTab) ?? TABS[0];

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
              <Button
                asChild
                className="rounded-xl bg-pc-teal px-5 py-2.5 text-sm font-bold text-pc-cream shadow-[3px_3px_0px_rgba(0,0,0,0.1)]"
              >
                <Link to="/player-info">返回个人信息页</Link>
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const ActiveComp = active.Comp;

  return (
    <SidebarProvider className="bg-(--pc-paper)">
      {/* 侧边栏：全断点统一为侧滑抽屉（含全部 13 个 Tab），内容区始终全宽 */}
      <Sidebar side="left" variant="sheet">
        {/* 标题（避让抽屉右上角关闭按钮） */}
        <SidebarHeader className="pr-14">
          <span className="font-display block text-lg leading-tight font-black text-(--pc-ink)">
            管理后台
          </span>
        </SidebarHeader>

        <StaffSidebarMenu activeKey={active.key} onSelect={selectTab} />
      </Sidebar>

      <SidebarInset>
        <div className="w-full px-4 pt-6 pb-16 lg:px-8">
          {/* 顶栏：打开管理菜单抽屉 + 返回入口；模块标题由各管理组件自己渲染，这里不重复 */}
          <div className="mb-4 flex items-center justify-between gap-2">
            <StaffMenuButton />
            <Link
              to="/"
              className="shrink-0 text-xs font-bold text-(--pc-slate) underline underline-offset-4 hover:text-pc-primary"
            >
              返回首页
            </Link>
          </div>

          <div key={activeTab}>
            <ActiveComp />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
