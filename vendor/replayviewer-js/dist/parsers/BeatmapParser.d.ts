import type { BeatmapData } from '../types/index.js';
/**
 * Parses `.osu` beatmap text into structured data: metadata, difficulty settings,
 * timing points (time-sorted, uninherited-first at equal times), breaks, and
 * time-sorted hit objects (mania hold notes land in the separate `maniaHolds` list).
 * Coordinates and slider lengths are in osu!pixels; all times are milliseconds.
 */
export declare function parseBeatmap(text: string): BeatmapData;
