/**
 * 裁判面板共享的常量与纯工具：
 * 原先 RULESET_NAMES / RULESET_OPTIONS 各写一份，!mp 命令解析在 chatCommands 与 refAgent 各写一份。
 */
import { slotCountError } from "@/lib/ref";

/** 规则集单一事实源：name 用于谱面卡片短徽章，label 用于房间设置下拉选项 */
export const RULESETS = [
  { id: 0, name: "osu!", label: "osu!（标准）" },
  { id: 1, name: "taiko", label: "taiko（太鼓）" },
  { id: 2, name: "catch", label: "catch（接水果）" },
  { id: 3, name: "mania", label: "mania（下落式）" },
] as const;

export const RULESET_NAMES: string[] = RULESETS.map((r) => r.name);
export const RULESET_OPTIONS = RULESETS.map((r) => ({ value: String(r.id), label: r.label }));

export function rulesetName(id: number): string {
  return RULESET_NAMES[id] ?? `ruleset ${id}`;
}

export interface MpCommand {
  /** 小写子命令；裸 `!mp` 为空字符串 */
  cmd: string;
  args: string[];
}

/** 解析 `!mp <cmd> [args...]`；不是 !mp 命令时返回 null。 */
export function parseMpCommand(text: string): MpCommand | null {
  const t = text.trim();
  if (!/^!mp(?:\s|$)/i.test(t)) return null;
  const parts = t
    .slice(4)
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return { cmd: (parts[0] ?? "").toLowerCase(), args: parts.slice(1) };
}

/** 人数文本 → max_participants（0 = 不限）；返回 error 时不提交 */
export function validateMaxParticipants(
  unlimited: boolean,
  value: string,
): { value?: number; error?: string } {
  if (unlimited) return { value: 0 };
  const n = Number(value);
  const err = slotCountError(n);
  if (err || n === 0) return { error: err ?? "请输入 2–16 之间的槽位数。" };
  return { value: n };
}
