import { useState } from "react";
import SeasonBadge from "@/components/SeasonBadge";
import { XpIcon } from "@/components/icons/XpIcon";
import { ErrorPane, LoadingPane, LoginPane, UserAvatar } from "@/components/ui/AppBits";
import { api, qs } from "@/lib/api";
import { useLauncher } from "@/lib/app-registry";
import { fmtDateTime, fmtInt, fmtRank } from "@/lib/format";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import {
  REG_STATUS_LABEL,
  seasonLabel,
  type BotBindCode,
  type BotBinding,
  type MatchRoom,
  type NextMatch,
} from "@/lib/types";
import { useApi } from "@/lib/useApi";

const MATCHUP_STATUS: Record<string, string> = {
  available: "可预约",
  pending: "待确认",
  scheduled: "已排期",
  completed: "已完成",
};

const PLATFORM_LABELS: Record<string, string> = {
  aiocqhttp: "QQ",
  qq_official: "QQ 官方",
  telegram: "Telegram",
};

/** `platform` 可能形如 `qq_official:123456`，只取适配器名做展示。 */
function platformLabel(platform: string): string {
  const base = platform.split(":")[0];
  return PLATFORM_LABELS[base] ?? platform;
}

/** QQ 号直接显示，openid 只显示前后几位。 */
function platformUserLabel(platform: string, userId: string): string {
  const base = platform.split(":")[0];
  if (base === "aiocqhttp") return `QQ ${userId}`;
  if (base === "qq_official") {
    const short =
      userId.length > 16 ? `${userId.slice(0, 8)}…${userId.slice(-6)}` : userId;
    return `QQ 官方账号（openid: ${short}）`;
  }
  return userId;
}

