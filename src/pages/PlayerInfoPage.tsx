import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Gamepad2, Bot, Home, LogOut, RefreshCw, ShieldCheck, Trophy, User } from "lucide-react";
import { api, qs } from "@/lib/api";
import { useApp } from "@/lib/app-context";
import { useFetch, useAsync } from "@/hooks/useFetch";
import { LoadingBlock } from "@/components/paper/feedback";
import { useOsuAuth, useOAuthCallback, type AuthUrlResponse } from "@/hooks/use-osu-auth";
import { toast } from "@/hooks/use-toast";
import {
  fmtInt,
  fmtRank,
  formatDateTime,
  formatWallClock,
  platformLabel,
  wallClockDate,
} from "@/lib/utils";
import { copyText } from "@/lib/notify";
import type { BotBindCode, BotBinding, MatchRoom, NextMatch, Settings } from "@/lib/types";
import { seasonLabel } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import UserAvatar from "@/components/UserAvatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import RegisterDialog from "@/components/RegisterDialog";
import SeasonBadge from "@/components/SeasonBadge";
import { EmptyState, PageHeader } from "@/components/paper/paper";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export default function PlayerInfoPage() {
  const { user, permissions, settings, loading, refresh, logout } = useApp();
  const navigate = useNavigate();

  const {
    data: nextMatch,
    loading: nextLoading,
    error: nextError,
    refetch: reloadNext,
  } = useFetch<NextMatch | null>(() => api.get<NextMatch | null>("/api/me/next-match"));

  // Next-match booking dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string>("");
  const rooms = useAsync<MatchRoom[]>();
  const booking = useAsync<{ matchupId: number; messageId: number; room?: MatchRoom }>();
  // 只显示可预约房间：当前赛季、未被安排/占用，且距比赛开始超过 2 小时
  const BOOK_WINDOW_MS = 2 * 60 * 60 * 1000;
  const bookSeason = (settings?.current_season ?? "").trim().toLowerCase();
  /** 只有开启「使用 g0v0 比赛」时才强制绑定 */
  const requireGv0 = String(settings?.use_gv0 ?? false) === "true";
  const bookableRooms = (rooms.data ?? []).filter((r) => {
    // 赛季兜底：后端已按 season 过滤，这里再拦一次，避免旧接口忽略参数
    if (bookSeason && (r.season ?? "").toLowerCase() !== bookSeason) return false;
    if (r.claimed) return false;
    if (!r.matchTime) return true;
    const t = wallClockDate(r.matchTime)?.getTime();
    if (t == null) return true;
    return t - Date.now() > BOOK_WINDOW_MS;
  });

  // Redirect unauthenticated users to register.
  useEffect(() => {
    if (!loading && !user) navigate("/register", { replace: true });
  }, [loading, user, navigate]);

  // Registration dialog state
  const [registerOpen, setRegisterOpen] = useState(false);

  // ---- g0v0 服务器绑定 ----
  const { busy: bindBusy, start: startBind } = useOsuAuth(() =>
    api.get<AuthUrlResponse>("/api/bind/url"),
  );
  const [unbindBusy, setUnbindBusy] = useState(false);

  // ---- 机器人身份绑定 ----
  const botBindings = useFetch<BotBinding[]>(() => api.get<BotBinding[]>("/api/me/bot-bindings"));
  const [botBindCode, setBotBindCode] = useState<BotBindCode | null>(null);
  const [botBindBusy, setBotBindBusy] = useState(false);
  const [unbindingBotId, setUnbindingBotId] = useState<number | null>(null);

  // OAuth 回调后跳转提示 + 清理地址栏参数
  useOAuthCallback({
    successTitle: "g0v0 绑定成功",
    errorTitle: "g0v0 绑定失败",
    errorText: {
      disabled: "绑定功能未启用",
      state_mismatch: "安全校验失败，请重新绑定",
      no_code: "未获取到授权码",
      network: "网络错误，无法连接 g0v0 服务器",
      token_failed: "换取 g0v0 令牌失败",
      token_missing: "令牌响应缺少 access_token",
      token_parse: "令牌响应解析失败",
      me_failed: "获取 g0v0 用户信息失败",
      me_parse: "g0v0 用户信息响应解析失败",
      me_id_missing: "g0v0 用户信息缺少 id",
      db_error: "写入绑定信息失败",
    },
  });

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 md:px-8">
        <LoadingBlock label="加载个人信息…" />
      </div>
    );
  }

  if (!user) {
    return null; // useEffect redirects to /register
  }

  const isAdmin = !!permissions?.isadmin;
  const canBook = nextMatch?.status === "available";

  // ---- g0v0 服务器绑定 ----
  const handleBind = async () => {
    const err = await startBind();
    if (err) {
      toast({ variant: "destructive", title: "绑定失败", description: err });
    }
  };
  const handleUnbind = async () => {
    setUnbindBusy(true);
    const res = await api.post("/api/bind/unbind");
    setUnbindBusy(false);
    if (res.ok) {
      toast({ title: "已解除 g0v0 绑定" });
      await refresh();
    } else {
      toast({
        variant: "destructive",
        title: "解绑失败",
        description: res.error?.message,
      });
    }
  };

  const handleGenerateBotBindCode = async () => {
    setBotBindBusy(true);
    const res = await api.post<BotBindCode>("/api/me/bot-bind-code");
    setBotBindBusy(false);
    if (res.ok) {
      setBotBindCode(res.data);
      toast({
        title: "绑定码已生成",
        description: `请在 ${res.data.ttlMinutes} 分钟内私聊机器人发送该指令`,
      });
    } else {
      toast({
        variant: "destructive",
        title: "生成失败",
        description: res.error.message,
      });
    }
  };

  const handleUnbindBot = async (id: number) => {
    setUnbindingBotId(id);
    const res = await api.delete(`/api/me/bot-bindings/${id}`);
    setUnbindingBotId(null);
    if (res.ok) {
      toast({ title: "已解除机器人绑定" });
      if (botBindCode) setBotBindCode(null);
      await botBindings.refetch();
    } else {
      toast({
        variant: "destructive",
        title: "解绑失败",
        description: res.error.message,
      });
    }
  };

  const copyBotBindCode = () => {
    if (!botBindCode) return;
    void copyText(botBindCode.code, "绑定码");
  };

  const openBookingDialog = async () => {
    setSelectedRoomId("");
    // 只列出当前赛季的可预约房间，避免跨赛季误约
    const season = (settings?.current_season ?? "").trim().toLowerCase();
    rooms.run(() =>
      api.get<MatchRoom[]>(
        "/api/rooms" + qs({ status: "open", withSchedules: true, season: season || undefined }),
      ),
    );
    setDialogOpen(true);
  };

  const confirmBooking = async () => {
    if (!nextMatch) return;
    const res = await booking.run(() =>
      api.post<{ matchupId: number; messageId: number; room?: MatchRoom }>("/api/schedules", {
        matchupId: nextMatch.id,
        roomId: Number(selectedRoomId),
        sendNotification: true,
      }),
    );
    if (res.ok) {
      setDialogOpen(false);
      toast({ title: "预约成功", description: "通知已发送。" });
      await reloadNext();
      await refresh();
    }
  };

  return (
    <div className="bg-(--pc-paper)">
      <PageHeader title="个人中心" tag="ACCOUNT / 账户" accent="var(--pc-primary)">
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" size="sm" className="min-h-11 sm:min-h-0">
            <Link to="/">
              <Home className="h-4 w-4" />
              回到首页
            </Link>
          </Button>
          <Button
            variant="destructive"
            size="sm"
            className="min-h-11 sm:min-h-0"
            onClick={() => void logout()}
          >
            <LogOut className="h-4 w-4" />
            退出登录
          </Button>
        </div>
      </PageHeader>

      <div className="mx-auto max-w-6xl px-4 py-10 md:px-8">
        {user.registrationStatus === "not_registered" && (
          <Card className="mb-6 overflow-hidden border-pc-primary/40">
            <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="paper-kicker mb-2">SEASON</span>
                <CardTitle className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-pc-primary" />
                  报名参赛
                </CardTitle>
                <CardDescription className="mt-1">你尚未报名本赛季。</CardDescription>
              </div>
              <Button variant="primary" size="lg" onClick={() => setRegisterOpen(true)}>
                立即报名
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* 左列：基本信息 + g0v0 绑定纵向堆叠 */}
          <div className="flex flex-col gap-6 lg:col-span-1">
            {/* Profile */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5 text-pc-blue" />
                  基本信息
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <UserAvatar
                    username={user.username}
                    avatarUrl={user.avatarUrl}
                    osuId={user.osuId}
                    className="h-16 w-16"
                    uppercase
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-bold text-xl text-(--pc-ink)">{user.username}</p>
                    </div>
                    <p className="mt-1 text-xs text-(--pc-faint)">osuId: {user.osuId}</p>
                  </div>
                </div>

                <Separator />

                <div className="grid grid-cols-3 gap-2 text-center sm:gap-3">
                  <div className="min-w-0 rounded-xl bg-(--pc-paper) p-2 sm:p-3">
                    <p className="truncate text-base sm:text-lg font-bold text-(--pc-ink) [font-variant-numeric:tabular-nums]">
                      {fmtInt(user.pp)}
                    </p>
                    <p className="text-xs text-(--pc-faint)">PP</p>
                  </div>
                  <div className="min-w-0 rounded-xl bg-(--pc-paper) p-2 sm:p-3">
                    <p className="truncate text-base sm:text-lg font-bold text-(--pc-ink) [font-variant-numeric:tabular-nums]">
                      {fmtRank(user.globalRank)}
                    </p>
                    <p className="text-xs text-(--pc-faint)">全球排名</p>
                  </div>
                  <div className="min-w-0 rounded-xl bg-(--pc-paper) p-2 sm:p-3">
                    <p className="truncate text-base sm:text-lg font-bold text-(--pc-ink) [font-variant-numeric:tabular-nums]">
                      {fmtRank(user.countryRank)}
                    </p>
                    <p className="text-xs text-(--pc-faint)">地区排名</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {user.country && <Badge variant="outline">{user.country}</Badge>}
                  {user.registrationStatus && user.registrationStatus !== "not_registered" && (
                    <StatusBadge domain="registration" status={user.registrationStatus} />
                  )}
                  {isAdmin && (
                    <Badge variant="blue">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      管理员
                    </Badge>
                  )}
                </div>

                {user.season && user.season.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-(--pc-faint)">已报名参赛过的赛季</p>
                    <div className="flex flex-wrap items-center gap-2">
                      {user.season.map((s) => (
                        <SeasonBadge
                          key={s}
                          season={s}
                          label={seasonLabel(settings as Settings | null, s) || s}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* g0v0 服务器绑定 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Gamepad2 className="h-5 w-5 text-pc-teal" />
                  g0v0 服务器绑定
                </CardTitle>
                <CardDescription>
                  {requireGv0
                    ? "报名比赛前需先绑定 g0v0 私服账号"
                    : "当前比赛不使用 g0v0 服务器，绑定为可选项"}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {user.g0v0Bound ? (
                  <>
                    <div className="rounded-xl bg-(--pc-paper) px-4 py-3">
                      <p className="text-xs text-(--pc-faint)">已绑定</p>
                      <p className="mt-0.5 font-bold text-(--pc-ink)">{user.guServerUsername}</p>
                      <p className="text-xs text-(--pc-faint)">g0v0 ID：{user.guServerUserId}</p>
                      {user.guServerBindAt && (
                        <p className="text-xs text-(--pc-faint)">
                          绑定于 {formatDateTime(user.guServerBindAt)}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      onClick={() => void handleUnbind()}
                      disabled={unbindBusy}
                    >
                      解绑
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-sm text-(--pc-faint)">
                      {requireGv0
                        ? "尚未绑定 g0v0 服务器账号，绑定后才能报名比赛。"
                        : "尚未绑定 g0v0 账号；当前比赛不使用 g0v0，可不绑定。"}
                    </p>
                    <Button variant="teal" onClick={() => void handleBind()} disabled={bindBusy}>
                      {bindBusy ? "跳转中…" : "绑定 g0v0 账号"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            {/* 机器人身份绑定 */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="h-5 w-5 text-pc-blue" />
                  机器人绑定
                </CardTitle>
                <CardDescription>
                  绑定后可在 QQ 群或私聊中使用 /rules、/book 等指令查询和预约比赛
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm text-(--pc-faint)">
                  绑定码等同于登录凭证，请勿发给他人；绑定请私聊机器人，不要发到群里。
                  也可以私聊机器人发送 <span className="font-mono">/bind</span> 获取一键绑定链接。
                </p>
                <Button
                  variant="primary"
                  onClick={() => void handleGenerateBotBindCode()}
                  disabled={botBindBusy}
                >
                  {botBindBusy ? "生成中…" : "生成绑定码"}
                </Button>

                {botBindCode && (
                  <div className="space-y-2 rounded-xl bg-(--pc-paper) px-4 py-3">
                    <p className="text-xs text-(--pc-faint)">
                      绑定码（{botBindCode.ttlMinutes} 分钟内有效，仅可使用一次）
                    </p>
                    <p className="break-all font-mono text-lg font-bold tracking-wider text-(--pc-ink)">
                      {botBindCode.code}
                    </p>
                    <p className="text-xs text-(--pc-faint)">
                      私聊机器人发送：
                      <span className="font-mono text-(--pc-ink)">{botBindCode.command}</span>
                    </p>
                    <p className="text-xs text-(--pc-faint)">
                      过期时间：{formatDateTime(botBindCode.expiresAt)}
                    </p>
                    <Button variant="outline" size="sm" onClick={copyBotBindCode}>
                      复制绑定码
                    </Button>
                  </div>
                )}

                <Separator />

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-(--pc-faint)">已绑定账号</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void botBindings.refetch()}
                      disabled={botBindings.loading}
                    >
                      <RefreshCw
                        className={botBindings.loading ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
                      />
                      刷新
                    </Button>
                  </div>
                  {botBindings.loading ? (
                    <LoadingBlock compact label="加载中…" />
                  ) : botBindings.error ? (
                    <p className="text-sm text-pc-primary">{botBindings.error}</p>
                  ) : (botBindings.data ?? []).length === 0 ? (
                    <p className="text-sm text-(--pc-faint)">尚未绑定任何机器人账号。</p>
                  ) : (
                    <div className="space-y-2">
                      {(botBindings.data ?? []).map((binding) => (
                        <div
                          key={binding.id}
                          className="flex items-center justify-between gap-2 rounded-xl bg-(--pc-paper) px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-(--pc-ink)">
                              {platformLabel(binding.platform)}
                              {binding.displayName ? ` · ${binding.displayName}` : ""}
                            </p>
                            <p className="truncate text-xs text-(--pc-faint)">
                              {binding.platformUserId} · 绑定于 {formatDateTime(binding.createdAt)}
                            </p>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => void handleUnbindBot(binding.id)}
                            disabled={unbindingBotId === binding.id}
                          >
                            {unbindingBotId === binding.id ? "解绑中…" : "解绑"}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Next match */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>下一轮对阵</CardTitle>
              <CardDescription>对手信息与比赛预约</CardDescription>
            </CardHeader>
            <CardContent>
              {nextLoading ? (
                <LoadingBlock label="加载对阵信息…" />
              ) : nextError ? (
                <p className="rounded-xl bg-pc-primary/10 p-4 text-sm font-bold text-pc-primary">
                  {nextError}
                </p>
              ) : nextMatch ? (
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <UserAvatar
                        username={nextMatch.opponent.username}
                        avatarUrl={nextMatch.opponent.avatarUrl}
                        osuId={nextMatch.opponent.osuId}
                        className="h-12 w-12"
                        uppercase
                      />
                      <div>
                        <p className="font-bold text-lg text-(--pc-ink)">
                          {nextMatch.opponent.username}
                        </p>
                        <p className="text-xs text-(--pc-faint)">opponent</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <StatusBadge
                        domain="matchup"
                        status={nextMatch.status}
                        showUnknown
                        className={
                          nextMatch.status === "completed"
                            ? "border-pc-primary bg-pc-primary"
                            : undefined
                        }
                      />
                      {canBook && (
                        <Button variant="teal" size="sm" onClick={() => void openBookingDialog()}>
                          预约对战
                        </Button>
                      )}
                    </div>
                  </div>
                  {nextMatch.room && (
                    <div className="space-y-1 rounded-xl bg-(--pc-paper) px-4 py-3 text-sm text-(--pc-slate)">
                      <div>
                        房间：
                        <span className="font-bold text-(--pc-ink)">{nextMatch.room.roomName}</span>
                      </div>
                      <div>
                        时间：
                        <span className="font-bold text-(--pc-ink)">
                          {formatWallClock(nextMatch.room.matchTime ?? nextMatch.room.matchDate)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <EmptyState label="暂无下一轮对阵" className="bg-transparent shadow-none" />
              )}
            </CardContent>
          </Card>
        </div>

        {/* Registration dialog */}
        <RegisterDialog open={registerOpen} onOpenChange={setRegisterOpen} />

        {/* Booking dialog */}
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>预约对战</DialogTitle>
              <DialogDescription>选择一场空闲的比赛房间，系统将通知你的对手。</DialogDescription>
            </DialogHeader>

            {rooms.error && (
              <p className="rounded-xl bg-pc-primary/10 p-3 text-sm font-bold text-pc-primary">
                {rooms.error}
              </p>
            )}

            <Select value={selectedRoomId} onValueChange={setSelectedRoomId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="选择比赛房间" />
              </SelectTrigger>
              <SelectContent>
                {rooms.loading && (
                  <SelectItem value="-1" disabled>
                    加载中…
                  </SelectItem>
                )}
                {rooms.data && bookableRooms.length === 0 && (
                  <SelectItem value="none" disabled>
                    暂无空闲房间
                  </SelectItem>
                )}
                {bookableRooms.map((room) => (
                  <SelectItem key={room.id} value={String(room.id)}>
                    {room.roomName}
                    {room.roundNumber ? ` (Round ${room.roundNumber})` : ""}
                    {" · "}
                    {formatWallClock(room.matchTime ?? room.matchDate)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {booking.error && (
              <p className="rounded-xl bg-pc-primary/10 p-3 text-sm font-bold text-pc-primary">
                {booking.error}
              </p>
            )}

            <DialogFooter>
              <Button
                variant="primary"
                disabled={!selectedRoomId || selectedRoomId === "-1" || booking.loading}
                onClick={() => void confirmBooking()}
              >
                {booking.loading ? "预约中…" : "确认预约"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
