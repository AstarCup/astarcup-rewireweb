import { useEffect, useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { useLauncher } from "@/lib/app-registry";
import { site } from "@/lib/site";
import { useWindowManager } from "@/lib/window-manager";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function clockText(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function clockTitle(d: Date): string {
  try {
    return `${d.toLocaleDateString("zh-CN", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    })} ${clockText(d)}`;
  } catch {
    return clockText(d);
  }
}

export default function Taskbar({
  startOpen,
  onToggleStart,
}: {
  startOpen: boolean;
  onToggleStart: () => void;
}) {
  const { windows, activeId, toggleMinimize, showDesktop } = useWindowManager();
  const { openApp } = useLauncher();
  const [now, setNow] = useState(() => new Date());
  // XP 中对话框/属性表不占任务栏按钮
  const tasks = windows.filter((w) => w.minimizable);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <footer className="taskbar" role="contentinfo">
      <button
        type="button"
        className={`startbtn ${startOpen ? "is-open" : ""}`}
        aria-haspopup="menu"
        aria-expanded={startOpen}
        onClick={onToggleStart}
      >
        <XpIcon name="flag" size={24} />
        <span>开始</span>
      </button>

      <div className="taskbar__quick">
        <button
          type="button"
          className="taskbar__quickbtn"
          title="启动 Internet Explorer（AstarCup 主页）"
          aria-label="打开 AstarCup 主页"
          onClick={() => openApp("home")}
        >
          <XpIcon name="browser" size={18} />
        </button>
        <button
          type="button"
          className="taskbar__quickbtn"
          title="显示桌面"
          aria-label="显示桌面（再次点击恢复窗口）"
          onClick={showDesktop}
        >
          <XpIcon name="desktop" size={18} />
        </button>
      </div>
      <div className="taskbar__sep" />

      <div className="taskbar__tasks">
        {tasks.map((w) => {
          const active = activeId === w.id && !w.minimized;
          return (
            <button
              key={w.id}
              type="button"
              className={`taskbtn ${active ? "is-active" : ""} ${w.minimized ? "is-minimized" : ""}`}
              title={w.title}
              onClick={() => toggleMinimize(w.id)}
            >
              <XpIcon name={w.icon} size={16} />
              <span className="taskbtn__label">{w.title}</span>
            </button>
          );
        })}
      </div>

      <div className="taskbar__tray">
        <a className="taskbar__switch" href={site.urls.main} title="切换到新版 AstarCup">
          <XpIcon name="browser" size={14} />
          <span>返回新版</span>
        </a>
        <span className="taskbar__trayicon" title="音量">
          <XpIcon name="volume" size={15} />
        </span>
        <span className="taskbar__trayicon" title="安全中心">
          <XpIcon name="shield" size={15} />
        </span>
        <span className="taskbar__clock" title={clockTitle(now)}>
          {clockText(now)}
        </span>
      </div>
    </footer>
  );
}
