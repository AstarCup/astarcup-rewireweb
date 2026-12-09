import type { ReplayData } from '../types/index.js';
/**
 * Parses a `.osr` replay file (osu! stable or lazer). Resolves with the header fields,
 * the decoded input frames (millisecond `timeDelta`s, positions in osu!pixels), and —
 * for lazer replays — the trailing JSON `ScoreInfo` block. Rejects on malformed data.
 */
export declare function parseReplay(buffer: ArrayBuffer): Promise<ReplayData>;
