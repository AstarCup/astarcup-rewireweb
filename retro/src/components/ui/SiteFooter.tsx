import { site } from "@/lib/site";
import { useSystem } from "@/lib/system";

/** 旧站页脚：备案信息与相关链接，放进使用它的窗口内容底部。 */
export default function SiteFooter({ className }: { className?: string }) {
  const { settings } = useSystem();
  const year = new Date().getFullYear();
  const name = settings?.tournament_name || site.name;

  return (
    <footer className={className ? `site-footer ${className}` : "site-footer"}>
      <div className="site-footer__copy">
        © {site.footer.sinceYear} - {year} {name} · {site.footer.icp} · {site.footer.police}
      </div>
      <nav className="site-footer__links" aria-label="相关链接">
        <a href={site.urls.osu} target="_blank" rel="noreferrer">
          osu! 官网
        </a>
        <a href={site.urls.g0v0} target="_blank" rel="noreferrer">
          g0v0 官网
        </a>
        <a href={site.urls.oppRepo} target="_blank" rel="noreferrer">
          osu! Plus Plus (OPP)
        </a>
        <a href={site.contact.qqGroup} target="_blank" rel="noreferrer">
          QQ 群
        </a>
        <a href={site.contact.bilibili} target="_blank" rel="noreferrer">
          Bilibili
        </a>
        <a href={site.contact.bilibiliLive} target="_blank" rel="noreferrer">
          直播间
        </a>
        <a href={site.urls.remote} target="_blank" rel="noreferrer">
          rino.ink 线上站点
        </a>
      </nav>
    </footer>
  );
}
