import { useEffect, useMemo, useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { EmptyPane, ErrorPane, LoadingPane } from "@/components/ui/AppBits";
import type { AppProps } from "@/lib/app-registry";
import { fmtDate } from "@/lib/format";
import { renderMarkdown } from "@/lib/markdown";
import type { NewsDetail, NewsItem } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useWindowManager } from "@/lib/window-manager";

export default function NewsApp({ appProps, winId }: AppProps) {
  const { setTitle } = useWindowManager();
  const incomingSlug = typeof appProps.slug === "string" ? appProps.slug : null;
  const [slug, setSlug] = useState<string | null>(incomingSlug);

  // 首页点开另一条资讯时，复用已打开的资讯窗口并切到对应详情
  useEffect(() => {
    if (incomingSlug) setSlug(incomingSlug);
  }, [incomingSlug]);

  const list = useApi<NewsItem[]>(slug ? null : "/api/news");
  const detail = useApi<NewsDetail>(
    slug ? `/api/news/${encodeURIComponent(slug)}` : null,
    { keepPreviousData: false },
  );
  const detailHtml = useMemo(
    () => (detail.data ? renderMarkdown(detail.data.content || "") : ""),
    [detail.data],
  );

  useEffect(() => {
    if (slug) {
      setTitle(
        winId,
        detail.data ? `${detail.data.title || "未命名文章"} - 资讯` : "资讯",
      );
    } else {
      setTitle(winId, "资讯");
    }
  }, [detail.data?.title, setTitle, slug, winId]);

  if (slug) {
    return (
      <div className="app news-app">
        <div className="app-toolbar">
          <button type="button" className="xp-btn xp-btn--small" onClick={() => setSlug(null)}>
            « 返回列表
          </button>
          <span className="app-toolbar__title">资讯详情</span>
        </div>
        <div className="app-scroll news-detail">
          {detail.loading && !detail.data && <LoadingPane text="正在加载正文…" />}
          {detail.error && !detail.loading && (
            <ErrorPane message={detail.error} onRetry={detail.reload} />
          )}
          {detail.data && (
            <article>
              <h1 className="news-detail__title">{detail.data.title || "未命名文章"}</h1>
              <div className="news-detail__meta">
                <span>{detail.data.date || "即将发布"}</span>
                {detail.data.description && <span>{detail.data.description}</span>}
              </div>
              <div
                className="md-body"
                // renderMarkdown 内部已对所有文本做 HTML 转义，仅输出受控标签
                dangerouslySetInnerHTML={{ __html: detailHtml }}
              />
            </article>
          )}
        </div>
      </div>
    );
  }

  const items = list.data ?? [];

  return (
    <div className="app news-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="news" size={16} />
          资讯列表
        </span>
        <span className="app-toolbar__spacer" />
        {list.data && <span className="app-toolbar__count">共 {items.length} 条</span>}
        <button type="button" className="xp-btn xp-btn--small" onClick={list.reload}>
          刷新
        </button>
      </div>
      <div className="app-scroll">
        {list.loading && !list.data && <LoadingPane text="正在获取资讯…" />}
        {list.error && !list.loading && <ErrorPane message={list.error} onRetry={list.reload} />}
        {!list.loading && !list.error && items.length === 0 && <EmptyPane text="暂无资讯" />}
        <ul className="news-list">
          {items.map((item) => (
            <li key={item.id}>
              <button type="button" className="news-item" onClick={() => setSlug(item.slug)}>
                <span className="news-item__date">
                  {item.date ? fmtDate(item.date) : "即将发布"}
                </span>
                <span className="news-item__title">{item.title || "未命名资讯"}</span>
                {item.description && <span className="news-item__desc">{item.description}</span>}
                <span className="news-item__more">阅读全文 »</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
