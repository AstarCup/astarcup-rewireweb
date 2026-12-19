import { useState } from "react";
import { XpIcon, type XpIconName } from "@/components/icons/XpIcon";
import { ErrorPane, LoadingPane, UserAvatar } from "@/components/ui/AppBits";
import SiteFooter from "@/components/ui/SiteFooter";
import winnersJson from "@/data/winners.json";
import { useLauncher, type AppProps } from "@/lib/app-registry";
import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";
import { REG_STATUS_LABEL, seasonLabel, type NewsItem } from "@/lib/types";
import { useApi } from "@/lib/useApi";

interface WinnerCard {
  id: string;
  playerName: string;
  osuId: string;
  avatarUrl?: string;
  rank: number;
  season: string;
}

const champions = (winnersJson as { cards?: WinnerCard[] }).cards ?? [];
const champion = [...champions].sort((a, b) => a.rank - b.rank)[0];

const QUICK_APPS: { id: string; label: string; icon: XpIconName }[] = [
  { id: "mappool", label: "查看图池", icon: "mappool" },
  { id: "schedule", label: "查看赛程", icon: "schedule" },
  { id: "players", label: "选手列表", icon: "players" },
  { id: "guide", label: "比赛手册", icon: "book" },
  { id: "history", label: "历届回顾", icon: "trophy" },
  { id: "register", label: "比赛报名", icon: "register" },
  { id: "contact", label: "联系我们", icon: "mail" },
  { id: "account", label: "个人中心", icon: "user" },
];

function regLabel(status?: string): string {
  return REG_STATUS_LABEL[status ?? ""] ?? status ?? "未报名";
}

