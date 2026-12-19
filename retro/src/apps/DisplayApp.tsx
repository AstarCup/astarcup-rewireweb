import { useState } from "react";
import type { AppProps } from "@/lib/app-registry";
import { useSystem } from "@/lib/system";
import { useWindowManager } from "@/lib/window-manager";

const TABS = [
  { key: "theme", label: "主题" },
  { key: "desktop", label: "桌面" },
  { key: "settings", label: "设置" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const CURRENT_THEME = "Windows XP（Luna 蓝色）";

export default function DisplayApp({ winId }: AppProps) {
  const { closeWindow, workspace } = useWindowManager();
  const { wallpaper, wallpapers, setWallpaper } = useSystem();
  const [tab, setTab] = useState<TabKey>("desktop");
  const [selectedId, setSelectedId] = useState(wallpaper.id);

  const selected = wallpapers.find((w) => w.id === selectedId) ?? wallpaper;
  const dirty = selectedId !== wallpaper.id;
  const apply = () => {
    setWallpaper(selectedId);
  };

  return (
    <div className="app display-app">
      <div className="xp-tabs" role="tablist" aria-label="显示属性">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`xp-tab ${tab === t.key ? "is-active" : ""}`}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="display-panel">
        {tab === "theme" && (
          <>
            <div className="display-label" id="theme-list-label">
              窗口和按钮：
            </div>
            <div className="display-list" role="listbox" aria-labelledby="theme-list-label">
              <div className="display-list__item is-selected" role="option" aria-selected="true">
                {CURRENT_THEME}
              </div>
            </div>
          </>
        )}

        {tab === "desktop" && (
          <>
            <div className="display-preview">
              <div className="display-preview__monitor">
                <div
                  className="display-preview__screen"
                  style={{ backgroundImage: `url("${selected.file}")` }}
                />
              </div>
              <div className="display-preview__stand" />
            </div>
            <div className="display-label" id="wallpaper-list-label">
              背景(B)：
            </div>
            <div
              className="display-list"
              role="listbox"
              aria-labelledby="wallpaper-list-label"
            >
              {wallpapers.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  role="option"
                  aria-selected={w.id === selectedId}
                  className={`display-list__item ${w.id === selectedId ? "is-selected" : ""}`}
                  onClick={() => setSelectedId(w.id)}
                  onDoubleClick={() => setWallpaper(w.id)}
                >
                  {w.name}
                </button>
              ))}
            </div>
          </>
        )}

        {tab === "settings" && (
          <div className="display-info">
            <div>
              <span>屏幕分辨率</span>
              <strong>
                {workspace.width} × {workspace.height}
              </strong>
            </div>
            <div>
              <span>颜色质量</span>
              <strong>{window.screen.colorDepth} 位</strong>
            </div>
            <div>
              <span>当前主题</span>
              <strong>{CURRENT_THEME}</strong>
            </div>
            <div>
              <span>当前壁纸</span>
              <strong>{wallpaper.name}</strong>
            </div>
          </div>
        )}
      </div>

      <div className="dialog-buttons">
        <button
          type="button"
          className="xp-btn xp-btn--primary"
          onClick={() => {
            apply();
            closeWindow(winId);
          }}
        >
          确定
        </button>
        <button type="button" className="xp-btn" onClick={() => closeWindow(winId)}>
          取消
        </button>
        <button type="button" className="xp-btn" disabled={!dirty} onClick={apply}>
          应用(A)
        </button>
      </div>
    </div>
  );
}
