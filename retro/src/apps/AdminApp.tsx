import { useMemo, useState, type ComponentType } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import AssignmentsPanel from "@/apps/admin/AssignmentsPanel";
import ContentPanel from "@/apps/admin/ContentPanel";
import MappoolPanel from "@/apps/admin/MappoolPanel";
import MatchupsPanel from "@/apps/admin/MatchupsPanel";
import OverviewPanel from "@/apps/admin/OverviewPanel";
import ReplaysPanel from "@/apps/admin/ReplaysPanel";
import RoomsPanel from "@/apps/admin/RoomsPanel";
import SchedulesPanel from "@/apps/admin/SchedulesPanel";
import SettingsPanel from "@/apps/admin/SettingsPanel";
import StaffPanel from "@/apps/admin/StaffPanel";
import TasksPanel from "@/apps/admin/TasksPanel";
import UsersPanel from "@/apps/admin/UsersPanel";
import { useSystem } from "@/lib/system";
import { CATEGORY_LABEL, seasonLabel } from "@/lib/types";

interface AdminTab {
  key: string;
  label: string;
  Comp: ComponentType;
}

const SECTIONS: { label?: string; items: AdminTab[] }[] = [
  { items: [{ key: "overview", label: "概览", Comp: OverviewPanel }] },
  {
    label: "图池",
    items: [
      { key: "mappool", label: "选图管理", Comp: MappoolPanel },
      { key: "replays", label: "回放收集", Comp: ReplaysPanel },
    ],
  },
  {
    label: "比赛管理",
    items: [
      { key: "schedules", label: "比赛预约", Comp: SchedulesPanel },
      { key: "matchups", label: "对战列表", Comp: MatchupsPanel },
      { key: "rooms", label: "房间管理", Comp: RoomsPanel },
      { key: "assignments", label: "房间加入", Comp: AssignmentsPanel },
    ],
  },
  {
    label: "用户与内容",
    items: [
      { key: "users", label: "用户管理", Comp: UsersPanel },
      { key: "content", label: "内容管理", Comp: ContentPanel },
      { key: "staff", label: "工作人员", Comp: StaffPanel },
    ],
  },
  {
    label: "系统",
    items: [
      { key: "tasks", label: "计划任务", Comp: TasksPanel },
      { key: "settings", label: "系统设置", Comp: SettingsPanel },
    ],
  },
];

const TABS = SECTIONS.flatMap((section) => section.items);
const TAB_STORAGE_KEY = "retro-admin-tab";

export default function AdminApp() {
  const { user, authLoading, permissions, login, settings } = useSystem();
  const [active, setActive] = useState(() => {
    try {
      const saved = localStorage.getItem(TAB_STORAGE_KEY);
      return saved && TABS.some((tab) => tab.key === saved) ? saved : "overview";
    } catch {
      return "overview";
    }
  });
  const [refreshKey, setRefreshKey] = useState(0);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const selectTab = (key: string) => {
    setActive(key);
    try {
      localStorage.setItem(TAB_STORAGE_KEY, key);
    } catch {
      /* ignore */
    }
  };
  const currentInfo = useMemo(() => {
    const season = seasonLabel(settings, settings?.current_season) || "-";
    const stageKey = String(settings?.current_season_stage ?? "");
    const stage = CATEGORY_LABEL[stageKey] ?? stageKey.toUpperCase() ?? "-";
    return `${season} · ${stage || "-"}`;
  }, [settings]);

  const handleLogin = async () => {
    setLoginBusy(true);
    setLoginError(null);
    const err = await login();
    if (err) {
      setLoginError(err);
      setLoginBusy(false);
    }
  };

  if (authLoading) {
    return (
      <div className="app admin-app">
        <LoadingPane text="正在检查权限…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app admin-app">
        <div className="admin-denied">
          <XpIcon name="admin" size={48} />
          <div className="xp-muted">未登录</div>
          <button
            type="button"
            className="xp-btn xp-btn--primary"
            disabled={loginBusy}
            onClick={() => void handleLogin()}
          >
            {loginBusy ? "正在跳转…" : "使用 osu! 登录"}
          </button>
          {loginError && <div className="xp-error">{loginError}</div>}
        </div>
      </div>
    );
  }

  if (!permissions?.isadmin) {
    return (
      <div className="app admin-app">
        <div className="admin-denied">
          <XpIcon name="admin" size={48} />
          <div>没有访问权限</div>
        </div>
      </div>
    );
  }

  const def = TABS.find((tab) => tab.key === active) ?? TABS[0];
  const Active = def.Comp;

  return (
    <div className="app admin-app">
      <nav className="admin-sidebar" aria-label="事务后台">
        <div className="admin-sidebar__user">
          <UserAvatar src={user.avatarUrl} size={30} alt={user.username} />
          <div>
            <strong>{user.username}</strong>
            <span>{permissions.isadmin ? "管理员" : "工作人员"}</span>
          </div>
        </div>
        {SECTIONS.map((section, index) => (
          <div key={section.label ?? index} className="admin-sidebar__group">
            {section.label && <div className="admin-sidebar__label">{section.label}</div>}
            {section.items.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`admin-sidebar__item ${active === tab.key ? "is-active" : ""}`}
                onClick={() => selectTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="admin-main">
        <div className="app-toolbar">
          <span className="app-toolbar__title">
            <XpIcon name="admin" size={16} />
            {def.label}
          </span>
          <span className="app-toolbar__spacer" />
          <span className="admin-toolbar-current">{currentInfo}</span>
          <button
            type="button"
            className="xp-btn xp-btn--small"
            onClick={() => setRefreshKey((v) => v + 1)}
          >
            刷新
          </button>
        </div>
        <div className="admin-content">
          <Active key={`${active}-${refreshKey}`} />
        </div>
      </div>
    </div>
  );
}
