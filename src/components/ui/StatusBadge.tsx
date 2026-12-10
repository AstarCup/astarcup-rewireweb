import { Badge } from "@/components/ui/badge";
import { statusMeta, type StatusDomain } from "@/lib/status";

/** 统一状态徽章：状态 → 文案 / 配色由 lib/status.ts 决定。 */
export function StatusBadge({
  domain,
  status,
  showUnknown = false,
  className,
}: {
  domain: StatusDomain;
  status?: string | null;
  /** 默认空状态不渲染（如未报名的用户） */
  showUnknown?: boolean;
  className?: string;
}) {
  if (!status && !showUnknown) return null;
  const meta = statusMeta(domain, status);
  return (
    <Badge variant={meta.variant} className={className}>
      {meta.label}
    </Badge>
  );
}
