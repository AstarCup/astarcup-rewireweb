/**
 * Shared data types for replays, beatmaps, skins, and judgement results — the canonical
 * field reference for the library. Parsers populate these; judges, timelines, playback,
 * and rendering consume them. Unless noted otherwise, times are milliseconds and
 * positions are osu! playfield coordinates (512×384).
 */
/** One input frame from the .osr LZMA stream. Produced by `parseReplay`. */
export interface ReplayFrame {
    /** Milliseconds since the previous frame; the leading frames may be negative (.osr quirk). */
    timeDelta: number;
    x: number;
    y: number;
    keys: number;
}
/**
 * A parsed .osr replay. Produced by `parseReplay`; consumed by judgement, playback,
 * and rendering.
 */
export interface ReplayData {
    /**
     * Ruleset the replay was played in: 0=osu!std, 1=taiko, 2=catch, 3=mania.
     * Rendering and judgement dispatch on this (not `BeatmapData.mode`), so std beatmaps
     * can host taiko/catch converts.
     */
    mode: number;
    gameVersion: number;
    /** MD5 of the .osu the replay was recorded on; used to pick the matching difficulty. */
    beatmapHash: string;
    username: string;
    replayHash: string;
    count300: number;
    count100: number;
    count50: number;
    countGeki: number;
    countKatu: number;
    countMiss: number;
    score: number;
    maxCombo: number;
    perfect: boolean;
    mods: number;
    /** Raw life-bar graph string from the header (`time|value,` pairs). */
    lifebarGraph: string;
    timestamp: bigint;
    frames: ReplayFrame[];
    replayId: bigint;
    scoreInfo?: ScoreInfo;
}
type LazerHitResult = 'none' | 'miss' | 'meh' | 'ok' | 'good' | 'great' | 'perfect' | 'small_tick_miss' | 'small_tick_hit' | 'large_tick_miss' | 'large_tick_hit' | 'small_bonus' | 'large_bonus' | 'ignore_miss' | 'ignore_hit' | 'combo_break' | 'slider_tail_hit' | 'legacy_combo_increase';
/** Per-result-type counts from a lazer replay's score payload. */
export type LazerStatistics = Partial<Record<LazerHitResult, number>>;
/**
 * One lazer mod. `settings` carries per-mod overrides (speed_change, AR/CS/OD/HP,
 * Classic sub-flags, …).
 */
export interface LazerMod {
    acronym: string;
    settings?: Record<string, unknown>;
}
/**
 * Lazer's trailing JSON score payload from the .osr (absent on stable replays).
 * Unknown fields are preserved as optional.
 */
export interface ScoreInfo {
    mods: LazerMod[];
    online_id?: number;
    statistics?: LazerStatistics;
    maximum_statistics?: LazerStatistics;
    client_version?: string;
    rank?: string;
    user_id?: number;
    pauses?: unknown[];
}
export interface HitCircle {
    type: 'circle';
    x: number;
    y: number;
    time: number;
    /** Hitsound bitmask: 1=normal, 2=whistle, 4=finish, 8=clap. */
    hitSound: number;
    hitSample: HitSample;
    newCombo: boolean;
    comboSkip: number;
    /**
     * Set by `applyStacking` after parsing; 0 = base position, N > 0 = drawn shifted
     * `-N * radius/10` in both x and y (earlier notes in a stack have higher values).
     */
    stackHeight: number;
}
export interface Slider {
    type: 'slider';
    x: number;
    y: number;
    time: number;
    /** B=bezier, L=linear, P=perfect circle, C=catmull. */
    curveType: 'B' | 'L' | 'P' | 'C';
    curvePoints: {
        x: number;
        y: number;
    }[];
    /** Times the ball traverses the path (1 = no repeat); total duration = slide duration × slides. */
    slides: number;
    /** Pixel length of one slide of the path, from the .osu. */
    length: number;
    hitSound: number;
    hitSample: HitSample;
    newCombo: boolean;
    comboSkip: number;
    /** Same semantics as HitCircle.stackHeight. */
    stackHeight: number;
    edgeSounds: number[];
    edgeSets: Array<{
        normalSet: number;
        additionSet: number;
    }>;
}
export interface Spinner {
    type: 'spinner';
    time: number;
    endTime: number;
    hitSound: number;
    hitSample: HitSample;
}
export interface ManiaHold {
    type: 'hold';
    x: number;
    time: number;
    endTime: number;
    hitSound: number;
    hitSample: HitSample;
}
export type HitObject = HitCircle | Slider | Spinner;
/**
 * Per-object sample overrides (the .osu hitSample field). Zero/empty values inherit
 * from the active timing point.
 */
