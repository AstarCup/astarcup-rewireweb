import Logo from "./Logo";
import { Link } from "react-router-dom";
import { ArrowUpRight, Monitor } from "lucide-react";
import { useApp } from "@/lib/app-context";
import { site } from "@/lib/site";
import { NAV_ITEMS } from "@/lib/nav";
import { cn } from "@/lib/utils";

const INTERNAL_LINKS: { to: string; label: string }[] = [];

const EXTERNAL_LINKS = [
  { label: "osu! 官网", href: site.urls.osu },
  { label: "g0v0 官网", href: site.urls.g0v0 },
  { label: "osu! Plus Plus", href: site.urls.oppRepo },
  { label: "QQ 群", href: site.contact.qqGroup },
  { label: "Bilibili", href: site.contact.bilibili },
];

const VERSION_LINKS = [{ label: "经典版（Windows XP 桌面）", href: site.urls.retro }];

const FOOTER_HEADING =
  "mb-3 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-(--pc-faint)";

export default function Footer() {
  const { settings } = useApp();
  const name = settings?.tournament_name || site.name;
  return (
    <footer className="relative overflow-hidden border-t-2 border-(--pc-border) bg-(--pc-white) px-4 pt-10 pb-7 md:px-8 md:pt-12">
      {/* 页脚右上角的大号描边字，和页面横幅保持同一种纸艺层次 */}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-3 right-2 hidden font-display text-[6rem] leading-none font-black tracking-tighter text-transparent opacity-40 select-none md:block"
        style={{ WebkitTextStroke: "2px var(--pc-border)" }}
      >
        ASTAR
      </span>
      <div className="relative mx-auto max-w-6xl">
        <div className="grid gap-9 md:grid-cols-[1.15fr_1fr_1fr] md:gap-10">
          <div>
            <Logo full />
            <p className="mt-3 max-w-xs text-xs leading-relaxed text-(--pc-slate)">
              {site.tagline}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="paper-chip">AstarCup</span>
              <span className="paper-chip">osu! Standard</span>
            </div>
          </div>

          <div>
            <h4 className={FOOTER_HEADING}>
              <span aria-hidden className="h-1.5 w-1.5 rounded-[1px_1px_2px_1px] bg-pc-primary" />
              站内导航
            </h4>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs text-(--pc-slate)">
              {NAV_ITEMS.map((l) => (
                <li key={l.to}>
                  <Link
                    className="group inline-flex items-center gap-1.5 rounded-[4px_4px_10px_4px] py-0.5 transition-colors hover:text-pc-primary"
                    to={l.to}
                  >
                    <l.Icon
                      aria-hidden
                      className={cn(l.color, "h-3.5 w-3.5 shrink-0 opacity-80")}
                    />
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className={FOOTER_HEADING}>
              <span aria-hidden className="h-1.5 w-1.5 rounded-[1px_1px_2px_1px] bg-pc-teal" />
              相关链接
            </h4>
            <ul className="space-y-2 text-xs text-(--pc-slate)">
              {VERSION_LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    className="inline-flex items-center gap-1.5 transition-colors hover:text-pc-primary"
                    href={l.href}
                  >
                    <Monitor aria-hidden className="h-3.5 w-3.5 text-pc-blue" />
                    {l.label}
                  </a>
                </li>
              ))}
              {INTERNAL_LINKS.map((l) => (
                <li key={l.to}>
                  <Link className="transition-colors hover:text-pc-primary" to={l.to}>
                    {l.label}
                  </Link>
                </li>
              ))}
              {EXTERNAL_LINKS.map((l) => (
                <li key={l.href}>
                  <a
                    className="group inline-flex items-center gap-1 transition-colors hover:text-pc-primary"
                    href={l.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {l.label}
                    <ArrowUpRight
                      aria-hidden
                      className="h-3 w-3 opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-9 flex flex-wrap items-center justify-between gap-2 border-t-2 border-dashed border-(--pc-border) pt-4 text-[11px] text-(--pc-faint)">
          <span>
            © {site.footer.sinceYear} - {new Date().getFullYear()} {name}
          </span>
          <span>
            {site.footer.icp} · {site.footer.police}
          </span>
        </div>
      </div>
    </footer>
  );
}
