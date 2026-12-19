import { useCallback, useEffect, useState } from "react";
import { api, type ApiResult } from "@/lib/api";

interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
}

/**
 * 简单的 GET 数据 hook：path 变化或 reload() 时重新请求，组件卸载/切换时中止旧请求。
 * path 传 null 表示不请求。
 */
export function useApi<T>(
  path: string | null,
  options?: { keepPreviousData?: boolean },
) {
  const keepPreviousData = options?.keepPreviousData ?? true;
  const [state, setState] = useState<ApiState<T>>({
    data: null,
    loading: path !== null,
    error: null,
  });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (path === null) {
      setState({ data: null, loading: false, error: null });
      return;
    }
    const controller = new AbortController();
    let alive = true;
    setState((prev) => ({
      data: keepPreviousData ? prev.data : null,
      loading: true,
      error: null,
    }));
    void api.get<T>(path, controller.signal).then((res: ApiResult<T>) => {
      if (!alive) return;
      if (res.ok) {
        setState({ data: res.data, loading: false, error: null });
      } else if (res.error.message !== "已取消") {
        setState({ data: null, loading: false, error: res.error.message });
      }
    });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [path, tick, keepPreviousData]);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  return { ...state, reload };
}
