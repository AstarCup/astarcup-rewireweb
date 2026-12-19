import { assetUrl } from "@/lib/assetUrl";

export interface Wallpaper {
  id: string;
  name: string;
  file: string;
}

export const WALLPAPERS: Wallpaper[] = [
  { id: "bliss", name: "Bliss（蓝天、白云、绿草地）", file: assetUrl("wallpapers/bliss.svg") },
  { id: "luna", name: "Luna（经典蓝）", file: assetUrl("wallpapers/luna-blue.svg") },
  { id: "sunset", name: "落日（暖橙）", file: assetUrl("wallpapers/sunset.svg") },
];

export const DEFAULT_WALLPAPER = WALLPAPERS[0];

export function wallpaperById(id: string | null | undefined): Wallpaper {
  return WALLPAPERS.find((w) => w.id === id) ?? DEFAULT_WALLPAPER;
}
