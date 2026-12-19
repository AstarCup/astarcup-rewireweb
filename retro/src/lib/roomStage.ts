import { CATEGORY_OPTIONS, type MatchRoom } from "@/lib/types";

/** 阶段下拉选项：与原后台一致，编号对应 round_number */
export const ROUND_OPTIONS = CATEGORY_OPTIONS.map((option, index) => ({
  value: String(index + 1),
  label: option.label,
}));

const STAGE_TOKENS = CATEGORY_OPTIONS.map((option) => option.label);
const ROUND_LABELS: Record<string, string> = Object.fromEntries(
  CATEGORY_OPTIONS.map((option, index) => [String(index + 1), option.label]),
);

/**
 * 房间阶段标签：优先从房间名解析（"GF"、"F #5"、"SF #60"），
 * 解析不到才用 roundNumber 映射。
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

export const ROOM_STATUS_LABEL: Record<string, string> = {
  open: "开放",
  full: "已满",
  closed: "已关闭",
};
