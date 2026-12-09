/**
 * osu!standard playfield placement on a logical 1280×720 16:9 canvas
 */
export declare const PLAYFIELD_W = 512;
export declare const PLAYFIELD_H = 384;
export declare const CANVAS_W = 1280;
export declare const CANVAS_H = 720;
/** Canvas px per osu px: `CANVAS_H × 0.8 / PLAYFIELD_H`. */
export declare const SCALE: number;
/** Horizontal centring. */
export declare const OFFSET_X: number;
/** Vertical centring plus osu!'s 8-unit storyboard-alignment shift. */
export declare const OFFSET_Y: number;