export default function HomeApp(_props: AppProps) {
  const { openApp } = useLauncher();
  const {
    user,
    authLoading,
    login,
    logout,
    settings,
    settingsLoaded,
    wallpaper,
    permissions,
  } = useSystem();
  const news = useApi<NewsItem[]>("/api/news");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  const handleLogin = async () => {
    setLoginBusy(true);
    setLoginError(null);
    const err = await login();
    if (err) {
      setLoginError(err);
      setLoginBusy(false);
    }
  };

  const tournamentName = settings?.tournament_name || site.name;
  const season = seasonLabel(settings, settings?.current_season);
  const stage = settings?.current_season_stage;
  const regOpen =
    settings?.registration_enabled === true || settings?.registration_enabled === "true";
  const latestNews = (news.data ?? []).slice(0, 4);

  return (
    <div className="app home-app app-scroll">
      <div
        className="home-hero"
        style={{ backgroundImage: `url("${wallpaper.file}")` }}
      >
        <div className="home-hero__shade" />
        <div className="home-hero__inner">
          <div className="home-hero__text">
            <h1>{tournamentName}</h1>
            <p>{site.tagline}</p>
            <div className="home-hero__meta">
              {settingsLoaded && season && <span className="xp-chip">当前赛季：{season}</span>}
              {settingsLoaded && stage && (
                <span className="xp-chip">阶段：{stage.toUpperCase()}</span>
              )}
              <span className={`xp-chip ${regOpen ? "xp-chip--on" : "xp-chip--off"}`}>
                {settingsLoaded ? (regOpen ? "报名进行中" : "报名暂未开放") : "读取设置中…"}
              </span>
            </div>
          </div>
          <div className="home-hero__flag">
            <XpIcon name="flag" size={84} />
          </div>
        </div>
      </div>

      <div className="home-body">
        <section className="home-main">
          <div className="xp-sectionbar">
            <span className="xp-sectionbar__title">
              <XpIcon name="news" size={16} />
              赛事动态
            </span>
            <button type="button" className="xp-linkbtn" onClick={() => openApp("news")}>
              更多资讯 »
            </button>
          </div>
          {news.loading && !news.data && <LoadingPane text="正在获取资讯…" />}
          {news.error && !news.loading && <ErrorPane message={news.error} onRetry={news.reload} />}
          {!news.loading && !news.error && latestNews.length === 0 && (
            <div className="xp-emptyline">暂无资讯</div>
          )}
          <ul className="home-news">
            {latestNews.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="home-news__item"
                  onClick={() => openApp("news", { slug: item.slug })}
                >
                  <span className="home-news__date">{item.date || "即将发布"}</span>
                  <span className="home-news__title">{item.title || "未命名资讯"}</span>
                  {item.description && (
                    <span className="home-news__desc">{item.description}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>

          <div className="xp-sectionbar">
            <span className="xp-sectionbar__title">
              <XpIcon name="run" size={16} />
              快速启动
            </span>
          </div>
          <div className="home-quick">
            {QUICK_APPS.map((q) => (
              <button
                key={q.id}
                type="button"
                className="home-quick__tile"
                onClick={() => openApp(q.id)}
              >
                <XpIcon name={q.icon} size={34} />
                <span>{q.label}</span>
              </button>
            ))}
          </div>
        </section>

        <aside className="home-side">
          <div className="xp-card">
            <div className="xp-card__title">我的账号</div>
            {authLoading ? (
              <div className="xp-muted">正在检查登录状态…</div>
            ) : user ? (
              <>
                <div className="home-account">
                  <UserAvatar
                    src={user.avatarUrl || site.urls.osuAvatar(user.osuId)}
                    size={42}
                    alt={user.username}
                  />
                  <div className="home-account__meta">
                    <strong>{user.username}</strong>
                    <span className={`xp-badge xp-badge--${user.registrationStatus || "none"}`}>
                      {regLabel(user.registrationStatus)}
                    </span>
                  </div>
                </div>
                <div className="home-account__rows">
                  <span>PP：{user.pp != null ? Math.round(user.pp) : "-"}</span>
                  <span>排名：{user.globalRank != null ? `#${user.globalRank}` : "-"}</span>
                </div>
                <div className="home-account__actions">
                  {permissions?.isadmin && (
                    <button
                      type="button"
                      className="xp-btn"
                      onClick={() => openApp("admin")}
                    >
                      事务后台
                    </button>
                  )}
                  <button
                    type="button"
                    className="xp-btn"
                    onClick={() => openApp("account")}
                  >
                    个人中心
                  </button>
                  <button
                    type="button"
                    className="xp-btn"
                    onClick={() => void logout()}
                  >
                    注销
                  </button>
                  <a
                    className="xp-btn xp-btn--link"
                    href={site.urls.osuUser(user.osuId)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    osu! 主页
                  </a>
                </div>
              </>
            ) : (
              <>
                <div className="xp-muted">未登录</div>
                <button
                  type="button"
                  className="xp-btn xp-btn--primary"
                  disabled={loginBusy}
                  onClick={() => void handleLogin()}
                >
                  {loginBusy ? "正在跳转…" : "使用 osu! 登录"}
                </button>
                {loginError && <div className="xp-error">{loginError}</div>}
              </>
            )}
          </div>

          <div className="xp-card">
            <div className="xp-card__title">社区</div>
            <ul className="home-links">
              <li>
                <a href={site.contact.qqGroup} target="_blank" rel="noreferrer">
                  QQ 群：{site.contact.qqGroupNumber}
                </a>
              </li>
              <li>
                <a href={site.contact.bilibili} target="_blank" rel="noreferrer">
                  Bilibili 主页
                </a>
              </li>
              <li>
                <a href={site.contact.bilibiliLive} target="_blank" rel="noreferrer">
                  直播间
                </a>
              </li>
              <li>
                <a href={site.urls.remote} target="_blank" rel="noreferrer">
                  rino.ink 线上站点
                </a>
              </li>
            </ul>
          </div>

          {champion && (
            <div className="xp-card home-champion">
              <div className="xp-card__title">卫冕冠军</div>
              <div className="home-champion__row">
                <UserAvatar
                  src={champion.avatarUrl || site.urls.osuAvatar(champion.osuId)}
                  size={42}
                  alt={champion.playerName}
                />
                <div className="home-champion__text">
                  <strong>{champion.playerName}</strong>
                  <span>
                    上届冠军 · {champion.season.toUpperCase()}
                  </span>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      <SiteFooter />
    </div>
  );
}
