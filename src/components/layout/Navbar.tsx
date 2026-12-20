import { useEffect } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LogIn, LogOut, Menu, Monitor, ShieldCheck, User, type LucideIcon } from "lucide-react";
import Logo from "./Logo";
import MessageCenter from "./MessageCenter";
import ThemeToggle from "./ThemeToggle";
import { useApp } from "@/lib/app-context";
import UserAvatar from "@/components/UserAvatar";
import { site } from "@/lib/site";
import { NAV_ITEMS } from "@/lib/nav";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

/** 抽屉里的卡片式入口（图标在上、文字在下） */
const CARD_CLASS =
  "h-auto flex-col items-start gap-2 overflow-visible rounded-[7px_7px_18px_7px] px-3 py-3 " +
  "data-[active=false]:border-(--pc-border) data-[active=false]:bg-(--pc-paper) " +
  "data-[active=false]:shadow-[2px_2px_0px_rgba(0,0,0,0.05)] " +
  "data-[active=true]:-rotate-1 data-[active=true]:shadow-[3px_3px_0px_rgba(0,0,0,0.1)]";

function NavCard({
  to,
  label,
  Icon,
  color,
  active,
  onClick,
  wide = false,
}: {
  to: string;
  label: string;
  Icon: LucideIcon;
  color: string;
  active: boolean;
  onClick: () => void;
  /** 占满整行（用于奇数末位，避免网格留空格） */
  wide?: boolean;
}) {
  return (
    <SidebarMenuItem className={wide ? "col-span-2" : undefined}>
      <SidebarMenuButton asChild isActive={active} className={CARD_CLASS}>
        <NavLink to={to} end={to === "/"} onClick={onClick}>
          <Icon className={cn("h-5 w-5 shrink-0", !active && color)} />
          <span className="text-sm">{label}</span>
        </NavLink>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

/**
 * 移动端导航抽屉：shadcn Sidebar 侧滑面板，导航项以双列卡片网格呈现。
 * <1280px 生效（与首页画布 xl 断点对齐），桌面端由 Sidebar 组件自身隐藏。
 */
function MobileNav() {
  const { setMobileOpen } = useSidebar();
  const { pathname } = useLocation();
  const { user, permissions, logout } = useApp();
  const navigate = useNavigate();

  // 浏览器前进/后退时路径会变化，但不会经过 NavLink 的 onClick，菜单必须跟着关闭。
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  const close = () => setMobileOpen(false);
  const handleLogout = async () => {
    await logout();
    close();
    navigate("/register");
  };

  const isActive = (to: string) => (to === "/" ? pathname === "/" : pathname.startsWith(to));

  return (
    <Sidebar side="left" className="lg:hidden" sheetId="site-mobile-nav">
      <SidebarHeader className="gap-3 pt-5 pr-14">
        <Link to="/" onClick={close} aria-label="首页" className="flex items-center gap-3">
          <Logo className="h-10 w-10 shrink-0" />
          <span className="min-w-0">
            <span className="font-display block text-lg leading-tight font-black text-(--pc-ink)">
              {site.name}
            </span>
            <span className="text-pc-faint block truncate text-[11px]">{site.tagline}</span>
          </span>
        </Link>
      </SidebarHeader>

      <SidebarContent className="gap-1">
        <SidebarGroup>
          <SidebarGroupLabel>导航</SidebarGroupLabel>
          <SidebarGroupContent>
            {/* 双列卡片网格，替代竖排列表 */}
            <SidebarMenu className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((l, i) => (
                <NavCard
                  key={l.to}
                  to={l.to}
                  label={l.label}
                  Icon={l.Icon}
                  color={l.color}
                  active={isActive(l.to)}
                  onClick={close}
                  wide={i === NAV_ITEMS.length - 1 && NAV_ITEMS.length % 2 === 1}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>版本</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={false} className={CARD_CLASS}>
                  <a href={site.urls.retro} onClick={close} title="切换到经典版（Windows XP 桌面）">
                    <Monitor className="h-5 w-5 shrink-0 text-pc-blue" />
                    <span className="text-sm">经典版（XP 桌面）</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="pb-6">
        {user ? (
          <div className="flex flex-col gap-2">
            {/* 账户卡片 */}
            <div className="border-pc-border bg-pc-paper flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5">
              <UserAvatar
                username={user.username}
                avatarUrl={user.avatarUrl}
                osuId={user.osuId}
                className="h-9 w-9 shrink-0"
                uppercase
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-(--pc-ink)">
                  {user.username}
                </span>
                <span className="text-pc-faint block text-[11px]">已登录</span>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NavCard
                to="/player-info"
                label="个人中心"
                Icon={User}
                color="text-pc-blue"
                active={isActive("/player-info")}
                onClick={close}
              />
              {permissions?.isadmin ? (
                <NavCard
                  to="/staff-dashboard"
                  label="管理后台"
                  Icon={ShieldCheck}
                  color="text-pc-teal"
                  active={isActive("/staff-dashboard")}
                  onClick={close}
                />
              ) : (
                <SidebarMenuItem>
                  <SidebarMenuButton onClick={() => void handleLogout()} className={CARD_CLASS}>
                    <LogOut className="h-5 w-5 shrink-0 text-destructive" />
                    <span className="text-sm">退出登录</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </div>

            {permissions?.isadmin && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="text-pc-faint hover:text-destructive flex h-10 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition-colors"
              >
                <LogOut className="h-4 w-4" />
                退出登录
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <SidebarMenuItem className="col-span-2">
              <SidebarMenuButton asChild isActive={isActive("/register")} className={CARD_CLASS}>
                <NavLink to="/register" onClick={close}>
                  <LogIn
                    className={cn("h-5 w-5 shrink-0", !isActive("/register") && "text-pc-primary")}
                  />
                  <span className="text-sm">登录 / 报名</span>
                </NavLink>
              </SidebarMenuButton>
            </SidebarMenuItem>
            <p className="text-pc-faint px-1 text-[11px] leading-relaxed">
              使用 osu! 账号一键登录并完成报名。
            </p>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

/** 移动端汉堡按钮：打开侧滑卡片抽屉 */
function MobileNavTrigger() {
  const { setMobileOpen, mobileOpen } = useSidebar();
  return (
    <button
      onClick={() => setMobileOpen(true)}
      className="stamp-button stamp-button--primary text-pc-cream grid h-11 w-11 shrink-0 -rotate-2 place-items-center transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 xl:hidden"
      aria-label="打开菜单"
      aria-controls="site-mobile-nav"
      aria-expanded={mobileOpen}
    >
      <Menu className="h-5 w-5" />
    </button>
  );
}

export default function Navbar() {
  const { user, permissions, logout } = useApp();
  const navigate = useNavigate();
  const handleLogout = async () => {
    await logout();
    navigate("/register");
  };

  return (
    // breakpoint=1280：xl 以下启用 Sidebar 移动端抽屉
    <SidebarProvider breakpoint={1280} className="contents">
      <MobileNav />
      <nav className="sticky top-0 z-40 px-3 sm:px-4 md:px-6 lg:px-8">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 sm:gap-4 xl:gap-6">
          <div className="flex min-w-0 items-center gap-2">
            <MobileNavTrigger />
            {/* 移动端只留小图标，xl 起显示完整 Logo */}
            <Link
              to="/"
              aria-label="首页"
              className="flex shrink-0 items-center transition-transform duration-200 hover:-translate-y-0.5"
            >
              <Logo className="h-9 w-9 xl:hidden" />
              <Logo full className="hidden xl:block" />
            </Link>
          </div>

          <div className="hidden items-center gap-0.5 xl:flex 2xl:gap-1">
            {NAV_ITEMS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "stamp-button stamp-button--compact inline-flex h-9 items-center justify-center px-2.5 text-sm font-bold 2xl:px-3",
                    isActive
                      ? "stamp-button--primary -rotate-1 text-pc-cream"
                      : "stamp-button--outline text-(--pc-slate) hover:text-(--pc-ink)",
                  )
                }
              >
                {l.label}
              </NavLink>
            ))}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <a
              href={site.urls.retro}
              title="切换到经典版（Windows XP 桌面）"
              className={cn(
                "stamp-button stamp-button--outline hidden h-10 items-center gap-1.5 px-3 text-sm font-bold text-(--pc-ink)",
                "transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 xl:inline-flex",
              )}
            >
              <Monitor className="h-4 w-4 text-pc-blue" />
              <span>经典版</span>
            </a>
            <ThemeToggle />
            {user ? (
              <>
                {permissions?.isadmin && (
                  <Link
                    to="/staff-dashboard"
                    className="stamp-button stamp-button--teal text-pc-cream hidden h-10 items-center gap-1.5 px-3 text-sm font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 sm:inline-flex xl:px-4"
                    aria-label="管理后台"
                  >
                    <ShieldCheck className="h-5 w-5" />
                    <span className="hidden xl:inline">管理后台</span>
                  </Link>
                )}
                <MessageCenter />
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      className="bg-(--pc-white) flex h-10 items-center gap-2 rounded-[5px_5px_14px_5px] border-2 border-(--pc-border) px-1 shadow-[2px_2px_0px_rgba(0,0,0,0.08)] transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 hover:-translate-y-0.5 focus:outline-none md:h-auto md:p-1 md:pr-2"
                      aria-label="用户菜单"
                    >
                      <UserAvatar
                        username={user.username}
                        avatarUrl={user.avatarUrl}
                        osuId={user.osuId}
                        className="h-9 w-9"
                        uppercase
                      />
                      <span className="hidden max-w-28 truncate text-sm font-bold lg:inline">
                        {user.username}
                      </span>
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => navigate("/player-info")}>
                      <User className="h-4 w-4" /> 个人中心
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={handleLogout}>
                      <LogOut className="h-4 w-4" /> 退出登录
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Link
                to="/register"
                className="stamp-button stamp-button--primary text-pc-cream inline-flex h-10 items-center px-4 text-sm font-bold transition-[color,background-color,border-color,box-shadow,transform,opacity] duration-200 sm:px-6"
              >
                登录<span className="hidden sm:inline"> / 报名</span>
              </Link>
            )}
          </div>
        </div>
      </nav>
    </SidebarProvider>
  );
}
