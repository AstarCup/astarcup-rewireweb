import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useFetch } from "@/hooks/useFetch";
import { parseFrontMatter, renderMarkdown } from "@/lib/markdown";
import type { SeasonRule } from "@/lib/types";
import { FilterTabs } from "@/components/ui/FilterTabs";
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
  const { data: remote } = useFetch<Record<string, string>>(async () => {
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

  return (
    <div>
      <div className="mx-auto max-w-3xl px-4 py-10 md:px-8">
        <div className="mb-8 flex flex-wrap items-center gap-3">
          {/* 原 season tab 为默认尺寸按钮，用任意变体保持 FilterTabs 内按钮尺寸不变 */}
          <FilterTabs
            options={seasons.map((se) => ({ value: se, label: se.toUpperCase() }))}
            value={season}
            onChange={setSelected}
            className="[&_button]:h-10 [&_button]:rounded-xl [&_button]:px-6 [&_button]:py-3 [&_button]:text-sm"
          />
          <span className="text-sm text-(--pc-faint)">{raw ? pickTitle(raw, season) : ""}</span>
        </div>
        <div className="prose-article" dangerouslySetInnerHTML={{ __html: html }} />
      </div>
    </div>
  );
}
