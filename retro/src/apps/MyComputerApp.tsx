import { useState } from "react";
import XpMenuBar, { type XpMenu } from "@/components/ui/XpMenuBar";
import { XpIcon, type XpIconName } from "@/components/icons/XpIcon";
import { useLauncher, type AppProps } from "@/lib/app-registry";
import { useWindowManager } from "@/lib/window-manager";

const FOLDER_APPS: { id: string; label: string; icon: XpIconName }[] = [
  { id: "home", label: "Astracup 主页", icon: "browser" },
  { id: "news", label: "资讯", icon: "news" },
  { id: "mappool", label: "图池", icon: "mappool" },
  { id: "schedule", label: "赛程", icon: "schedule" },
  { id: "players", label: "选手", icon: "players" },
  { id: "history", label: "历届", icon: "trophy" },
  { id: "guide", label: "手册", icon: "book" },
  { id: "contact", label: "联系我们", icon: "mail" },
  { id: "register", label: "报名", icon: "register" },
  { id: "account", label: "个人中心", icon: "user" },
  { id: "admin", label: "事务后台", icon: "admin" },
  { id: "notepad", label: "记事本", icon: "notepad" },
  { id: "display", label: "显示 属性", icon: "display" },
];

export default function MyComputerApp({ winId }: AppProps) {
  const { openApp } = useLauncher();
  const { closeWindow } = useWindowManager();
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = () => {
    setRefreshTick((value) => value + 1);
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 180);
  };

  const menus: XpMenu[] = [
    {
      label: "文件(F)",
      items: [
        { label: "关闭(C)", shortcut: "Alt+F4", onClick: () => closeWindow(winId) },
      ],
    },
    {
      label: "编辑(E)",
      items: [
        { label: "剪切(T)", shortcut: "Ctrl+X", disabled: true },
        { label: "复制(C)", shortcut: "Ctrl+C", disabled: true },
        { label: "粘贴(P)", shortcut: "Ctrl+V", disabled: true },
        "separator",
        { label: "全选(A)", shortcut: "Ctrl+A", disabled: true },
      ],
    },
    {
      label: "查看(V)",
      items: [{ label: "刷新(R)", onClick: refresh }],
    },
    {
      label: "收藏(A)",
      items: [{ label: "添加到收藏夹(A)", disabled: true }],
    },
    {
      label: "工具(T)",
      items: [{ label: "显示属性(P)", onClick: () => openApp("display") }],
    },
    {
      label: "帮助(H)",
      items: [{ label: "关于 Astracup Retro", onClick: () => openApp("about") }],
    },
  ];

  return (
    <div className="app explorer-app">
      <XpMenuBar menus={menus} label="我的电脑菜单" />
      <div className="explorer-toolbar">
        <button type="button" className="explorer-tool" disabled>
          ← 后退
        </button>
        <button type="button" className="explorer-tool" disabled>
          前进 →
        </button>
        <button type="button" className="explorer-tool" disabled>
          ↑ 向上
        </button>
        <span className="explorer-toolbar__sep" />
        <button type="button" className="explorer-tool" onClick={() => openApp("about")}>
          <XpIcon name="about" size={16} />
          系统信息
        </button>
        <button type="button" className="explorer-tool" onClick={() => openApp("display")}>
          <XpIcon name="display" size={16} />
          显示属性
        </button>
        <span className="explorer-toolbar__sep" />
        <button type="button" className="explorer-tool" onClick={refresh}>
          刷新
        </button>
      </div>
      <div className="explorer-address">
        <span className="explorer-address__label">地址(D)</span>
        <span className="explorer-address__box">
          <XpIcon name="computer" size={16} />
          我的电脑
        </span>
        <button type="button" className="explorer-address__go" onClick={refresh}>
          转到
        </button>
      </div>
      <div className="explorer-main">
        <aside className="explorer-pane">
          <div className="explorer-pane__head">系统任务</div>
          <button type="button" className="explorer-pane__link" onClick={() => openApp("about")}>
            查看系统信息
          </button>
          <button type="button" className="explorer-pane__link" onClick={() => openApp("display")}>
            更改桌面背景
          </button>
          <div className="explorer-pane__head">其它位置</div>
          <button type="button" className="explorer-pane__link" onClick={() => openApp("notepad")}>
            我的文档（记事本）
          </button>
          <button type="button" className="explorer-pane__link" onClick={() => openApp("recycle")}>
            回收站
          </button>
          <div className="explorer-pane__head">详细信息</div>
          <div className="explorer-pane__detail">
            <strong>我的电脑</strong>
            <br />
            系统文件夹
          </div>
        </aside>

        <div
          key={refreshTick}
          className={`explorer-content app-scroll${refreshing ? " is-refreshing" : ""}`}
        >
          <div className="explorer-group">硬盘</div>
          <button type="button" className="explorer-item" onClick={() => openApp("about")}>
            <XpIcon name="drive" size={38} />
            <span className="explorer-item__text">
              <strong>本地磁盘 (C:)</strong>
              <small>系统盘</small>
            </span>
          </button>

          <div className="explorer-group">Astracup 应用</div>
          <div className="explorer-grid">
            {FOLDER_APPS.map((app) => (
              <button
                key={app.id}
                type="button"
                className="explorer-item explorer-item--grid"
                onClick={() => openApp(app.id)}
              >
                <XpIcon name={app.icon} size={40} />
                <span className="explorer-item__text">
                  <strong>{app.label}</strong>
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
