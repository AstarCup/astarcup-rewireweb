/**
 * Darken the rect (x, y, w, h) except for a circular reveal centred at (cx, cy) with outer
 * radius `outerR`; the reveal is fully transparent inside `outerR × innerRatio` and
 * smoothsteps to opaque black at `outerR`. All values are in the caller's canvas coords.
 */
export declare function drawFlashlightReveal(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerRatio: number, x: number, y: number, w: number, h: number): void;
