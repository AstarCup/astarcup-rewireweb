import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/toast";
import ScrollToTop from "@/components/layout/ScrollToTop";
import PageTransition from "@/components/layout/PageTransition";
import { useStoredState } from "@/hooks/useStoredState";
import BackToTop from "@/components/layout/BackToTop";
import CursorToggle from "@/components/layout/CursorToggle";
import InstallApp from "@/components/layout/InstallApp";
import OsuCursor from "@/components/effects/OsuCursor";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { LoadingBlock } from "@/components/paper/feedback";
import { ConfirmProvider } from "@/hooks/use-confirm";
import { useApp } from "@/lib/app-context";
import { pageTitle } from "@/lib/nav";
import { site } from "@/lib/site";

// 路由级代码分割：页面按需加载，首屏只保留布局与当前页面
const HomePage = lazy(() => import("@/pages/HomePage"));
const RegisterPage = lazy(() => import("@/pages/RegisterPage"));
const PlayerInfoPage = lazy(() => import("@/pages/PlayerInfoPage"));
const StaffDashboardPage = lazy(() => import("@/pages/staff/StaffDashboardPage"));
const NewsPage = lazy(() => import("@/pages/NewsPage"));
const NewsDetailPage = lazy(() => import("@/pages/NewsDetailPage"));
const GuidePage = lazy(() => import("@/pages/GuidePage"));
const SchedulePage = lazy(() => import("@/pages/SchedulePage"));
const MappoolPage = lazy(() => import("@/pages/MappoolPage"));
const RegistrationsPage = lazy(() => import("@/pages/RegistrationsPage"));
const ContactPage = lazy(() => import("@/pages/ContactPage"));
const PhotosPage = lazy(() => import("@/pages/PhotosPage"));
const BotBindPage = lazy(() => import("@/pages/BotBindPage"));
const NotFoundPage = lazy(() => import("@/pages/NotFoundPage"));

function PageFallback() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <LoadingBlock label="加载中…" />
    </div>
  );
}

function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-(--pc-paper) paper-texture">
      <ScrollToTop />
      <Navbar />
      <main className="flex-1 focus:outline-none" tabIndex={-1}>
        <PageTransition />
      </main>
      <Footer />
    </div>
  );
}

const CURSOR_KEY = "osu-cursor-enabled";

/** 默认关闭自定义光标，用户主动打开后再记进 localStorage（不可用时回退内存状态） */
const cursorStorage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();

export default function App() {
  const { pathname } = useLocation();
  const { settings } = useApp();
  const siteName = settings?.tournament_name || site.name;
  // 保持原有 key 与 "true"/"false" 取值，读写/异常兜底交给共享 hook
  const [cursorEnabled, setCursorEnabled] = useStoredState<boolean>(CURSOR_KEY, false, {
    storage: cursorStorage,
  });

  const toggleCursor = () => setCursorEnabled((prev) => !prev);

  useEffect(() => {
    const section = pathname === "/staff-dashboard" ? "管理后台" : pageTitle(pathname);
    document.title = pathname === "/" ? siteName : `${section} · ${siteName}`;
  }, [pathname, siteName]);

  return (
    <Toaster>
      <ConfirmProvider>
        <Routes>
          {/* 管理后台：不显示站点导航栏与页脚 */}
          <Route
            path="/staff-dashboard"
            element={
              <Suspense fallback={<PageFallback />}>
                <StaffDashboardPage />
              </Suspense>
            }
          />
          <Route element={<PublicLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/bind" element={<BotBindPage />} />
            <Route path="/player-info" element={<PlayerInfoPage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/news/:slug" element={<NewsDetailPage />} />
            <Route path="/guide" element={<GuidePage />} />
            <Route path="/schedule" element={<SchedulePage />} />
            <Route path="/mappool" element={<MappoolPage />} />
            <Route path="/registrations" element={<RegistrationsPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/photos" element={<PhotosPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        <BackToTop />
        {/* 移动端「安装应用」入口：以独立窗口全屏打开；后台页面避开自己的浮动操作按钮 */}
        {!pathname.startsWith("/staff-dashboard") && <InstallApp />}
        {/* 左下角开关：关掉后自定义光标和可点击元素指示框一起关闭（后台页面不显示） */}
        {!pathname.startsWith("/staff-dashboard") && (
          <CursorToggle enabled={cursorEnabled} onToggle={toggleCursor} />
        )}
        {/* osu!lazer 风格自定义光标：全站生效（含 staff 后台），触屏自动禁用 */}
        <OsuCursor enabled={cursorEnabled} />
      </ConfirmProvider>
    </Toaster>
  );
}
