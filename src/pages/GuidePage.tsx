import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { api } from "@/lib/api";
import { useFetch } from "@/hooks/useFetch";
import { parseFrontMatter, renderMarkdown } from "@/lib/markdown";
import type { SeasonRule } from "@/lib/types";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { EmptyState, PageHeader } from "@/components/paper/paper";
import { ErrorBlock, LoadingBlock } from "@/components/paper/feedback";
import "@/components/paper/prose.css";

// 内置兜底：管理后台还没写入的赛季用 src/data/guide/{赛季}.md
const guidesRaw = import.meta.glob("@/data/guide/*.md", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const bundled: Record<string, string> = Object.fromEntries(
  Object.entries(guidesRaw).map(([path, raw]) => [
    path.split("/").pop()?.replace(/\.md$/, "") ?? "",
    raw,
  ]),
);

/** 优先取 front matter 的 title，其次是正文第一个一级标题 */
function pickTitle(raw: string, season: string): string {
  const doc = parseFrontMatter(raw);
  if (doc.data.title) return doc.data.title;
  const h1 = /^#\s+(.+)$/m.exec(doc.content)?.[1]?.trim();
  return h1 || `AstarCup ${season.toUpperCase()} 比赛手册`;
}

export default function GuidePage() {
  // 管理后台「内容管理 → 赛季规则」写入 season_rules 表，这里是同一份数据
  const {
    data: remote,
    loading,
    error,
    refetch,
  } = useFetch<Record<string, string>>(async () => {
    const res = await api.get<SeasonRule[]>("/api/rules");
    if (!res.ok) return res;
    return {
      ok: true,
      data: Object.fromEntries(
        res.data
          .filter((r) => r.season && r.content?.trim())
          .map((r) => [r.season.toLowerCase(), r.content]),
      ),
      message: res.message,
    };
  });
  const [selected, setSelected] = useState<string>("");

  const docs = useMemo(() => ({ ...bundled, ...(remote ?? {}) }), [remote]);
  const seasons = useMemo(
    () => Object.keys(docs).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [docs],
  );
  // 默认展示最新一季；选中项失效时也回落到最新
  const season = selected && docs[selected] ? selected : (seasons[seasons.length - 1] ?? "");

  const raw = docs[season] ?? "";
  const doc = useMemo(() => parseFrontMatter(raw), [raw]);
  const html = renderMarkdown(doc.content);
  const hasDocs = seasons.length > 0;

  return (
    <div>
      <PageHeader title="比赛手册" tag="GUIDE / 手册" accent="var(--pc-blue)" />
      <div className="mx-auto max-w-4xl px-4 py-10 md:px-8 md:py-12">
        {loading && !hasDocs ? (
          <LoadingBlock label="加载比赛手册…" />
        ) : error && !hasDocs ? (
          <ErrorBlock message={error} onRetry={() => void refetch()} />
        ) : !hasDocs ? (
          <EmptyState label="暂无比赛手册，请等待管理员发布" />
        ) : (
          <>
            <div className="paper-toolbar mb-8 flex flex-wrap items-center gap-2 p-2.5">
              <FilterTabs
                options={seasons.map((se) => ({ value: se, label: se.toUpperCase() }))}
                value={season}
                onChange={setSelected}
              />
              <span className="ml-auto hidden max-w-[50%] truncate px-2 text-xs text-(--pc-faint) sm:block">
                {raw ? pickTitle(raw, season) : ""}
              </span>
            </div>
            <div
              className="paper-document"
              style={{ "--paper-accent": "var(--pc-blue)" } as CSSProperties}
            >
              <div className="prose-article" dangerouslySetInnerHTML={{ __html: html }} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
