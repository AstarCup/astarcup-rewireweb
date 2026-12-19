import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { APPS, useLauncher } from "@/lib/app-registry";
import {
  ICON_STORAGE_KEY,
  loadIconPositions,
  type IconPosition,
} from "@/lib/desktop-icons";
import { useSystem } from "@/lib/system";
import { useWindowManager } from "@/lib/window-manager";
import BootScreen from "@/components/desktop/BootScreen";
import DesktopContextMenu from "@/components/desktop/DesktopContextMenu";
import DesktopIconMenu from "@/components/desktop/DesktopIconMenu";
import DesktopIcons from "@/components/desktop/DesktopIcons";
import ShutdownScreen from "@/components/desktop/ShutdownScreen";
import StartMenu from "@/components/desktop/StartMenu";
import Taskbar from "@/components/desktop/Taskbar";
import WindowLayer from "@/components/window/WindowLayer";

interface MenuState {
  x: number;
  y: number;
}

interface IconMenuState extends MenuState {
  id: string;
}

export default function Desktop() {
  const { phase, wallpaper } = useSystem();
  const { openApp } = useLauncher();
  const { activeId, closeWindow, workspace } = useWindowManager();
  const [startOpen, setStartOpen] = useState(false);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [iconMenu, setIconMenu] = useState<IconMenuState | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [iconPositions, setIconPositions] = useState<Record<string, IconPosition>>(
    loadIconPositions,
  );
  const openedRef = useRef(false);

  // 桌面图标拖动后的位置持久化（「排列图标」清空后即回到自动布局）
  useEffect(() => {
    try {
      window.localStorage.setItem(ICON_STORAGE_KEY, JSON.stringify(iconPositions));
    } catch {
      // localStorage 不可用时忽略
    }
  }, [iconPositions]);

  // 进入桌面后打开首页；调试可用 ?open=home,news 指定，?open= 则为空桌面
  useEffect(() => {
    if (phase !== "desktop" || openedRef.current) return;
    openedRef.current = true;
    let ids = ["home"];
    try {
      const param = new URLSearchParams(window.location.search).get("open");
      if (param !== null) {
        ids = param
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
    } catch {
      // 忽略 URL 解析错误
    }
    for (const id of ids) openApp(id);
  }, [phase, openApp]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setStartOpen(false);
        setMenu(null);
        setIconMenu(null);
      }
      // 台式机快捷键：Alt+F4 关闭活动窗口，F1 打开帮助
      if (e.altKey && e.key === "F4" && activeId) {
        e.preventDefault();
        closeWindow(activeId);
      }
      if (e.key === "F1") {
        e.preventDefault();
        openApp("about");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeId, closeWindow, openApp]);

  const moveIcon = useCallback((id: string, pos: IconPosition) => {
    setIconPositions((prev) => ({ ...prev, [id]: pos }));
  }, []);

  const handleContextMenu = (e: MouseEvent<HTMLDivElement>) => {
    // 窗口内保留浏览器原生右键（例如输入框粘贴）
    if ((e.target as HTMLElement).closest(".win")) return;
    e.preventDefault();
    setStartOpen(false);
    setIconMenu(null);
    const width = 190;
    const height = 104;
    setMenu({
      x: Math.min(e.clientX, Math.max(0, workspace.width - width)),
      y: Math.min(e.clientY, Math.max(0, workspace.height - height)),
    });
  };

  const arrangeIcons = useCallback(() => {
    setIconPositions({});
    setMenu(null);
    setIconMenu(null);
  }, []);

  const refreshDesktop = useCallback(() => {
    setMenu(null);
    setIconMenu(null);
    setRefreshTick((value) => value + 1);
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 180);
  }, []);

  return (
    <div
      className="desktop"
      onPointerDown={() => {
        if (menu) setMenu(null);
        if (iconMenu) setIconMenu(null);
      }}
    >
      <div
        className="desktop__wallpaper"
        style={{ backgroundImage: `url("${wallpaper.file}")` }}
        aria-hidden="true"
      />
      <div
        className={`desktop__workspace${refreshing ? " is-refreshing" : ""}`}
        onContextMenu={handleContextMenu}
      >
        <DesktopIcons
          key={refreshTick}
          positions={iconPositions}
          onMoveIcon={moveIcon}
          onIconMenu={(id, x, y) => {
            setStartOpen(false);
            setMenu(null);
            setIconMenu({
              id,
              x: Math.min(x, Math.max(0, workspace.width - 184)),
              y: Math.min(y, Math.max(0, workspace.height - 104)),
            });
          }}
        />
        <WindowLayer />
      </div>

      <Taskbar
        startOpen={startOpen}
        onToggleStart={() => {
          setMenu(null);
          setStartOpen((v) => !v);
        }}
      />

      {startOpen && <StartMenu onClose={() => setStartOpen(false)} />}

      {menu && (
        <DesktopContextMenu
          x={menu.x}
          y={menu.y}
          onArrange={arrangeIcons}
          onRefresh={refreshDesktop}
          onOpenDisplay={() => {
            setMenu(null);
            openApp("display");
          }}
        />
      )}

      {iconMenu && APPS[iconMenu.id] && (
        <DesktopIconMenu
          x={iconMenu.x}
          y={iconMenu.y}
          onOpen={() => {
            const id = iconMenu.id;
            setIconMenu(null);
            openApp(id);
          }}
          onArrange={arrangeIcons}
          onRefresh={refreshDesktop}
        />
      )}

      {phase === "boot" && <BootScreen />}
      {(phase === "shutdown" || phase === "standby") && <ShutdownScreen />}
    </div>
  );
}
