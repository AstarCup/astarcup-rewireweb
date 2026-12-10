import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import type { PlayerStub } from "@/lib/types";

/** 创建对战 / 赛程共用的双选手下拉（标签与占位可自定义） */
export function PlayerSelect({
  players,
  value1,
  onChange1,
  value2,
  onChange2,
  label1 = "选手一",
  label2 = "选手二",
}: {
  players: PlayerStub[];
  value1: string;
  onChange1: (v: string) => void;
  value2: string;
  onChange2: (v: string) => void;
  label1?: string;
  label2?: string;
}) {
  return (
    <>
      <div className="grid gap-1.5">
        <Label>{label1}</Label>
        <Select value={value1} onValueChange={onChange1}>
          <SelectTrigger>
            <SelectValue placeholder="选择选手一" />
          </SelectTrigger>
          <SelectContent>
            {players.map((p) => (
              <SelectItem key={p.osuId} value={p.osuId}>
                {p.username}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label>{label2}</Label>
        <Select value={value2} onValueChange={onChange2}>
          <SelectTrigger>
            <SelectValue placeholder="选择选手二" />
          </SelectTrigger>
          <SelectContent>
            {players.map((p) => (
              <SelectItem key={p.osuId} value={p.osuId}>
                {p.username}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  );
}
