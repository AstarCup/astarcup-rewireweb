import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { XpIconName } from "@/components/icons/XpIcon";
import { clamp } from "@/lib/format";

/** 任务栏高度，与 CSS 中的 --taskbar-h 保持一致 */
export const TASKBAR_HEIGHT = 34;

export interface WindowSpec {
  appId: string;
  title: string;
  icon: XpIconName;
  width: number;
  height: number;
  minWidth?: number;
  minHeight?: number;
  resizable?: boolean;
  closable?: boolean;
  minimizable?: boolean;
  maximizable?: boolean;
  /** 对话框：居中显示、不参与层叠偏移 */
  dialog?: boolean;
  x?: number;
  y?: number;
  props?: Record<string, unknown>;
}

export interface WindowState {
  id: string;
  appId: string;
  title: string;
  icon: XpIconName;
  x: number;
  y: number;
  width: number;
  height: number;
  minWidth: number;
  minHeight: number;
  z: number;
  minimized: boolean;
  maximized: boolean;
  resizable: boolean;
  closable: boolean;
  minimizable: boolean;
  maximizable: boolean;
  props: Record<string, unknown>;
}

export interface Workspace {
  width: number;
  height: number;
}

interface WindowManagerValue {
  windows: WindowState[];
  activeId: string | null;
  workspace: Workspace;
  createWindow: (spec: WindowSpec) => string;
  focusWindow: (id: string) => void;
  closeWindow: (id: string) => void;
  minimizeWindow: (id: string) => void;
  minimizeAll: () => void;
  /** 任务栏「显示桌面」：再次点击恢复上一次被它最小化的窗口 */
  showDesktop: () => void;
  toggleMinimize: (id: string) => void;
  toggleMaximize: (id: string) => void;
  restoreWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  resizeWindow: (id: string, rect: Partial<Pick<WindowState, "x" | "y" | "width" | "height">>) => void;
  updateWindow: (id: string, patch: Partial<WindowState>) => void;
  setTitle: (id: string, title: string) => void;
  setProps: (id: string, props: Record<string, unknown>) => void;
}

const WindowManagerContext = createContext<WindowManagerValue | undefined>(undefined);

function currentWorkspace(): Workspace {
  if (typeof window === "undefined") return { width: 1280, height: 800 };
  return {
    width: Math.max(320, window.innerWidth),
    height: Math.max(200, window.innerHeight - TASKBAR_HEIGHT),
  };
}

