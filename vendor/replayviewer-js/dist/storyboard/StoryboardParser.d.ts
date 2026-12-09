/**
 * Storyboard text parser — a line-for-line port of lazer's `LegacyStoryboardDecoder` (plus the
 * few `[General]`/`[Events]` facts the beatmap decoder owns: epilepsy flag and background file).
 *
 * Both streams feed one model: the difficulty's `.osu` is parsed first, then the shared `.osb`,
 * so within a layer `.osu` elements draw behind `.osb` elements. Every line is parsed inside its
 * own try/catch: a malformed line is dropped and parsing continues, exactly as lazer logs and
 * skips. Leading whitespace is significant (command depth), so callers must pass raw text.
 */
import type { StoryboardData } from './types';
/**
 * Parse a difficulty's `[Events]` and (optionally) the set's shared `.osb` into one storyboard.
 *
 * @param osuText  Raw `.osu` text (untrimmed lines). Its `osu file format vN` header selects the
 *                 decoder version for both streams (v<6 animation frame-delay correction).
 * @param osbText  Raw `.osb` text, or null when the set has none.
 */
export declare function parseStoryboard(osuText: string, osbText?: string | null): StoryboardData;
