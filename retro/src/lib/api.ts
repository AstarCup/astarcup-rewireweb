/**
 * 精简版 API 客户端：与旧项目保持相同的同源 /api 路径与响应信封解析。
 * 后端未启动时返回「网络错误」，页面内展示可重试的错误态。
 */

export interface ApiError {
  status: number;
  message: string;
}

export type ApiResult<T> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: ApiError };

interface RequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

/**
 * 默认走同源 /api（开发时由 Vite 代理转发到 rino.ink，部署在 rino.ink 下则天然同源）。
 * 需要直连其它源时在 .env 设置 VITE_API_BASE=https://rino.ink 或 https://rino.ink/api
 * （两种写法都兼容，路径里的 /api 前缀不会重复拼接）。
 */
const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");

function withBase(path: string): string {
  if (!API_BASE || /^https?:\/\//i.test(path)) return path;
  if (API_BASE.endsWith("/api") && path.startsWith("/api")) {
    return `${API_BASE}${path.slice("/api".length)}`;
  }
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const { method = "GET", body, signal } = options;
  const headers: Record<string, string> = {};
  let reqBody: BodyInit | undefined;
  if (body !== undefined) {
    if (body instanceof FormData) {
      // 让浏览器自己带 multipart boundary
      reqBody = body;
    } else if (body instanceof Blob) {
      reqBody = body;
    } else {
      headers["Content-Type"] = "application/json";
      reqBody = JSON.stringify(body);
    }
  }

  let res: Response;
  try {
    res = await fetch(withBase(path), {
      method,
      headers,
      body: reqBody,
      credentials: "include",
      signal,
    });
  } catch {
    if (signal?.aborted) {
      return { ok: false, error: { status: 0, message: "已取消" } };
    }
    return { ok: false, error: { status: 0, message: "网络错误，无法连接后端服务" } };
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }

  const envelope =
    payload && typeof payload === "object" ? (payload as Record<string, unknown>) : null;

  if (!res.ok) {
    const serverMessage = envelope?.error ?? envelope?.message;
    return {
      ok: false,
      error: {
        status: res.status,
        message:
          typeof serverMessage === "string" && serverMessage
            ? serverMessage
            : `请求失败 (${res.status})`,
      },
    };
  }

  if (envelope && "success" in envelope) {
    const message = typeof envelope.message === "string" ? envelope.message : undefined;
    if (envelope.success) {
      return { ok: true, data: envelope.data as T, message };
    }
    return {
      ok: false,
      error: {
        status: res.status,
        message: typeof envelope.error === "string" ? envelope.error : "请求失败",
      },
    };
  }

  return { ok: true, data: payload as T };
}

/** 下载二进制（zip 压缩包等）：失败时尽量解析后端 JSON 错误。 */
export async function fetchBlob(path: string): Promise<ApiResult<Blob>> {
  let res: Response;
  try {
    res = await fetch(withBase(path), { method: "GET", credentials: "include" });
  } catch {
    return { ok: false, error: { status: 0, message: "网络错误，无法连接后端服务" } };
  }
  if (!res.ok) {
    let message = `请求失败 (${res.status})`;
    try {
      const payload = (await res.json()) as Record<string, unknown>;
      const serverMessage = payload.error ?? payload.message;
      if (typeof serverMessage === "string" && serverMessage) message = serverMessage;
    } catch {
      /* ignore */
    }
    return { ok: false, error: { status: res.status, message } };
  }
  return { ok: true, data: await res.blob() };
}

/** 触发浏览器保存一个 Blob。 */
export function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const api = {
  get: <T>(path: string, signal?: AbortSignal) => request<T>(path, { method: "GET", signal }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string, body?: unknown) => request<T>(path, { method: "DELETE", body }),
};

/** 查询串构造：跳过 undefined / null / 空字符串 */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join("&")}` : "";
}
