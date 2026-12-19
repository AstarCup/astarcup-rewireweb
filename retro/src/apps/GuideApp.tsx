import { useMemo, useState } from "react";
import { XpIcon } from "@/components/icons/XpIcon";
import { EmptyPane, ErrorPane, LoadingPane } from "@/components/ui/AppBits";
import { fmtDateTime } from "@/lib/format";
import { renderMarkdown } from "@/lib/markdown";
import { useSystem } from "@/lib/system";
import type { SeasonRule } from "@/lib/types";
import { useApi } from "@/lib/useApi";

export default function GuideApp() {
  const { settings } = useSystem();
  const { data, loading, error, reload } = useApi<SeasonRule[]>("/api/rules");
  const [selected, setSelected] = useState<string | null>(null);

  const docs = useMemo(() => {
    const map: Record<string, string> = {};
    for (const rule of data ?? []) {
      if (rule.season && rule.content?.trim()) map[rule.season.toLowerCase()] = rule.content;
    }
    return map;
  }, [data]);

  const seasons = useMemo(
    () => Object.keys(docs).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    [docs],
  );

  const current = settings?.current_season?.toLowerCase();
  const season =
    selected && docs[selected]
      ? selected
      : current && docs[current]
        ? current
        : (seasons[seasons.length - 1] ?? "");
  const html = useMemo(() => renderMarkdown(docs[season] ?? ""), [docs, season]);
  const updatedAt = (data ?? []).find(
    (rule) => (rule.season ?? "").toLowerCase() === season,
  )?.updatedAt;

  return (
    <div className="app guide-app">
      <div className="app-toolbar">
        <span className="app-toolbar__title">
          <XpIcon name="book" size={16} />
          比赛手册
        </span>
        <span className="app-toolbar__spacer" />
        {updatedAt && (
          <span className="app-toolbar__count">更新于 {fmtDateTime(updatedAt)}</span>
        )}
        <button type="button" className="xp-btn xp-btn--small" onClick={reload}>
          刷新
        </button>
      </div>
      {loading && !data && <LoadingPane text="正在获取手册…" />}
      {error && !loading && <ErrorPane message={error} onRetry={reload} />}
      {!loading && !error && seasons.length === 0 && <EmptyPane text="暂无手册" />}
      {seasons.length > 0 && (
        <>
          <div className="players-tabs">
            {seasons.map((s) => (
              <button
                key={s}
                type="button"
                className={`players-tab ${season === s ? "is-active" : ""}`}
                onClick={() => setSelected(s)}
              >
                {s.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="app-scroll guide-body">
            <article
              className="md-body"
              // renderMarkdown 内部已转义文本，只输出受控标签
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>
        </>
      )}
    </div>
  );
}
