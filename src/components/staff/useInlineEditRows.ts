import { useCallback, useRef, useState } from "react";

function sameDraft(a: object, b: object): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * 后台「表格里直接改字段」的共用草稿状态：
 * 服务端数据 → 每行的编辑副本；重新加载时保留尚未保存的行草稿。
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
  const baselineRef = useRef<Record<string, D>>(drafts);
  const draftsRef = useRef<Record<string, D>>(drafts);
  draftsRef.current = drafts;

  /**
   * 用服务端最新数据刷新表格，但保留「相对上次服务端快照有改动」的行草稿。
   * preserveDirty=false 时才是丢弃草稿的全量重置。
   */
  const reloadDrafts = useCallback(
    (list: readonly T[], preserveDirty = true) => {
      const next = build(list);
      let merged = next;
      if (preserveDirty) {
        const previous = draftsRef.current;
        const baseline = baselineRef.current;
        merged = {};
        for (const [key, fresh] of Object.entries(next)) {
          const old = previous[key];
          const oldBase = baseline[key];
          merged[key] = old && oldBase && !sameDraft(old, oldBase) ? { ...fresh, ...old } : fresh;
        }
      }
      baselineRef.current = next;
      draftsRef.current = merged;
      setDrafts(merged);
    },
    [build],
  );

  const resetDrafts = useCallback(
    (list: readonly T[]) => reloadDrafts(list, false),
    [reloadDrafts],
  );

  /** 保存成功后把这一行标记为干净；传入保存时的快照，避免请求期间的新编辑被误判为已保存 */
  const markClean = useCallback((key: string | number, savedDraft?: D) => {
    const k = String(key);
    const snapshot = savedDraft ?? draftsRef.current[k];
    if (!snapshot) return;
    baselineRef.current = { ...baselineRef.current, [k]: snapshot };
  }, []);

  const updateDraft = useCallback((key: string | number, patch: Partial<D>) => {
    const k = String(key);
    const next = {
      ...draftsRef.current,
      [k]: { ...draftsRef.current[k], ...patch },
    };
    draftsRef.current = next;
    setDrafts(next);
  }, []);
  return { drafts, updateDraft, resetDrafts, reloadDrafts, markClean };
}
