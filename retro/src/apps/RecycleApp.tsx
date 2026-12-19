import { useState } from "react";
import XpMenuBar, { type XpMenu } from "@/components/ui/XpMenuBar";
import { XpIcon } from "@/components/icons/XpIcon";
import { useLauncher, type AppProps } from "@/lib/app-registry";
import { useWindowManager } from "@/lib/window-manager";

export default function RecycleApp({ winId }: AppProps) {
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
        { label: "撤消(U)", shortcut: "Ctrl+Z", disabled: true },
        { label: "剪切(T)", shortcut: "Ctrl+X", disabled: true },
        { label: "复制(C)", shortcut: "Ctrl+C", disabled: true },
        { label: "粘贴(P)", shortcut: "Ctrl+V", disabled: true },
      ],
    },
    {
      label: "查看(V)",
      items: [{ label: "刷新(R)", onClick: refresh }],
    },
    {
      label: "帮助(H)",
      items: [{ label: "关于 Astracup Retro", onClick: () => openApp("about") }],
    },
  ];

  return (
    <div className="app explorer-app">
      <XpMenuBar menus={menus} label="回收站菜单" />
      <div className="explorer-toolbar">
        <button type="button" className="explorer-tool" disabled>
          清空回收站
        </button>
        <span className="explorer-toolbar__sep" />
        <button type="button" className="explorer-tool" disabled>
          还原所有项目
        </button>
        <span className="explorer-toolbar__sep" />
        <button type="button" className="explorer-tool" onClick={refresh}>
          刷新
        </button>
      </div>
      <div className="explorer-address">
        <span className="explorer-address__label">地址(D)</span>
        <span className="explorer-address__box">
          <XpIcon name="recycle" size={16} />
          回收站
        </span>
      </div>
      <div className="explorer-main">
        <aside className="explorer-pane">
          <div className="explorer-pane__head">回收站任务</div>
          <span className="explorer-pane__disabled">清空回收站</span>
          <span className="explorer-pane__disabled">还原所有项目</span>
          <div className="explorer-pane__head">其它位置</div>
          <button
            type="button"
            className="explorer-pane__link"
            onClick={() => openApp("mycomputer")}
          >
            我的电脑
          </button>
          <div className="explorer-pane__head">详细信息</div>
          <div className="explorer-pane__detail">回收站</div>
        </aside>
        <div
          key={refreshTick}
          className={`explorer-content recycle-empty${refreshing ? " is-refreshing" : ""}`}
        >
          <XpIcon name="recycle" size={64} />
          <strong>此文件夹为空</strong>
        </div>
      </div>
    </div>
  );
}
