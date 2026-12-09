import type { ReplayData } from '../../types/index';
/** A single key edge decoded from the replay: a press or release of one column at `time` ms. */
export interface ManiaInputEvent {
    time: number;
    column: number;
    kind: 'press' | 'release';
}
/**
 * Decode each .osr frame's MouseX as a column bitmask:
 * LSB = column 0, bit i = column i. Only bits 0..totalColumns-1 are honoured —
 * stable's first replay frame encodes its cursor-X marker (`256` = bit 8) in
 * MouseX, which would otherwise leak as a spurious column-8 press. ppy/osu's
 * LegacyReplayDecoder applies the same `i < TotalColumns` clip.
 *
 * cumTime accumulates negative deltas (lazer encodes audio lead-in as a
 * negative first delta; dropping it shifts the whole timeline forward past
 * every hit window). Output events are emitted in frame order; once spurious
 * bits are masked off, the event stream is monotonic in time.
 */
export declare function maniaFrames(replay: ReplayData, totalColumns: number): ManiaInputEvent[];
