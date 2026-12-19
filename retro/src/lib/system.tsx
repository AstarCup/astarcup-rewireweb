import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import type { AuthMe, Permissions, SessionUser, Settings } from "@/lib/types";
import { DEFAULT_WALLPAPER, WALLPAPERS, wallpaperById, type Wallpaper } from "@/lib/wallpapers";

export type SystemPhase = "boot" | "desktop" | "shutdown" | "standby";

interface SystemValue {
  user: SessionUser | null;
  permissions: Permissions | null;
  authLoading: boolean;
  settings: Settings | null;
  settingsLoaded: boolean;
  refreshAuth: () => Promise<void>;
  refreshSettings: () => Promise<void>;
  logout: () => Promise<void>;
  /** 获取 osu! 授权地址并跳转；返回错误文案（null 表示已跳转） */
  login: () => Promise<string | null>;
  wallpaper: Wallpaper;
  wallpapers: Wallpaper[];
  setWallpaper: (id: string) => void;
  phase: SystemPhase;
  finishBoot: () => void;
  shutdown: () => void;
  restart: () => void;
  standby: () => void;
  wake: () => void;
}

const SystemContext = createContext<SystemValue | undefined>(undefined);

const WALLPAPER_KEY = "astarcup-retro:wallpaper";

function initialWallpaper(): string {
  try {
    const saved = window.localStorage.getItem(WALLPAPER_KEY);
    if (saved && WALLPAPERS.some((w) => w.id === saved)) return saved;
  } catch {
    // localStorage 不可用时用默认壁纸
  }
  return DEFAULT_WALLPAPER.id;
}

function initialPhase(): SystemPhase {
  try {
    const params = new URLSearchParams(window.location.search);
    // 截图/开发调试可用 ?boot=0 直接进桌面
    if (params.get("boot") === "0") return "desktop";
  } catch {
    // ignore
  }
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "desktop";
  return "boot";
}

export function SystemProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [permissions, setPermissions] = useState<Permissions | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [wallpaperId, setWallpaperId] = useState<string>(initialWallpaper);
  const [phase, setPhase] = useState<SystemPhase>(initialPhase);

  const refreshSettings = useCallback(async () => {
    const res = await api.get<Settings>("/api/settings");
    if (res.ok) setSettings(res.data);
    setSettingsLoaded(true);
  }, []);

  const refreshAuth = useCallback(async () => {
    setAuthLoading(true);
    const res = await api.get<AuthMe>("/api/auth/me");
    if (res.ok) {
      setUser(res.data.user ?? null);
      setPermissions(res.data.permissions ?? null);
    } else {
      setUser(null);
      setPermissions(null);
    }
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    void refreshAuth();
    void refreshSettings();
  }, [refreshAuth, refreshSettings]);

  const login = useCallback(async (): Promise<string | null> => {
    // OAuth 回跳到站点根路径（后端会安全校验 redirect）
    const redirect = window.location.pathname || "/";
    const res = await api.get<{ authUrl: string }>(
      `/api/auth/url?redirect=${encodeURIComponent(redirect)}`,
    );
    if (res.ok && res.data?.authUrl) {
      window.location.href = res.data.authUrl;
      return null;
    }
    return res.ok ? "未获取到授权地址，请稍后重试" : res.error.message;
  }, []);

  const logout = useCallback(async () => {
    await api.post("/api/auth/logout");
    setUser(null);
    setPermissions(null);
  }, []);

  const setWallpaper = useCallback((id: string) => {
    if (!WALLPAPERS.some((w) => w.id === id)) return;
    setWallpaperId(id);
    try {
      window.localStorage.setItem(WALLPAPER_KEY, id);
    } catch {
      // 忽略存储失败
    }
  }, []);

  const finishBoot = useCallback(() => setPhase("desktop"), []);
  const shutdown = useCallback(() => setPhase("shutdown"), []);
  const restart = useCallback(() => window.location.reload(), []);
  const standby = useCallback(() => setPhase("standby"), []);
  const wake = useCallback(() => setPhase("desktop"), []);

  const value = useMemo<SystemValue>(
    () => ({
      user,
      permissions,
      authLoading,
      settings,
      settingsLoaded,
      refreshAuth,
      refreshSettings,
      logout,
      login,
      wallpaper: wallpaperById(wallpaperId),
      wallpapers: WALLPAPERS,
      setWallpaper,
      phase,
      finishBoot,
      shutdown,
      restart,
      standby,
      wake,
    }),
    [
      user,
      permissions,
      authLoading,
      settings,
      settingsLoaded,
      refreshAuth,
      refreshSettings,
      logout,
      login,
      wallpaperId,
      setWallpaper,
      phase,
      finishBoot,
      shutdown,
      restart,
      standby,
      wake,
    ],
  );

  return <SystemContext.Provider value={value}>{children}</SystemContext.Provider>;
}

export function useSystem(): SystemValue {
  const ctx = useContext(SystemContext);
  if (!ctx) throw new Error("useSystem must be used within SystemProvider");
  return ctx;
}
