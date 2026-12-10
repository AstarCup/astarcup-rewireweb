import type { ReactNode } from "react";
import { InlineAlert } from "@/components/paper/paper";
import { EmptyState } from "@/components/paper/paper";

/** 列表页共用的 loading / error / empty 三态包装 */
export function AsyncState({
  loading,
  error,
  isEmpty,
  onRetry,
  emptyLabel = "暂无数据",
  loadingLabel = "加载中…",
  children,
}: {
  loading: boolean;
  error?: string | null;
  isEmpty?: boolean;
  onRetry?: () => void;
  emptyLabel?: ReactNode;
  loadingLabel?: ReactNode;
  children: ReactNode;
}) {
  if (loading) {
    return <div className="py-12 text-center font-sans text-sm text-(--pc-faint)">{loadingLabel}</div>;
  }
  if (error) {
    return (
      <InlineAlert>
        <span>{error}</span>
        {onRetry && (
          <button type="button" onClick={onRetry} className="ml-3 underline underline-offset-2">
            重试
          </button>
        )}
      </InlineAlert>
    );
  }
  if (isEmpty) return <EmptyState label={emptyLabel} />;
  return <>{children}</>;
}
