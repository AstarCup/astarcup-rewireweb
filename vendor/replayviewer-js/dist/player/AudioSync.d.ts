import type { BeatmapData, HitResult, HitSample } from '../types/index.js';
import type { ComboFrame } from '../renderer/HUDRenderer.js';
import type { TaikoInputEvent } from '../rulesets/taiko/input.js';
import type { StoryboardSample } from '../storyboard/types.js';
/**
 * Snapshot of every input needed to reproduce this session's audio offline (e.g. rendering
 * the song + hitsounds into an OfflineAudioContext). Produced by `AudioSync.getMixdownInputs()`;
 * consumers feed it to the same pure schedule/resolve functions in hitsoundSchedule.ts that
 * live playback uses. AudioSync owns this contract. Times are beatmap ms; volumes are 0..1.
 */
export interface MixdownInputs {
    songBuffer: AudioBuffer | null;
    skinSounds: ReadonlyMap<string, AudioBuffer>;
    beatmapSounds: ReadonlyMap<string, AudioBuffer> | null;
    lazerDefaultSounds: ReadonlyMap<string, AudioBuffer> | null;
    beatmap: BeatmapData;
    hitResults: readonly HitResult[];
    mode: 0 | 1 | 2 | 3;
    maniaSamples: ReadonlyMap<number, HitSample> | null;
    taikoGhostTaps: readonly TaikoInputEvent[] | null;
    comboFrames: readonly ComboFrame[];
    storyboardSamples: readonly StoryboardSample[] | null;
    storyboardSounds: ReadonlyMap<string, AudioBuffer>;
    introOffsetMs: number;
    oldOffsetMs: number;
    speed: number;
    isNC: boolean;
    musicVol: number;
    effectsVol: number;
}
/**
 * Live audio engine for a replay session: plays the song and schedules every hitsound on
 * one shared AudioContext, and exposes that hardware clock as the playback time source.
 * `currentTimeMs` returns presentation time in ms (beatmapMs = presMs × speed + introOffsetMs);
 * song and hitsounds are locked to the same AudioContext clock so they can never drift apart.
 * Owns its gain nodes and audio sources, but NOT the AudioContext (see `destroy`).
 */
export declare class AudioSync {
    private readonly ctx;
    private readonly songBuffer;
    private readonly _skinOnlySounds;
    private readonly _beatmapSounds;
    private _beatmapHitsounds;
    private readonly hitResults;
    private readonly beatmap;
    private readonly introOffsetMs;
    private readonly speed;
    private readonly oldOffsetMs;
    private readonly mode;
    private readonly maniaSamples;
    private readonly taikoGhostTaps;
    private readonly comboFrames;
    private readonly lazerDefaultSounds;
    private readonly _storyboardSamples;
    private _storyboardOn;
    private readonly _isNC;
    private _userRate;
    private readonly synthCache;
    private readonly songGain;
    private readonly effectsGain;
    private readonly _playBuffer;
    private readonly _playRate;
    private activeSong;
    private activeHitsounds;
    private _isPlaying;
    private _presTimeAtStart;
    private _ctxTimeAtStart;
    private _pausedPresTime;
    private _pendingSounds;
    private _pendingSoundIdx;
    private _flushTimer;
    private _sampleVoices;
    private _playGen;
    constructor(options: {
        ctx: AudioContext;
        songBuffer: AudioBuffer | null;
        skinSounds: Map<string, AudioBuffer>;
        beatmapSounds: Map<string, AudioBuffer>;
        beatmapHitsounds?: boolean;
        hitResults: readonly HitResult[];
        beatmap: BeatmapData;
        introOffsetMs: number;
        speed?: number;
        isNC?: boolean;
        userRate?: number;
        mode?: 0 | 1 | 2 | 3;
        maniaSamples?: ReadonlyMap<number, HitSample> | null;
        taikoGhostTaps?: readonly TaikoInputEvent[] | null;
        comboFrames?: readonly ComboFrame[];
        lazerDefaultSounds?: ReadonlyMap<string, AudioBuffer> | null;
        storyboardSamples?: readonly StoryboardSample[] | null;
        storyboardOn?: boolean;
    });
    setSongVolume(v: number): void;
    setEffectsVolume(v: number): void;
    /** Beatmap sounds the resolver may consult: the archive's files when ON, null when OFF. */
    private get _activeBeatmapSounds();
    /**
     * Toggle "Beatmap Hitsounds" live. Flips which sound map backs every resolved sample;
     * the PendingSound schedule is identity-only, so nothing about it changes — only the
     * buffer the resolver picks. If playing, reschedule hitsounds from the current position
     * (song clock untouched) so the change is audible on the next hit instead of after the
     * ~2s look-ahead window rolls over.
     */
    setBeatmapHitsounds(on: boolean): void;
    /**
     * Toggle storyboard samples live — the audio half of `RenderOptions.showStoryboard`; hosts
     * set both. Off drops them from the schedule (and from `getMixdownInputs`); a running sample
     * stops at once, as lazer stops long storyboard samples when playback is disabled.
     */
    setStoryboardSamples(on: boolean): void;
    /** Storyboard samples the schedule should carry right now (null when off or none). */
    private get _activeStoryboardSamples();
    private _rescheduleIfPlaying;
    /**
     * Snapshot the audio inputs for an offline mixdown (the offline twin of this live
     * scheduler). Volumes are read from the live gain nodes, so an offline render reflects
     * the current volume settings. Feed the result to the same pure schedule/resolve
     * functions in hitsoundSchedule.ts that live playback uses.
     */
    getMixdownInputs(): MixdownInputs;
    get isPlaying(): boolean;
    /**
     * Current presentation time (ms). Plain linear clock for every mode: the song is an
     * AudioBufferSourceNode started at `_ctxTimeAtStart` and its buffer advances at a constant
     * rate, so presentation time is an exact linear function of the AudioContext hardware
     * clock — monotonic and smooth by construction, with no slewing or jitter absorption needed.
     */
    get currentTimeMs(): number;
    /**
     * Set the user playback rate (clamped to 0.1..2). Deliberately does NOT restart the song
     * (no async, no _playGen races — pattern-matches setSongVolume, not seekTo). If playing,
     * re-anchor first so the clock is continuous across the slope change; the still-playing
     * source briefly runs at the old rate while the clock ticks at the new one — callers
     * should immediately follow with a seek-in-place (seekTo to the current position), which
     * restarts everything through the standard gen-guarded path.
     */
    setUserRate(rate: number): void;
    /** Clock function suitable for `Player.setClockFn`, so the playback loop follows the audio clock. */
    get clockFn(): () => number;
    /** Start (or restart) playback from a presentation time (ms). Resumes the AudioContext if suspended. */
    playFrom(presMs: number): Promise<void>;
    pause(): void;
    seekTo(presMs: number): Promise<void>;
    /** Stop everything and disconnect the gain nodes. Does NOT close the AudioContext — the caller owns it and may share it across sessions. */
    destroy(): void;
    private _startSong;
    private _scheduleHitsounds;
    private _flushPendingSounds;
    private _scheduleCombobreak;
    private _scheduleSpinnerBonus;
    private _scheduleStoryboardSample;
    private _scheduleResolvedSound;
    private _stopAll;
}
