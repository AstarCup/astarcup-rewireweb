/**
 * 状态标签的单一事实源：原先散落在 pages 与 staff/referee 组件中，
 * 且同一状态出现过不同文案（如 approved「已审核 / 已通过」）。
 */
export type StatusVariant = "default" | "primary" | "teal" | "yellow" | "blue" | "outline";

export interface StatusMeta {
  label: string;
  variant: StatusVariant;
}

export const REG_STATUS_META: Record<string, StatusMeta> = {
  not_registered: { label: "未报名", variant: "outline" },
  registered: { label: "待审核", variant: "yellow" },
  approved: { label: "已通过", variant: "teal" },
};

/** 报名状态文案（供不需要 badge 的场景，如 Select 选项） */
export const REG_STATUS_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(REG_STATUS_META).map(([k, v]) => [k, v.label]),
);

export const REG_STATUS_VARIANT: Record<string, StatusVariant> = Object.fromEntries(
  Object.entries(REG_STATUS_META).map(([k, v]) => [k, v.variant]),
);

export const MATCHUP_STATUS_META: Record<string, StatusMeta> = {
  available: { label: "可预约", variant: "teal" },
  pending: { label: "待确认", variant: "yellow" },
  scheduled: { label: "已排期", variant: "blue" },
  completed: { label: "已完成", variant: "outline" },
};

export const SCHEDULE_STATUS_META: Record<string, StatusMeta> = {
  pending: { label: "待确认", variant: "yellow" },
  confirmed: { label: "已确认", variant: "teal" },
  completed: { label: "已完成", variant: "blue" },
  cancelled: { label: "已取消", variant: "outline" },
};

/** 裁判房间状态（Idle / Playing / Aborted） */
export const MATCH_STATUS_META: Record<string, StatusMeta> = {
  Idle: { label: "空闲", variant: "teal" },
  Playing: { label: "比赛中", variant: "yellow" },
  Aborted: { label: "已中止", variant: "primary" },
};

export const STATUS_META = {
  registration: REG_STATUS_META,
  matchup: MATCHUP_STATUS_META,
  schedule: SCHEDULE_STATUS_META,
  match: MATCH_STATUS_META,
} as const;

export type StatusDomain = keyof typeof STATUS_META;

export function statusMeta(domain: StatusDomain, status?: string | null): StatusMeta {
  return STATUS_META[domain][status ?? ""] ?? { label: status ?? "未知", variant: "outline" };
}

export function statusLabel(domain: StatusDomain, status?: string | null): string {
  return statusMeta(domain, status).label;
}

export function statusVariant(domain: StatusDomain, status?: string | null): StatusVariant {
  return statusMeta(domain, status).variant;
}
