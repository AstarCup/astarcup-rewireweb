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

const TABS = [
  {
    key: "overview",
    label: "概览",
    Icon: LayoutDashboard,
    color: "text-pc-primary",
    Comp: OverviewManagement,
  },
  {
    key: "mappool",
    label: "选图管理",
    Icon: MapIcon,
    color: "text-pc-blue",
    Comp: MapSelectionManagement,
  },
  {
    key: "replays",
    label: "回放收集",
    Icon: History,
    color: "text-pc-teal",
    Comp: ReplayCollectionManagement,
  },
  { key: "users", label: "用户管理", Icon: Users, color: "text-pc-teal", Comp: UserManagement },
  {
    key: "matchups",
    label: "对战列表",
    Icon: Swords,
    color: "text-pc-primary",
    Comp: MatchupManagement,
  },
  {
    key: "rooms",
    label: "房间管理",
    Icon: DoorOpen,
    color: "text-pc-yellow",
    Comp: RoomManagement,
  },
  {
    key: "referee",
    label: "裁判控制台",
    Icon: Gavel,
    color: "text-pc-primary",
    Comp: RefereeConsole,
  },
  {
    key: "schedules",
    label: "比赛预约管理",
    Icon: CalendarClock,
    color: "text-pc-blue",
    Comp: MatchScheduleManagement,
  },
  {
    key: "streaming",
    label: "房间加入",
    Icon: Radio,
    color: "text-pc-yellow",
    Comp: StreamingManagement,
  },
  {
    key: "content",
    label: "内容管理",
    Icon: Newspaper,
    color: "text-pc-blue",
    Comp: ContentManagement,
  },
  {
    key: "settings",
    label: "系统设置",
    Icon: Settings,
    color: "text-pc-slate",
    Comp: SettingsManagement,
  },
  {
    key: "tasks",
    label: "计划任务",
    Icon: Timer,
    color: "text-pc-teal",
    Comp: TaskScheduleManagement,
  },
  {
    key: "stafflist",
    label: "工作人员",
    Icon: UserCog,
    color: "text-pc-primary",
    Comp: StaffListManagement,
  },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const TAB_MAP = new Map(TABS.map((t) => [t.key, t]));

/** 侧边栏分组（桌面静态侧栏与移动抽屉共用一份数据源，杜绝漏项） */
const SIDEBAR_SECTIONS: { label?: string; items: TabKey[] }[] = [
  { items: ["overview"] },
  { items: ["mappool", "replays"] },
  { label: "比赛管理", items: ["schedules", "matchups", "rooms", "referee", "streaming"] },
  { items: ["users", "content", "stafflist", "tasks", "settings"] },
];

const STORAGE_KEY = "staff-dashboard-active-tab";

/** 打开侧滑管理菜单抽屉（全断点统一入口，仅图标） */
function StaffMenuButton() {
  const { setMobileOpen } = useSidebar();
  return (
    <button
      type="button"
      onClick={() => setMobileOpen(true)}
      className="grid h-11 w-11 place-items-center rounded-xl text-(--pc-ink) transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 active:translate-y-0.5"
      aria-label="打开管理菜单"
      title="管理菜单"
    >
      <Menu className="h-4 w-4 text-pc-primary" />
    </button>
  );
}

/** 侧栏卡片式入口（与首页移动端导航一致：图标在上、文字在下） */
const STAFF_CARD_CLASS =
  "h-auto min-h-20 flex-col items-start justify-start gap-2 overflow-visible rounded-2xl px-3 py-3 " +
  "data-[active=false]:border-(--pc-border) data-[active=false]:bg-(--pc-paper) " +
  "data-[active=false]:shadow-[2px_2px_0px_rgba(0,0,0,0.05)]";

/** 侧栏菜单：双列卡片网格，选中后自动收起抽屉 */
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
              {/* 双列卡片网格，替代竖排列表 */}
              <SidebarMenu className="grid grid-cols-2 gap-2">
                {section.items.map((key, i) => {
                  const t = TAB_MAP.get(key)!;
                  // 仅最后一组补位跨两列；前面分组的末项保持半宽
                  const wide =
                    index === SIDEBAR_SECTIONS.length - 1 &&
                    i === section.items.length - 1 &&
                    section.items.length % 2 === 1;
                  return (
                    <SidebarMenuItem key={key} className={wide ? "col-span-2" : undefined}>
                      <SidebarMenuButton
                        isActive={activeKey === key}
                        onClick={() => pick(key)}
                        className={STAFF_CARD_CLASS}
                      >
                        <t.Icon className={cn("h-5 w-5 shrink-0", activeKey !== key && t.color)} />
                        <span className="text-sm">{t.label}</span>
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

  const [activeTab, setActiveTab] = useStoredState<string>(STORAGE_KEY, "overview", {
    storage: localStorage,
  });
  const selectTab = (key: TabKey) => setActiveTab(key);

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
      <Sidebar side="left" variant="sheet" hideCloseButton>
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
          {/* 顶栏：左=管理菜单，右=返回首页 + 亮暗切换；全部无边框图标按钮，统一尺寸 */}
          <div className="mb-4 flex items-center justify-between gap-2">
            <StaffMenuButton />
            <div className="flex items-center gap-1">
              <Link
                to="/"
                aria-label="返回首页"
                title="返回首页"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-(--pc-slate) transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 hover:text-pc-primary"
              >
                <House className="h-5 w-5" />
              </Link>
              <ThemeToggle borderless />
            </div>
          </div>

          <div key={activeTab}>
            <ActiveComp />
          </div>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
