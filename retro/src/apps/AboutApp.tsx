import { XpIcon } from "@/components/icons/XpIcon";
import SiteFooter from "@/components/ui/SiteFooter";
import { useLauncher, type AppProps } from "@/lib/app-registry";
import { useWindowManager } from "@/lib/window-manager";

export default function AboutApp({ winId }: AppProps) {
  const { openApp } = useLauncher();
  const { closeWindow } = useWindowManager();

  return (
    <div className="app about-app">
      <div className="about-head">
        <XpIcon name="flag" size={56} />
        <div>
          <h1>AstarCup Retro</h1>
          <p>Windows XP Luna 风格桌面</p>
        </div>
      </div>
      <div className="about-body app-scroll">
        <p>
          AstarCup 主题的 Windows XP 复古桌面，数据来自 rino.ink。
        </p>
        <SiteFooter />
      </div>
      <div className="dialog-buttons">
        <button type="button" className="xp-btn" onClick={() => openApp("mycomputer")}>
          打开我的电脑
        </button>
        <button type="button" className="xp-btn xp-btn--primary" onClick={() => closeWindow(winId)}>
          确定
        </button>
      </div>
    </div>
  );
}
