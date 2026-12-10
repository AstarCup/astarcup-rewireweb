import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export interface FilterOption {
  value: string;
  label: string;
}

/** 页面顶部共用的筛选 tab（赛季 / 分类等） */
export function FilterTabs({
  options,
  value,
  onChange,
  className,
  formatLabel,
}: {
  options: readonly FilterOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  formatLabel?: (label: string) => string;
}) {
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Button
            key={o.value}
            type="button"
            size="sm"
            variant={active ? "primary" : "outline"}
            onClick={() => onChange(o.value)}
          >
            {formatLabel ? formatLabel(o.label) : o.label}
          </Button>
        );
      })}
    </div>
  );
}
