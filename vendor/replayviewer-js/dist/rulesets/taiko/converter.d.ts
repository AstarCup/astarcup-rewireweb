import type { BeatmapData } from '../../types/index';
import type { TaikoHitObject } from './types';
/**
 * Derive a note's colour and finisher status from its .osu hitSound bitmask:
 * whistle/clap → rim (kat), finish → strong, as in TaikoBeatmapConverter.
 */
export declare function classifyTaikoHit(hitSound: number): {
    isRim: boolean;
    isStrong: boolean;
};
/**
 * Convert a beatmap's hit objects to taiko objects (TaikoBeatmapConverter port).
 * Handles both native taiko maps and std converts; output is time-sorted, with
 * each Hit assigned a unique `noteId`. Uses RAW (unmodded) difficulty — see below.
 */
export declare function convertBeatmapToTaiko(beatmap: BeatmapData): TaikoHitObject[];