export function WindowManagerProvider({ children }: { children: ReactNode }) {
  const [windows, setWindows] = useState<WindowState[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<Workspace>(currentWorkspace);
  const zRef = useRef(10);
  const seqRef = useRef(0);
  const desktopHiddenRef = useRef<string[] | null>(null);

  useEffect(() => {
    const onResize = () => setWorkspace(currentWorkspace());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // 视口缩小时把普通窗口拉回可见范围（标题栏始终可抓）
  useEffect(() => {
    setWindows((prev) => {
      let changed = false;
      const next = prev.map((w) => {
        if (w.maximized) return w;
        const width = Math.min(w.width, Math.max(280, workspace.width));
        const height = Math.min(w.height, Math.max(180, workspace.height));
        const x = clamp(w.x, Math.min(0, 140 - width), Math.max(0, workspace.width - 140));
        const y = clamp(w.y, 0, Math.max(0, workspace.height - 32));
        if (x === w.x && y === w.y && width === w.width && height === w.height) return w;
        changed = true;
        return { ...w, x, y, width, height };
      });
      return changed ? next : prev;
    });
  }, [workspace.width, workspace.height]);

  // 保证 activeId 始终指向一个可见窗口：关闭/最小化当前窗口后，自动聚焦最上层的可见窗口。
  // 也让「同一个事件里先打开新窗口、再关闭当前窗口」这类连续操作有确定的焦点结果。
  useEffect(() => {
    if (activeId !== null) {
      const current = windows.find((w) => w.id === activeId);
      if (current && !current.minimized) return;
    }
    const next = windows.filter((w) => !w.minimized).sort((a, b) => b.z - a.z)[0];
    if (next) {
      if (activeId !== next.id) setActiveId(next.id);
    } else if (activeId !== null) {
      setActiveId(null);
    }
  }, [windows, activeId]);

  const createWindow = useCallback(
    (spec: WindowSpec): string => {
      const seq = ++seqRef.current;
      const id = `${spec.appId}-${seq}`;
      const ws = workspace;
      const dialog = spec.dialog === true;
      const width = Math.min(spec.width, Math.max(280, ws.width - 8));
      const height = Math.min(spec.height, Math.max(180, ws.height - 8));
      const layer = dialog ? 0 : (seq - 1) % 7;
      let x = spec.x ?? Math.round((ws.width - width) / 2) + (dialog ? 0 : layer * 22 - 40);
      let y = spec.y ?? Math.round((ws.height - height) / 2) + (dialog ? 0 : layer * 18 - 30);
      x = clamp(x, 0, Math.max(0, ws.width - width));
      y = clamp(y, 0, Math.max(0, ws.height - height));

      const win: WindowState = {
        id,
        appId: spec.appId,
        title: spec.title,
        icon: spec.icon,
        x,
        y,
        width,
        height,
        minWidth: spec.minWidth ?? 300,
        minHeight: spec.minHeight ?? 180,
        z: ++zRef.current,
        minimized: false,
        maximized: false,
        resizable: spec.resizable ?? true,
        closable: spec.closable ?? true,
        minimizable: spec.minimizable ?? true,
        maximizable: spec.maximizable ?? spec.resizable ?? true,
        props: spec.props ?? {},
      };
      setWindows((prev) => [...prev, win]);
      setActiveId(id);
      return id;
    },
    [workspace],
  );

  const focusWindow = useCallback((id: string) => {
    const z = ++zRef.current;
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, minimized: false, z } : w)),
    );
    setActiveId(id);
  }, []);

  const closeWindow = useCallback(
    (id: string) => {
      setWindows((prev) => prev.filter((w) => w.id !== id));
      setActiveId((current) => (current === id ? null : current));
    },
    [],
  );

  const minimizeWindow = useCallback(
    (id: string) => {
      setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, minimized: true } : w)));
      setActiveId((current) => (current === id ? null : current));
    },
    [],
  );

  const toggleMinimize = useCallback(
    (id: string) => {
      const target = windows.find((w) => w.id === id);
      if (!target) return;
      if (!target.minimizable) {
        focusWindow(id);
        return;
      }
      if (target.minimized || activeId !== id) {
        focusWindow(id);
      } else {
        minimizeWindow(id);
      }
    },
    [windows, activeId, focusWindow, minimizeWindow],
  );

  const minimizeAll = useCallback(() => {
    setWindows((prev) => prev.map((w) => (w.minimized ? w : { ...w, minimized: true })));
    setActiveId(null);
  }, []);

  // XP「显示桌面」：第一次隐藏当前可见窗口，再次点击恢复它们。
  // 手动最小化的窗口不记录，恢复时只还原被「显示桌面」藏起来的那一批。
  const showDesktop = useCallback(() => {
    const visible = windows.filter((w) => !w.minimized);
    if (visible.length > 0) {
      desktopHiddenRef.current = visible.map((w) => w.id);
      setWindows((prev) => prev.map((w) => ({ ...w, minimized: true })));
      setActiveId(null);
      return;
    }
    const hidden = desktopHiddenRef.current;
    if (!hidden || hidden.length === 0) return;
    desktopHiddenRef.current = null;
    const ids = new Set(hidden);
    setWindows((prev) =>
      prev.map((w) => (ids.has(w.id) ? { ...w, minimized: false } : w)),
    );
  }, [windows]);

  const toggleMaximize = useCallback(
    (id: string) => {
      const target = windows.find((w) => w.id === id);
      if (!target || !target.maximizable) return;
      const z = ++zRef.current;
      setWindows((prev) =>
        prev.map((w) =>
          w.id === id ? { ...w, maximized: !w.maximized, minimized: false, z } : w,
        ),
      );
      setActiveId(id);
    },
    [windows],
  );

  const restoreWindow = useCallback((id: string) => {
    const z = ++zRef.current;
    setWindows((prev) =>
      prev.map((w) =>
        w.id === id ? { ...w, maximized: false, minimized: false, z } : w,
      ),
    );
    setActiveId(id);
  }, []);

  const moveWindow = useCallback((id: string, x: number, y: number) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, x, y } : w)));
  }, []);

  const resizeWindow = useCallback(
    (id: string, rect: Partial<Pick<WindowState, "x" | "y" | "width" | "height">>) => {
      setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, ...rect } : w)));
    },
    [],
  );

  const updateWindow = useCallback((id: string, patch: Partial<WindowState>) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  }, []);

  const setTitle = useCallback((id: string, title: string) => {
    setWindows((prev) => prev.map((w) => (w.id === id ? { ...w, title } : w)));
  }, []);

  const setProps = useCallback((id: string, props: Record<string, unknown>) => {
    setWindows((prev) =>
      prev.map((w) => (w.id === id ? { ...w, props: { ...w.props, ...props } } : w)),
    );
  }, []);

  const value = useMemo<WindowManagerValue>(
    () => ({
      windows,
      activeId,
      workspace,
      createWindow,
      focusWindow,
      closeWindow,
      minimizeWindow,
      minimizeAll,
      showDesktop,
      toggleMinimize,
      toggleMaximize,
      restoreWindow,
      moveWindow,
      resizeWindow,
      updateWindow,
      setTitle,
      setProps,
    }),
    [
      windows,
      activeId,
      workspace,
      createWindow,
      focusWindow,
      closeWindow,
      minimizeWindow,
      minimizeAll,
      showDesktop,
      toggleMinimize,
      toggleMaximize,
      restoreWindow,
      moveWindow,
      resizeWindow,
      updateWindow,
      setTitle,
      setProps,
    ],
  );

  return (
    <WindowManagerContext.Provider value={value}>{children}</WindowManagerContext.Provider>
  );
}

export function useWindowManager(): WindowManagerValue {
  const ctx = useContext(WindowManagerContext);
  if (!ctx) throw new Error("useWindowManager must be used within WindowManagerProvider");
  return ctx;
}
