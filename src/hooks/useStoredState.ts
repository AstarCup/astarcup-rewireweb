import { useCallback, useState } from "react";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * 与 localStorage/sessionStorage 同步的状态。
 * `json=true` 时自动 JSON 序列化；读取失败时回退默认值（隐私模式 / 脏数据）。
 */
export function useStoredState<T extends string | boolean | number | object | null>(
  key: string,
  initial: T,
  options: { storage?: StorageLike; json?: boolean } = {},
): [T, (value: T | ((prev: T) => T)) => void] {
  const storage = options.storage;
  const json = options.json ?? false;

  const read = useCallback((): T => {
    if (!storage) return initial;
    try {
      const raw = storage.getItem(key);
      if (raw === null) return initial;
      if (json) return JSON.parse(raw) as T;
      if (typeof initial === "boolean") return (raw === "true") as T;
      if (typeof initial === "number") return Number(raw) as T;
      return raw as T;
    } catch {
      return initial;
    }
    // initial 只在挂载时用于兜底，不应成为依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storage, key, json]);

  const [value, setValue] = useState<T>(read);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const resolved =
          typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        if (storage) {
          try {
            storage.setItem(key, json ? JSON.stringify(resolved) : String(resolved));
          } catch {
            // 隐私模式下写入失败时仍更新内存状态
          }
        }
        return resolved;
      });
    },
    [storage, key, json],
  );

  return [value, set];
}
