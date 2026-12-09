import type { LazerMod } from '../types/index';
/**
 * Lazer mod category. Selects the badge colour of the default (non-skin) mod icon,
 * matching osu!'s `OsuColour.ForModType`.
 */
export type ModType = 'DifficultyReduction' | 'DifficultyIncrease' | 'Automation' | 'Conversion' | 'Fun' | 'System';
/** Badge colour per category (osu! `OsuColour.ForModType`). */
export declare const MOD_TYPE_COLOUR: Readonly<Record<ModType, string>>;
/** How one mod is identified and drawn in the HUD mod-icon row. */
export interface ModIconSpec {
    /** Lazer acronym; also the label of the last-resort text fallback. */
    readonly acronym: string;
    /** Stable mod bitmask bit. */
    readonly bit?: number;
    /** Legacy skin sprite stem (`selection-mod-<stem>.png`).*/
    readonly stem?: string;
    /**
     * osu! default glyph basename (`Icons/Mods/<glyph>.png` in ppy/osu-resources). Listed only
     * for mods whose glyph ships in the lazer-defaults directory; see `loadLazerDefaultModIcons`.
     */
    readonly glyph?: string;
    readonly type: ModType;
}
/** Every mod the HUD can show, in display order. */
export declare const MOD_ICON_SPECS: readonly ModIconSpec[];
/**
 * The text lazer appends to a mod's icon (`Mod.ExtendedIconInformation`), or `''`: rate mods
 * at a non-default `speed_change` show `1.25x`; DA shows the one changed setting (`AR10`,
 * `CS4.5`) and nothing when zero or several changed. Settings absent from the replay are at
 * their defaults.
 */
export declare function extendedModIconInfo(mod: LazerMod): string;
/**
 * osu!'s default mod-icon textures (ppy/osu-resources `Textures/Icons/`), decoded but not yet
 * composed: the white badge (`BeatmapDetails/mod-icon`), the extension strip drawn behind the
 * badge when a mod has extended info (`BeatmapDetails/mod-icon-extender`), and the monochrome
 * glyphs (`Mods/mod-<name>`) keyed by acronym. See `loadLazerDefaultModIcons`.
 */
export interface LazerModIconTextures {
    readonly badge: ImageBitmap;
    readonly extender: ImageBitmap | null;
    readonly glyphs: ReadonlyMap<string, ImageBitmap>;
}
/**
 * Compose one of osu!'s default mod icons the way lazer's `ModIcon` does: badge tinted with
 * the category colour, glyph (aspect-fit to the same square, so it spans the badge width)
 * drawn 10% of the way from black toward that colour. With `extended` text (and an extender
 * texture) the icon grows to the right: a strip in the colour darkened ×1/3.8 behind the
 * badge, carrying the text in the category colour.
 */
export declare function composeModIcon(textures: LazerModIconTextures, spec: ModIconSpec, extended?: string): ImageBitmap | undefined;
/**
 * Acronyms of the mods to show for a score, in `MOD_ICON_SPECS` order. Lazer replays are
 * read from their acronym list (mods with no stable bit — CL, DA, AC, CO, DC — only exist
 * there); stable replays from the bitmask. NC implies DT and PF implies SD in the stable
 * bitmask, so DT is hidden under NC and SD under PF.
 */
export declare function activeModAcronyms(mods: number, lazerMods?: readonly LazerMod[]): string[];
