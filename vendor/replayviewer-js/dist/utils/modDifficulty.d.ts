import type { BeatmapData, ReplayData } from '../types/index';
/** osu!stable mod bitmask flags, as stored in `.osr` headers and `ReplayData.mods`. */
export declare const Mod: {
    readonly NoFail: number;
    readonly Easy: number;
    readonly TouchDevice: number;
    readonly Hidden: number;
    readonly HardRock: number;
    readonly SuddenDeath: number;
    readonly DoubleTime: number;
    readonly Relax: number;
    readonly HalfTime: number;
    readonly Nightcore: number;
    readonly Flashlight: number;
    readonly SpunOut: number;
    readonly Perfect: number;
};
/** True if the stable mod bitmask `mods` has any bit of `flag` set. */
export declare function hasMod(mods: number, flag: number): boolean;
/**
 * Mod-adjusted difficulty settings, computed once per load by
 * `computeModDifficulty(beatmap, replay)`. This object is the single source of
 * truth for difficulty-derived values: all consumers (rendering, hit detection,
 * scoring, audio) read from it — raw beatmap stats are never used directly.
 */
export interface ModDifficulty {
    /** Mod-adjusted approach rate (HR/EZ applied). */
    readonly ar: number;
    /** Mod-adjusted circle size (HR/EZ applied). */
    readonly cs: number;
    /** Mod-adjusted overall difficulty (HR/EZ applied; mania windows use the flat multiplier instead). */
    readonly od: number;
    /** Mod-adjusted HP drain rate (HR/EZ applied). */
    readonly hp: number;
    /** Approach-circle preempt time in beatmap ms, derived from AR. */
    readonly preemptMs: number;
    /** Hit-object fade-in duration in beatmap ms, derived from preempt. */
    readonly fadeInMs: number;
    /** Circle radius in osu!pixels (includes stable's 1.00041 factor; lazer drops it). */
    readonly circleRadiusPx: number;
    /** Integer (floored) std hit windows in ms — stable semantics: `int(|delta|) < window`. */
    readonly hitWindow300: number;
    readonly hitWindow100: number;
    readonly hitWindow50: number;
    /** Unrounded std hit windows in ms — lazer semantics: `|delta| <= windowU`. */
    readonly hitWindow300U: number;
    readonly hitWindow100U: number;
    readonly hitWindow50U: number;
    readonly taikoHitWindowGreat: number;
    readonly taikoHitWindowOk: number;
    readonly taikoHitWindowMiss: number;
    readonly taikoHitWindowGreatU: number;
    readonly taikoHitWindowOkU: number;
    readonly taikoHitWindowMissU: number;
    readonly maniaHitWindowPerfect: number;
    readonly maniaHitWindowGreat: number;
    readonly maniaHitWindowGood: number;
    readonly maniaHitWindowOk: number;
    readonly maniaHitWindowMeh: number;
    readonly maniaHitWindowMiss: number;
    /** Playback rate: 1.0 nomod, 1.5 DT/NC, 0.75 HT, or a custom lazer `speed_change`. */
    readonly speed: number;
    /**
     * Stable mod bitmask. For lazer replays (acronym mods) this is reconstructed
     * from the boolean flags below so bitmask-based consumers (score multiplier,
     * grade) keep working; mods with no stable bit (AC, CO) are only visible via
     * their flags.
     */
    readonly mods: number;
    readonly isHR: boolean;
    readonly isEZ: boolean;
    readonly isDT: boolean;
    readonly isHT: boolean;
    readonly isNC: boolean;
    readonly isHD: boolean;
    readonly isFL: boolean;
    readonly isNF: boolean;
    readonly isMirror: boolean;
    /**
     * osu!std playfield reflection, applied at render/query time (raw positions are never
     * mutated; stacking runs on the originals and its offset is applied after the flip, which
     * matches lazer reflecting before stacking): `flipX` maps `x → 512 − x`, `flipY` maps
     * `y → 384 − y`. HR sets `flipY`; Mirror sets them per its `reflection` setting
     * (Horizontal → X, Vertical → Y, Both → X + Y). Only std reads these.
     */
    readonly flipX: boolean;
    readonly flipY: boolean;
    readonly isFadeIn: boolean;
    readonly isCover: boolean;
    readonly coverCoverage: number;
    readonly coverAlong: boolean;
    readonly isSD: boolean;
    readonly isPF: boolean;
    readonly isAC: boolean;
    /** Traceable (TC): hit circles hidden, only approach circles remain. Local fork addition. */
    readonly isTC: boolean;
    /** True for lazer replays (has a `scoreInfo` block, or gameVersion >= 30000000). */
    readonly isLazer: boolean;
    readonly isCL: boolean;
    readonly lzNoSliderAcc: boolean;
    readonly lzLegacyNotelock: boolean;
    readonly lzLegacySound: boolean;
    readonly lzLegacyHP: boolean;
}
/**
 * Compute the mod-adjusted difficulty for a (beatmap, replay) pair. Dispatches
 * on lazer acronym mods when `replay.scoreInfo` is present, else on the stable
 * bitmask in `replay.mods`. Call once per load and pass the result everywhere.
 */
export declare function computeModDifficulty(beatmap: BeatmapData, replay: ReplayData): ModDifficulty;
