import { clamp } from "@/lib/format";

export interface IconPosition {
  x: number;
  y: number;
}

export const ICON_STORAGE_KEY = "astracup-retro:icon-positions";
export const ICON_WIDTH = 78;
export const ICON_HEIGHT = 86;
const ICON_PADDING = 10;
const ICON_GAP = 6;

export function loadIconPositions(): Record<string, IconPosition> {
  try {
    const raw = window.localStorage.getItem(ICON_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, IconPosition> = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!value || typeof value !== "object") continue;
      const { x, y } = value as { x?: unknown; y?: unknown };
      if (
        typeof x === "number" &&
        typeof y === "number" &&
        Number.isFinite(x) &&
        Number.isFinite(y)
      ) {
        out[id] = { x, y };
      }
    }
    return out;
  } catch {
    return {};
  }
}

/** 单列从上到下排，超出可用高度后自动折到下一列 */
export function autoLayoutPositions(
  ids: string[],
  workspaceWidth: number,
  workspaceHeight: number,
): Record<string, IconPosition> {
  const rows = Math.max(1, Math.floor((workspaceHeight - ICON_PADDING * 2) / ICON_HEIGHT));
  const out: Record<string, IconPosition> = {};
  ids.forEach((id, index) => {
    const col = Math.floor(index / rows);
    const row = index % rows;
    out[id] = {
      x: clamp(ICON_PADDING + col * (ICON_WIDTH + ICON_GAP), 0, Math.max(0, workspaceWidth - ICON_WIDTH)),
      y: clamp(ICON_PADDING + row * ICON_HEIGHT, 0, Math.max(0, workspaceHeight - ICON_HEIGHT)),
    };
  });
  return out;
}
