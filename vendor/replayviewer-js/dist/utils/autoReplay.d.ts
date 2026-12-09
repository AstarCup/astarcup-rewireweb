import type { BeatmapData, ReplayData } from '../types/index';
/**
 * One synthesized input sample in ABSOLUTE beatmap ms. The per-ruleset Auto
 * generators emit these; `synthesizeAutoReplay` converts them to the
 * `ReplayFrame` timeDelta encoding the rest of the pipeline consumes.
 */
export interface AutoFrame {
    time: number;
    x: number;
    y: number;
    keys: number;
}
/**
 * Wrap generated auto-play frames into a stable-era `ReplayData` so the
 * existing judge/scoring/render pipeline consumes them unchanged.
 * Header counts are cosmetic — the score processor recomputes everything from
 * the judged hit results; `username = 'osu!'` serves as the display label, and
 * gameVersion < 30000000 keeps the stable judge path (no lazer scoreInfo block).
 * `mods` is the stable bitmask of the selected mods: the caller recomputes the
 * same `ModDifficulty` from it, so judgement/scoring/rendering/audio/stacking
 * all apply the mods — generators just place input against that modded difficulty.
 */
export declare function synthesizeAutoReplay(beatmap: BeatmapData, beatmapHash: string, autoFrames: AutoFrame[], mods?: number): ReplayData;
