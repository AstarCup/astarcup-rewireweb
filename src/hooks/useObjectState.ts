import { useCallback, useState } from "react";

/** 对象表单字段的通用更新器：setField("name")(value) */
export function useObjectState<T extends Record<string, unknown>>(initial: T) {
  const [value, setValue] = useState<T>(initial);
  const setField = useCallback(
    <K extends keyof T>(key: K) =>
      (next: T[K] | ((prev: T[K]) => T[K])) =>
        setValue((prev) => ({
          ...prev,
          [key]: typeof next === "function" ? (next as (p: T[K]) => T[K])(prev[key]) : next,
        })),
    [],
  );
  const reset = useCallback(() => setValue(initial), [initial]);
  return [value, setValue, setField, reset] as const;
}