export interface HitSample {
    normalSet: number;
    additionSet: number;
    index: number;
    volume: number;
    filename: string;
}
export interface TimingPoint {
    time: number;
    beatLength: number;
    meter: number;
    inherited: boolean;
    sampleSet: number;
    /** Custom-sample index for this region (2+ → numbered files like soft-hitnormal2). */
    sampleIndex: number;
    volume: number;
    kiai: boolean;
}
/** A parsed .osu beatmap. Produced by `parseBeatmap`. */
export interface BeatmapData {
    mode: 0 | 1 | 2 | 3;
    title: string;
    artist: string;
    version: string;
    audioFilename: string;
    audioLeadIn: number;
    approachRate: number;
    circleSize: number;
    overallDifficulty: number;
    hpDrainRate: number;
    sliderMultiplier: number;
    sliderTickRate: number;
    stackLeniency: number;
    formatVersion: number;
    timingPoints: TimingPoint[];
    hitObjects: HitObject[];
    maniaHolds: ManiaHold[];
    breaks: BreakPeriod[];
    rawOsu?: Uint8Array;
}
/** A [Events] break section; times in ms. */
export interface BreakPeriod {
    startTime: number;
    endTime: number;
}
/** Parsed skin.ini values (plus defaults where the ini is silent). */
export interface SkinConfig {
    comboColors: string[];
    hitCircleOverlap: number;
    hitCirclePrefix: string;
    scorePrefix: string;
    comboPrefix: string;
    sliderBorder: string;
    sliderTrackOverride: string | null;
    allowSliderBallTint: boolean;
    name: string;
    version: string;
    maniaSections: ManiaSkinSection[];
}
/** One [Mania] section from skin.ini; numeric fields keep the raw 480-px ini space. */
export interface ManiaSkinSection {
    keys: number;
    /** 480-space; lazer's runtime formula is `(480 - clamp(val, 240, 480)) * 1.6`. */
    hitPosition?: number;
    /** Per-column widths in 480-space (length = `keys`). */
    columnWidth?: number[];
    /** Per-column spacings in 480-space (between columns; length = `keys + 1` in ini, but typically `keys` or fewer). */
    columnSpacing?: number[];
    /** Per-column line widths; raw (NOT scaled by 1.6). */
    columnLineWidth?: number[];
    /** Raw value; default 1. */
    barlineHeight?: number;
    judgementLine?: boolean;
    keysUnderNotes?: boolean;
    /** `UpsideDown: 1` → flip the playfield (upscroll: notes rise from the bottom, hit at the top). */
    upsideDown?: boolean;
    /** 480-space; lazer formula `(480 - val) * 1.6`. */
    lightPosition?: number;
    scorePosition?: number;
    comboPosition?: number;
    /** 0=Stretch, 2=RepeatTop, 3=RepeatBottom, 4=RepeatTopAndBottom. */
    noteBodyStyle?: 0 | 2 | 3 | 4;
    /** 480-space ×1.6. */
    widthForNoteHeightScale?: number;
    /** FPS for hold-light animation; default 24 if ≤0. */
    lightFramePerSecond?: number;
    /**
     * Per-column image overrides keyed by raw ini key (0-based absolute column index).
     * Examples: 'NoteImage0', 'NoteImage0H', 'NoteImage0L', 'NoteImage0T',
     * 'KeyImage0', 'KeyImage0D'. Values are lowercased forward-slash stems (no extension).
     * The non-per-column keys 'StageHint' and 'StageLight' also live here.
     */
    imageLookups: Record<string, string>;
    /** Per-column background colour, 0-indexed (ini keys `Colour1..ColourN` are 1-based). '#rrggbbaa'. */
    colours: (string | undefined)[];
    /** Per-column press-light tint, 0-indexed. '#rrggbbaa'. */
    coloursLight: (string | undefined)[];
    colourColumnLine?: string;
    /** Colour of the judgement line drawn at the hit target when `judgementLine` is true. */
    judgementLineColour?: string;
}
/**
 * A decoded skin: sprites + sounds + parsed skin.ini. Produced by
 * `loadSkin`/`loadSkinFromDir`; combine skins with `mergeSkinAssets` or `buildSkin`.
 */
export interface SkinAssets {
    images: Map<string, ImageBitmap>;
    sounds: Map<string, AudioBuffer>;
    config: SkinConfig;
    spinnerImages: Map<string, ImageBitmap>;
}
/**
 * One judged event, produced by the per-ruleset judges and consumed by the
 * score/acc/combo/UR timelines, judgement popups, and hitsound playback.
 * Times are beatmap ms; x/y are playfield coordinates.
 */
export interface HitResult {
    /** Index into the judged object list (hitObjects, or the ruleset's converted objects). */
    objectIndex: number;
    judgement: 305 | 300 | 200 | 100 | 50 | 0;
    subResult?: 'head' | 'tail' | 'body';
    time: number;
    displayTime?: number;
    x: number;
    y: number;
    hitSound: number;
    comboBreak: boolean;
    isSliderSub?: boolean;
    accMax?: 300 | 150;
    comboIgnore?: boolean;
    catchType?: 'fruit' | 'droplet' | 'tinyDroplet' | 'banana';
    noteId?: number;
    strong?: boolean;
    strongSecondHitTime?: number;
    spinnerTotalRad?: number;
    spinnerBonusTimes?: number[];
}
export {};
