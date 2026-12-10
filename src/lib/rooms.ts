import type { MatchRoom } from "@/lib/types";
import { CATEGORY_OPTIONS } from "@/lib/types";

/** 阶段选项 / 编号映射统一由图池类别表派生（避免多处各写一份 QUA/RO16/...） */
export const STAGE_OPTIONS = CATEGORY_OPTIONS.map((o) => ({ value: o.value, label: o.label }));
const STAGE_TOKENS = CATEGORY_OPTIONS.map((o) => o.label);
const ROUND_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORY_OPTIONS.map((o, i) => [String(i + 1), o.label]),
);

/**
 * 房间阶段标签：优先从房间名解析（"GF"、"F #5"、"SF #60"、"QF #3"），
 * 解析不到才用 round_number 映射（老赛季数据的编号与新阶段编号不一致）。
 */
export function stageLabelOf(room: Pick<MatchRoom, "roomName" | "roundNumber">): string {
  const token =
    (room.roomName || "")
      .trim()
      .split(/[\s#]+/)[0]
      ?.toUpperCase() ?? "";
  if (STAGE_TOKENS.includes(token)) return token;
  return ROUND_LABELS[String(room.roundNumber)] ?? `R${room.roundNumber}`;
}
