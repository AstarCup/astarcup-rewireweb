import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { renderMarkdown } from "@/lib/markdown";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorBlock, LoadingBlock } from "@/components/paper/feedback";
import { EmptyState } from "@/components/paper/paper";
import { api } from "@/lib/api";
import type { NewsDetail } from "@/lib/types";
import "@/components/paper/prose.css";

interface DetailState {
  data: NewsDetail | null;
  loading: boolean;
  error: string | null;
  status?: number;
}

export default function NewsDetailPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [state, setState] = useState<DetailState>({ data: null, loading: true, error: null });
  const [reloadKey, setReloadKey] = useState(0);

  // useFetch 只在挂载时拉取，没有 slug 这类依赖键；这里保留手写 effect 以在 slug 变化时重新请求并忽略过期响应
  useEffect(() => {
    let cancelled = false;
    setState({ data: null, loading: true, error: null });
    void api.get<NewsDetail>(`/api/news/${encodeURIComponent(slug ?? "")}`).then((res) => {
      if (cancelled) return;
      if (res.ok) setState({ data: res.data, loading: false, error: null });
      else
        setState({
          data: null,
          loading: false,
          error: res.error.message,
          status: res.error.status,
        });
    });
    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  if (state.loading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 md:px-8">
        <LoadingBlock label="加载资讯中…" />
      </div>
    );
  }

  const item = state.data;
  if (!item) {
    if (state.status !== 404) {
      return (
        <div className="mx-auto max-w-2xl px-4 py-12 md:px-8">
          <ErrorBlock
            message={state.error ?? "加载文章失败"}
            onRetry={() => setReloadKey((n) => n + 1)}
          />
        </div>
      );
    }
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 md:px-8">
        <EmptyState
          title="文章不存在"
          label={state.error || "没有找到对应的文章，可能已被移除。"}
          action={
            <Button asChild variant="outline">
              <Link to="/news">← 返回资讯列表</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const html = renderMarkdown(item.content);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 md:px-8 md:py-12">
      <div className="mb-5">
        <Button asChild variant="outline" size="sm">
          <Link to="/news">
            <ArrowLeft className="h-4 w-4" />
            资讯列表
          </Link>
        </Button>
      </div>

      <article
        className="paper-document"
        style={{ "--paper-accent": "var(--pc-yellow)" } as CSSProperties}
      >
        <header className="mb-8 border-b-2 border-dashed border-(--pc-border) pb-6">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="paper-kicker">NEWS</span>
            {item.date && <Badge variant="outline">{item.date}</Badge>}
          </div>
          <h1 className="font-display text-3xl leading-tight font-black tracking-tight text-(--pc-ink) md:text-4xl">
            {item.title || "未命名文章"}
          </h1>
        </header>

        <div className="prose-article" dangerouslySetInnerHTML={{ __html: html }} />
      </article>

      <div className="mt-9 flex justify-center">
        <Button asChild variant="outline">
          <Link to="/news">
            <ArrowLeft className="h-4 w-4" />
            返回资讯列表
          </Link>
        </Button>
      </div>
    </div>
  );
}
