import type { BeatmapData, HitResult, HitSample } from '../types/index.js';
import type { ComboFrame } from '../renderer/HUDRenderer.js';
import type { TaikoInputEvent } from '../rulesets/taiko/input.js';
import type { StoryboardSample } from '../storyboard/types.js';
/**
 * Kind of sound in the schedule: the four hit-sample stems, the two skin-only effects, and a
 * storyboard `Sample` event (`customFile` = its storyboard path, `sampleSet`/`sampleIndex` 0).
 */
export type PendingSoundType = 'normal' | 'whistle' | 'finish' | 'clap' | 'combobreak' | 'spinnerbonus' | 'storyboard';
/**
 * One scheduled sound: when (beatmap ms, `oldOffsetMs` already applied) plus the resolved
 * sample identity (`type`/`sampleSet`/`sampleIndex`/`customFile`) to look up at play time.
 * Identity-only — holds no AudioBuffer, so the same schedule works live and offline.
 */
export interface PendingSound {
    beatmapMs: number;
    type: PendingSoundType;
    sampleSet: number;
    sampleIndex: number;
    customFile: string;
    volume?: number;
}
/** Inputs to `computeHitsoundSchedule`. All times are beatmap ms. */
export interface HitsoundScheduleInputs {
    mode: 0 | 1 | 2 | 3;
    beatmap: BeatmapData;
    hitResults: readonly HitResult[];
    maniaSamples: ReadonlyMap<number, HitSample> | null;
    taikoGhostTaps: readonly TaikoInputEvent[] | null;
    comboFrames: readonly ComboFrame[];
    oldOffsetMs: number;
    fromBeatmapMs: number;
    storyboardSamples?: readonly StoryboardSample[] | null;
}
/**
 * Build the sorted hitsound queue for a replay. Pure: no audio nodes, no AudioContext,
 * no instance state. Dispatches by mode; the result is sorted ascending by beatmapMs so
 * both the live flush loop and the offline mixdown can consume it in time order.
 */
export declare function computeHitsoundSchedule(input: HitsoundScheduleInputs): PendingSound[];
/** Dependencies for `resolveSample`. Pure lookups plus a mutable synth cache; usable live or offline. */
export interface SampleResolverDeps {
    mode: 0 | 1 | 2 | 3;
    skinSounds: ReadonlyMap<string, AudioBuffer>;
    beatmapSounds: ReadonlyMap<string, AudioBuffer> | null;
    lazerDefaultSounds: ReadonlyMap<string, AudioBuffer> | null;
    synthCache: Map<string, AudioBuffer>;
    ctx: BaseAudioContext;
}
/** Look up `${basename}{.wav|.mp3|.ogg}` in a sound map; null if none present. */
export declare function lookupSkinSound(skinSounds: ReadonlyMap<string, AudioBuffer>, basename: string): AudioBuffer | null;
/**
 * Skin-effect sample (combobreak, spinnerbonus): a beatmap-shipped file wins over the skin's
 * when beatmap hitsounds are on (`beatmapSounds` non-null), as with the beatmap skin in osu!.
 */
export declare function lookupEffectSound(skinSounds: ReadonlyMap<string, AudioBuffer>, beatmapSounds: ReadonlyMap<string, AudioBuffer> | null, basename: string): AudioBuffer | null;
/**
 * Look up a beatmap-specified custom sample filename (`HitSample.filename`) in the beatmap's
 * sounds. The `.osu` field carries an extension (`piano_c4.wav`) and arbitrary casing, while
 * the sound map is keyed by lowercased basename, so: strip any directory prefix, lowercase,
 * try the name as written, then drop a trailing `.wav`/`.mp3`/`.ogg` and walk the extension
 * order (osu! looks up both the filename and its extension-less stem, so a `foo.wav` reference
 * still finds an archive's `foo.ogg`).
 */
export declare function lookupCustomSound(beatmapSounds: ReadonlyMap<string, AudioBuffer>, filename: string): AudioBuffer | null;
/**
 * Resolve a storyboard `Sample` path. The beatmap map is keyed by lowercased full archive path
 * as well as basename, so: the path as written (`\\` → `/`, lowercased), then its stem with
 * `.wav`/`.mp3`/`.ogg` (`StoryboardSampleInfo.LookupNames` tries the name and the name without
 * its extension), then the basename cascade of `lookupCustomSound`, then the user skin by
 * basename (lazer's `SkinnableSound` falls through to it). Null ⇒ silent; there is no synth proxy.
 * Independent of the "Beatmap Hitsounds" toggle — the storyboard owns these files.
 */
export declare function lookupStoryboardSample(beatmapSounds: ReadonlyMap<string, AudioBuffer>, skinSounds: ReadonlyMap<string, AudioBuffer>, path: string): AudioBuffer | null;
/**
 * Resolve one sample identity to an AudioBuffer (never null — the synth fallback always
 * produces a buffer). Mirrors osu!'s beatmap-skin → user-skin → default cascade:
 *
 * 1. `customFile` (set only on the hitnormal slot) → the beatmap's file by name. If the file
 *    is missing, or beatmap hitsounds are off, the sample degrades to a plain `normal-hitnormal`
 *    (bank "normal", no custom index — how lazer's FileHitSampleInfo falls back), not to the
 *    object's bank.
 * 2. Beatmap sounds, only when the custom index is ≥ 1: `{set}-hit{type}{N}` (suffix only for
 *    N ≥ 2, and then mandatory — a `soft-hitnormal3` section never falls back to the beatmap's
 *    `soft-hitnormal`), then the bare "universal" `hit{type}`. Index 0 never reads beatmap files,
 *    even when the archive ships `{set}-hit{type}`.
 * 3. User skin, which never uses the custom index: `{set}-hit{type}` → `hit{type}`.
 * 4. Lazer-default `{set}-hit{type}` → synth.
 *
 * Taiko prefixes every name with `taiko-` and never falls through to non-prefixed names
 * (lazer's LegacyTaikoSampleInfo strips them), so a skin without taiko-*-hit*.wav never plays
 * its standard hitsounds; provide a skin baseline that ships taiko-{normal,soft}-hit* if the
 * synth fallback should never be heard.
 */
export declare function resolveSample(type: 'normal' | 'whistle' | 'finish' | 'clap', sampleSet: number, sampleIndex: number, customFile: string, deps: SampleResolverDeps): AudioBuffer;
