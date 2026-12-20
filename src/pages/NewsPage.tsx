import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { PageHeader, EmptyState } from "@/components/paper/paper";
import { Badge } from "@/components/ui/badge";
import { useFetch } from "@/hooks/useFetch";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { api } from "@/lib/api";
import type { NewsItem } from "@/lib/types";
import type { CSSProperties } from "react";

const NEWS_ACCENTS = [
  "var(--pc-yellow)",
  "var(--pc-teal)",
  "var(--pc-blue)",
  "var(--pc-primary)",
] as const;

export default function NewsPage() {
  const { data, loading, error, refetch } = useFetch<NewsItem[]>(() => api.get("/api/news"));
  const newsItems = data ?? [];

  return (
    <div>
      <PageHeader title="赛事资讯" tag="NEWS / 资讯" accent="var(--pc-yellow)" />
      <div className="mx-auto max-w-4xl px-4 py-10 md:px-8 md:py-12">
        {loading && <LoadingBlock label="加载资讯中…" />}
        {error && !loading && <ErrorBlock message={error} onRetry={() => void refetch()} />}
        {!loading && !error && newsItems.length === 0 && <EmptyState label="暂无资讯" />}
        <div className="space-y-6">
          {newsItems.map((item, index) => {
            const accent = NEWS_ACCENTS[index % NEWS_ACCENTS.length];
            return (
              <Link key={item.slug} to={`/news/${item.slug}`} className="group block">
                <article
                  className="paper-ticket paper-ticket--lift reveal-on-scroll"
                  style={
                    {
                      "--paper-accent": accent,
                      "--paper-tilt": index % 2 === 0 ? "-0.2deg" : "0.2deg",
                    } as CSSProperties
                  }
                >
                  <div className="flex flex-col sm:flex-row">
                    {/* 日期存根：用撕线与正文分开 */}
                    <div className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-dashed border-(--pc-border) px-5 py-4 sm:w-32 sm:flex-col sm:justify-center sm:border-r-2 sm:border-b-0 sm:px-4 sm:py-6">
                      <span
                        className="font-display text-4xl leading-none font-black tabular-nums transition-transform duration-200 group-hover:-rotate-3"
                        style={{ color: accent }}
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="text-center">
                        <Badge variant="outline" className="bg-(--pc-white)">
                          {item.date ? formatDate(item.date) : "即将发布"}
                        </Badge>
                        <span className="mt-1.5 block text-[10px] font-black tracking-[0.18em] text-(--pc-faint) uppercase">
                          Dispatch
                        </span>
                      </span>
                    </div>

                    <div className="flex-1 p-5 sm:p-6">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden
                          className="h-2 w-2 rounded-[1px_1px_2px_1px]"
                          style={{ backgroundColor: accent }}
                        />
                        <span className="text-[10px] font-black tracking-[0.18em] text-(--pc-faint) uppercase">
                          AstarCup News
                        </span>
                      </div>
                      <h2 className="mt-2 text-xl leading-snug font-black text-(--pc-ink) transition-colors group-hover:text-pc-primary md:text-2xl">
                        {item.title}
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-(--pc-slate)">
                        {item.description}
                      </p>
                      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-black text-pc-primary">
                        阅读全文
                        <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </div>
                  </div>
                </article>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
