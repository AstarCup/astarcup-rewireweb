import { useCallback, useState } from "react";

/**
 * 后台「表格里直接改字段」的共用草稿状态：
 * 服务端数据 → 每行的编辑副本，保存后由调用方重新 load 覆盖。
 */
export function useInlineEditRows<T, D extends object>(
  items: readonly T[],
  getKey: (item: T) => string | number,
  toDraft: (item: T) => D,
) {
  const build = useCallback(
    (list: readonly T[]) =>
      Object.fromEntries(list.map((item) => [String(getKey(item)), toDraft(item)])) as Record<
        string,
        D
      >,
    [getKey, toDraft],
  );
  const [drafts, setDrafts] = useState<Record<string, D>>(() => build(items));
  const resetDrafts = useCallback((list: readonly T[]) => setDrafts(build(list)), [build]);
  const updateDraft = useCallback(
    (key: string | number, patch: Partial<D>) =>
      setDrafts((d) => ({
        ...d,
        [String(key)]: { ...d[String(key)], ...patch },
      })),
    [],
  );
  return { drafts, updateDraft, resetDrafts };
}