export default function AccountApp() {
  const { user, authLoading, permissions, settings, login, logout, refreshAuth } = useSystem();
  const { openApp } = useLauncher();
  const loggedIn = !!user;

  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const bindings = useApi<BotBinding[]>(loggedIn ? "/api/me/bot-bindings" : null);
  const next = useApi<NextMatch | null>(loggedIn ? "/api/me/next-match" : null);

  const [bindCode, setBindCode] = useState<BotBindCode | null>(null);
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [unbindingId, setUnbindingId] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const [gv0Busy, setGv0Busy] = useState(false);
  const [gv0Error, setGv0Error] = useState<string | null>(null);

  const [bookingOpen, setBookingOpen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const bookSeason = (settings?.current_season ?? "").trim().toLowerCase();
  const rooms = useApi<MatchRoom[]>(
    loggedIn && bookingOpen
      ? "/api/rooms" +
          qs({
            status: "open",
            withSchedules: true,
            season: bookSeason || undefined,
          })
      : null,
  );
  const bookableRooms = (rooms.data ?? []).filter((room) => {
    if (bookSeason && (room.season ?? "").toLowerCase() !== bookSeason) return false;
    if (room.claimed) return false;
    if (!room.matchTime) return true;
    const time = new Date(room.matchTime).getTime();
    return Number.isNaN(time) || time - Date.now() > 2 * 60 * 60 * 1000;
  });

  const handleLogin = async () => {
    setLoginBusy(true);
    setLoginError(null);
    const err = await login();
    if (err) {
      setLoginError(err);
      setLoginBusy(false);
    }
  };

  const generateCode = async () => {
    setCodeBusy(true);
    setCodeError(null);
    const res = await api.post<BotBindCode>("/api/me/bot-bind-code");
    setCodeBusy(false);
    if (res.ok) setBindCode(res.data);
    else setCodeError(res.error.message);
  };

  const copyCode = async () => {
    if (!bindCode) return;
    try {
      await navigator.clipboard.writeText(bindCode.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCodeError("复制失败");
    }
  };

  const unbindBot = async (id: number) => {
    setUnbindingId(id);
    setCodeError(null);
    const res = await api.delete(`/api/me/bot-bindings/${id}`);
    setUnbindingId(null);
    if (res.ok) {
      setBindCode(null);
      bindings.reload();
    } else {
      setCodeError(res.error.message);
    }
  };

  const bindGv0 = async () => {
    setGv0Busy(true);
    setGv0Error(null);
    const res = await api.get<{ authUrl: string }>("/api/bind/url");
    if (res.ok && res.data?.authUrl) {
      window.location.href = res.data.authUrl;
      return;
    }
    setGv0Error(res.ok ? "未获取到授权地址" : res.error.message);
    setGv0Busy(false);
  };

  const unbindGv0 = async () => {
    setGv0Busy(true);
    setGv0Error(null);
    const res = await api.post("/api/bind/unbind");
    setGv0Busy(false);
    if (res.ok) await refreshAuth();
    else setGv0Error(res.error.message);
  };

  const confirmBooking = async () => {
    if (!next.data || !selectedRoomId) return;
    setBookingBusy(true);
    setBookingError(null);
    const res = await api.post("/api/schedules", {
      matchupId: next.data.id,
      roomId: Number(selectedRoomId),
      sendNotification: true,
    });
    setBookingBusy(false);
    if (res.ok) {
      setBookingOpen(false);
      setSelectedRoomId("");
      next.reload();
    } else {
      setBookingError(res.error.message);
    }
  };

  if (authLoading) {
    return (
      <div className="app account-app">
        <LoadingPane text="正在检查登录状态…" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="app account-app">
        <div className="app-toolbar">
          <span className="app-toolbar__title">
            <XpIcon name="user" size={16} />
            个人中心
          </span>
        </div>
        <div className="app-scroll account-body">
          <LoginPane
            title="登录后查看个人中心"
            busy={loginBusy}
            error={loginError}
            onLogin={() => void handleLogin()}
          />
        </div>
      </div>
    );
  }

  const status = user.registrationStatus || "not_registered";
  const requireGv0 = String(settings?.use_gv0 ?? false) === "true";
  const skillRows: { label: string; value?: number | null }[] = [
    { label: "准度", value: user.accuracy },
    { label: "体力", value: user.stamina },
    { label: "初见力", value: user.firstSight },
    { label: "策略", value: user.strategy },
    { label: "经验", value: user.experience },
  ];

  return (
    <div className="app account-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="user" size={16} />
          个人中心
        </span>
        <span className="app-toolbar__spacer" />
        <button
          type="button"
          className="xp-btn xp-btn--small"
          onClick={() => {
            void refreshAuth();
            next.reload();
            bindings.reload();
          }}
        >
          刷新
        </button>
      </div>

      <div className="app-scroll account-body">
        <div className="account-profile">
          <UserAvatar
            src={user.avatarUrl || site.urls.osuAvatar(user.osuId)}
            size={68}
            alt={user.username}
          />
          <div className="account-profile__text">
            <div className="account-profile__name">
              <strong>{user.username}</strong>
              <span className={`xp-badge xp-badge--${status}`}>
                {REG_STATUS_LABEL[status] ?? status}
              </span>
              {permissions?.isadmin && <span className="xp-badge xp-badge--approved">管理员</span>}
              {permissions?.isplayer && <span className="xp-badge xp-badge--approved">选手</span>}
            </div>
            <div className="account-profile__meta">
              <span>osu! ID：{user.osuId}</span>
              <span>PP：{fmtInt(user.pp)}</span>
              <span>全球排名：{fmtRank(user.globalRank)}</span>
              <span>地区排名：{fmtRank(user.countryRank)}</span>
              <span>地区：{user.country ?? "-"}</span>
            </div>
            {user.season && user.season.length > 0 && (
              <div className="account-seasons">
                <span>已报名参赛过的赛季</span>
                {user.season.map((season) => (
                  <SeasonBadge
                    key={season}
                    season={season}
                    label={seasonLabel(settings, season)}
                  />
                ))}
              </div>
            )}
            {skillRows.some((s) => s.value != null) && (
              <div className="account-skills">
                {skillRows
                  .filter((s) => s.value != null)
                  .map((s) => (
                    <span key={s.label}>
                      {s.label} {Number(s.value).toFixed(1)}
                    </span>
                  ))}
                {user.customKey && user.customValue != null && (
                  <span>
                    {user.customKey} {user.customValue}
                  </span>
                )}
              </div>
            )}
            <div className="account-actions">
              {status === "not_registered" && (
                <button
                  type="button"
                  className="xp-btn xp-btn--primary"
                  onClick={() => openApp("register")}
                >
                  报名
                </button>
              )}
              <a
                className="xp-btn"
                href={site.urls.osuUser(user.osuId)}
                target="_blank"
                rel="noreferrer"
              >
                osu! 主页
              </a>
              <button type="button" className="xp-btn" onClick={() => void logout()}>
                注销
              </button>
            </div>
          </div>
        </div>

        <div className="xp-card">
          <div className="xp-card__title">下一场比赛</div>
          {next.loading && !next.data && <LoadingPane text="正在获取…" />}
          {next.error && !next.loading && <ErrorPane message={next.error} onRetry={next.reload} />}
          {!next.loading && !next.error && !next.data && <div className="xp-muted">暂无比赛</div>}
          {next.data && (
            <div className="account-next">
              <div className="account-next__row">
                <UserAvatar
                  src={next.data.opponent.avatarUrl || site.urls.osuAvatar(next.data.opponent.osuId)}
                  size={40}
                  alt={next.data.opponent.username}
                />
                <div className="account-next__text">
                  <strong>{next.data.opponent.username}</strong>
                  <span>{MATCHUP_STATUS[next.data.status] ?? next.data.status}</span>
                </div>
                {next.data.status === "available" && (
                  <button
                    type="button"
                    className="xp-btn xp-btn--primary"
                    onClick={() => setBookingOpen((v) => !v)}
                  >
                    预约比赛
                  </button>
                )}
              </div>
              {next.data.room && (
                <div className="account-next__room">
                  <span>{next.data.room.roomName}</span>
                  <span>{fmtDateTime(next.data.room.matchTime ?? next.data.room.matchDate)}</span>
                </div>
              )}
              {bookingOpen && (
                <div className="account-booking">
                  {rooms.loading && !rooms.data && <LoadingPane text="正在获取房间…" />}
                  {rooms.error && !rooms.loading && (
                    <ErrorPane message={rooms.error} onRetry={rooms.reload} />
                  )}
                  {!rooms.loading && !rooms.error && bookableRooms.length === 0 && (
                    <div className="xp-muted">没有可预约的房间</div>
                  )}
                  {bookableRooms.length > 0 && (
                    <select
                      className="xp-select account-booking__select"
                      value={selectedRoomId}
                      onChange={(e) => setSelectedRoomId(e.target.value)}
                    >
                      <option value="">选择房间</option>
                      {bookableRooms.map((room) => (
                        <option key={room.id} value={room.id}>
                          {room.roomName} · {fmtDateTime(room.matchTime ?? room.matchDate)}
                        </option>
                      ))}
                    </select>
                  )}
                  {bookingError && <div className="xp-error">{bookingError}</div>}
                  <div className="dialog-buttons">
                    <button
                      type="button"
                      className="xp-btn"
                      onClick={() => setBookingOpen(false)}
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      className="xp-btn xp-btn--primary"
                      disabled={!selectedRoomId || bookingBusy}
                      onClick={() => void confirmBooking()}
                    >
                      {bookingBusy ? "提交中…" : "确认预约"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="xp-card">
          <div className="xp-card__title">机器人绑定</div>
          <div className="account-bind-note">
            绑定后可在 QQ 群或私聊中使用 /rules、/book 等指令查询和预约比赛
          </div>
          <div className="account-security-note">
            绑定码等同于登录凭证，请勿发给他人；绑定请私聊机器人，不要发到群里。
            也可以私聊机器人发送 <code>/bind</code> 获取一键绑定链接。
          </div>
          <div className="account-bind-actions">
            <button
              type="button"
              className="xp-btn xp-btn--primary"
              disabled={codeBusy}
              onClick={() => void generateCode()}
            >
              {codeBusy ? "生成中…" : "生成绑定码"}
            </button>
          </div>
          {bindCode && (
            <div className="account-bind-code">
              <div>
                <span className="xp-muted">
                  绑定码（{bindCode.ttlMinutes} 分钟内有效，仅可使用一次）
                </span>
                <code>{bindCode.code}</code>
                <button type="button" className="xp-btn xp-btn--small" onClick={() => void copyCode()}>
                  {copied ? "已复制" : "复制"}
                </button>
              </div>
              <div>
                <span className="xp-muted">指令</span>
                <code>{bindCode.command}</code>
              </div>
              <div className="xp-muted">
                有效期 {bindCode.ttlMinutes} 分钟 · 过期时间 {fmtDateTime(bindCode.expiresAt)}
              </div>
            </div>
          )}
          {codeError && <div className="xp-error">{codeError}</div>}
          {bindings.loading && !bindings.data && <LoadingPane text="正在获取绑定…" />}
          {bindings.error && !bindings.loading && (
            <ErrorPane message={bindings.error} onRetry={bindings.reload} />
          )}
          {!bindings.loading && !bindings.error && (bindings.data ?? []).length === 0 && (
            <div className="xp-muted">暂无绑定</div>
          )}
          {(bindings.data ?? []).length > 0 && (
            <table className="xp-table account-bindings">
              <thead>
                <tr>
                  <th>平台</th>
                  <th>账号</th>
                  <th>绑定时间</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(bindings.data ?? []).map((binding) => (
                  <tr key={binding.id}>
                    <td>{platformLabel(binding.platform)}</td>
                    <td>
                      {binding.displayName ? `${binding.displayName} · ` : ""}
                      {platformUserLabel(binding.platform, binding.platformUserId)}
                    </td>
                    <td>{fmtDateTime(binding.createdAt)}</td>
                    <td>
                      <button
                        type="button"
                        className="xp-btn xp-btn--small"
                        disabled={unbindingId === binding.id}
                        onClick={() => void unbindBot(binding.id)}
                      >
                        {unbindingId === binding.id ? "解绑中…" : "解绑"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="xp-card">
          <div className="xp-card__title">g0v0 服务器绑定</div>
          <div className="account-bind-note">
            {requireGv0
              ? "报名比赛前需先绑定 g0v0 私服账号"
              : "当前比赛不使用 g0v0 服务器，绑定为可选项"}
          </div>
          {user.g0v0Bound ? (
            <div className="account-gv0">
              <div className="account-gv0__meta">
                <span>已绑定</span>
                <strong>{user.guServerUsername || "已绑定"}</strong>
                {user.guServerUserId && <span>g0v0 ID：{user.guServerUserId}</span>}
                {user.guServerBindAt && (
                  <span>绑定于 {fmtDateTime(user.guServerBindAt)}</span>
                )}
              </div>
              <button
                type="button"
                className="xp-btn xp-btn--small"
                disabled={gv0Busy}
                onClick={() => void unbindGv0()}
              >
                {gv0Busy ? "处理中…" : "解绑"}
              </button>
            </div>
          ) : (
            <>
              <div className="xp-muted">
                {requireGv0
                  ? "尚未绑定 g0v0 服务器账号，绑定后才能报名比赛。"
                  : "尚未绑定 g0v0 账号；当前比赛不使用 g0v0，可不绑定。"}
              </div>
              <button
                type="button"
                className="xp-btn xp-btn--small"
                disabled={gv0Busy}
                onClick={() => void bindGv0()}
              >
                {gv0Busy ? "正在跳转…" : "绑定 g0v0 账号"}
              </button>
            </>
          )}
          {gv0Error && <div className="xp-error">{gv0Error}</div>}
        </div>
      </div>
    </div>
  );
}
