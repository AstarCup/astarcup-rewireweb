/**
 * 房间人数上限输入（2–16 或「不限」） + 校验提示。
 * 创建房间与房间设置两处原先各写一份，现共用同一段表单结构。
 */
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface MaxParticipantsFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  unlimited: boolean;
  onUnlimitedChange: (unlimited: boolean) => void;
  error?: string | null;
  label?: string;
}

export function MaxParticipantsField({
  id,
  value,
  onChange,
  unlimited,
  onUnlimitedChange,
  error,
  label = "最大人数",
}: MaxParticipantsFieldProps) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <Input
          id={id}
          type="number"
          min={2}
          max={16}
          value={value}
          disabled={unlimited}
          onChange={(e) => onChange(e.target.value)}
          placeholder="2-16"
        />
        <Button
          type="button"
          variant={unlimited ? "primary" : "outline"}
          size="sm"
          aria-pressed={unlimited}
          onClick={() => onUnlimitedChange(!unlimited)}
        >
          不限
        </Button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
