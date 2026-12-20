import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { site } from "@/lib/site";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** 拆出名字开头的战队标签（如 [SHK]Guozi 1611）；只有后面确实还有名字时才拆 */
export function splitPlayerName(username: string) {
  const match = username.match(/^\[([^\]]+)\]\s*(.+)$/);
  const name = match?.[2].trim();
  if (!match || !name) return { name: username, tag: null };
  return { name, tag: match[1] };
}

/** osu! 头像：统一用 osuId 生成（username 版 URL 遇空格会失效），avatarUrl 缺失时兜底 */
export function osuAvatarUrl(osuId?: string | number | null): string | undefined {
  if (osuId === null || osuId === undefined || osuId === "") return undefined;
  return site.urls.osuAvatar(osuId);
}

/** Format a number to 2 decimals, trimming trailing zeros. */
export function fmt(n: number | string | null | undefined, digits = 2): string {
  if (n === null || n === undefined || n === "") return "-";
  const num = typeof n === "string" ? parseFloat(n) : n;
  if (Number.isNaN(num)) return "-";
  return parseFloat(num.toFixed(digits)).toString();
}

/** Format a unix count (e.g. combination/pp) to a locale string. */
export function fmtInt(n: number | string | null | undefined): string {
  if (n === null || n === undefined || n === "") return "0";
  const num = Number(n);
  if (Number.isNaN(num)) return "0";
  return num.toLocaleString("zh-CN");
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(iso?: string | null): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString("zh-CN", {
    timeZone: "Asia/Shanghai",
  });
}

const WALL_CLOCK_FORMAT = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** 后端将本地(+8)墙钟时间按 UTC 序列化(+00:00)，此处按 +08:00 墙钟解析，避免偏移 8 小时 */
export function formatWallClock(iso?: string | null): string {
  const p = wallClockParts(iso);
  if (!p) return "-";
  return `${p.year}年${p.month}月${p.day}日 ${p.hour}:${p.minute}`;
}

/** 秒 → mm:ss（padMinutes=true 时分钟也补零，用于倒计时） */
export function fmtMmss(total: number | null | undefined, padMinutes = false): string {
  if (total == null || !Number.isFinite(total)) return "-";
  const s = Math.max(0, Math.round(total));
  const m = Math.floor(s / 60);
  const sec = String(s % 60).padStart(2, "0");
  return `${padMinutes ? String(m).padStart(2, "0") : m}:${sec}`;
}

/** 时钟（HH:mm:ss，无日期），用于事件日志 */
export function formatClock(date: Date | string | number = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleTimeString("zh-CN", { hour12: false });
}

/** 文件名安全时间戳（UTC，YYYY-MM-DD-HH-mm-ss），用于导出日志文件名 */
export function fileTimestamp(date: Date | string | number = new Date()): string {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "1970-01-01-00-00-00";
  return d.toISOString().replace(/[:T]/g, "-").slice(0, 19);
}

/** 后端按 UTC 序列化的本地(+8)墙钟时间 → 原始组件，供各页面按需要格式化 */
export function wallClockParts(iso?: string | null): {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
} | null {
  if (!iso) return null;
  const naive = iso.replace(/Z$/, "").replace(/[+-]\d{2}:\d{2}$/, "");
  const d = new Date(`${naive}+08:00`);
  if (Number.isNaN(d.getTime())) return null;
  const parts = WALL_CLOCK_FORMAT.formatToParts(d);
  const get = (type: "year" | "month" | "day" | "hour" | "minute") =>
    parts.find((p) => p.type === type)?.value ?? "";
  const hour = get("hour") === "24" ? "00" : get("hour");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: hour.padStart(2, "0"),
    minute: get("minute").padStart(2, "0"),
  };
}

/**
 * 把后端按 UTC 序列化的 +8 墙钟时间还原成真实时刻。
 * 预约窗口等需要和 Date.now() 比较的地方用它，不能直接 new Date(iso)。
 */
export function wallClockDate(iso?: string | null): Date | null {
  const p = wallClockParts(iso);
  if (!p) return null;
  const date = new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00+08:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** 有限并发 map：用于批量请求时限制同时在途数量 */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (true) {
      const i = next++;
      if (i >= items.length) return;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

/** 排名展示：#1 / #1,234 */
export function fmtRank(rank: number | string | null | undefined): string {
  return `#${fmtInt(rank ?? 0)}`;
}

const PLATFORM_LABELS: Record<string, string> = {
  aiocqhttp: "QQ",
  qq_official: "QQ 官方",
  telegram: "Telegram",
};

/** `platform` 可能形如 `qq_official:123456`，这里只取适配器名做展示。 */
export function platformLabel(platform: string): string {
  const base = platform.split(":")[0];
  return PLATFORM_LABELS[base] ?? platform;
}

/** 平台账号展示：QQ 号直接显示，openid 只显示前后几位。 */
export function platformUserLabel(platform: string, userId: string): string {
  const base = platform.split(":")[0];
  if (base === "aiocqhttp") return `QQ ${userId}`;
  if (base === "qq_official") {
    const short = userId.length > 16 ? `${userId.slice(0, 8)}…${userId.slice(-6)}` : userId;
    return `QQ 官方账号（openid: ${short}）`;
  }
  return userId;
}
