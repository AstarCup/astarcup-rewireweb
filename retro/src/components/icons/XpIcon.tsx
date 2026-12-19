/**
 * Windows XP 时代的图标：全部使用 public/xp-icons 下的经典 XP 位图资源。
 */
import { assetUrl } from "@/lib/assetUrl";

export type XpIconName =
  | "computer"
  | "folder"
  | "mydocs"
  | "recycle"
  | "network"
  | "browser"
  | "news"
  | "schedule"
  | "players"
  | "notepad"
  | "display"
  | "control"
  | "run"
  | "shutdown"
  | "restart"
  | "standby"
  | "user"
  | "volume"
  | "shield"
  | "help"
  | "search"
  | "logoff"
  | "about"
  | "drive"
  | "flag"
  | "mappool"
  | "book"
  | "trophy"
  | "mail"
  | "register"
  | "admin"
  | "desktop";

/** 经典 Windows XP 位图图标；Windows 徽标使用 XP 的四色旗资源。 */
const ICON_ASSETS: Record<XpIconName, string> = {
  about: "WindowsXPSystemInformation.webp",
  admin: "AdministrativeToolsXP.webp",
  book: "WindowsXPAddressBook.webp",
  browser: "internet-explorer.png",
  computer: "xp-my-computer-48.png",
  control: "control-panel.png",
  desktop: "WindowsXPShowDesktop.webp",
  display: "WindowsXPDisplay.webp",
  drive: "xp-hard-drive-48.png",
  flag: "xp-flag.png",
  folder: "xp-folder-48.png",
  help: "WindowsXPHelp.webp",
  logoff: "WindowsXPLogOff.webp",
  mail: "WindowsXPMail.webp",
  mappool: "WindowsXPAudioCD.webp",
  mydocs: "xp-my-documents-48.png",
  network: "my-network-places.png",
  news: "WindowsXPMyRecentDocuments.webp",
  notepad: "notepad.png",
  players: "WindowsXPUsers.webp",
  recycle: "xp-recycle-bin-empty-48.png",
  register: "WindowsXPTextFile.webp",
  restart: "WindowsXPSystemRestore.webp",
  run: "WindowsXPRun.webp",
  schedule: "WindowsXPDateAndTime.webp",
  search: "WindowsXPMagnify.webp",
  shield: "WindowsXPSecurityCenter.webp",
  shutdown: "WindowsXPShutDown.webp",
  standby: "WindowsHibernate.webp",
  trophy: "WindowsXPFavorite.webp",
  user: "WindowsXPUser.png",
  volume: "WindowsXPSound.webp",
};

export function XpIcon({
  name,
  size = 32,
  className,
  title,
}: {
  name: XpIconName;
  size?: number;
  className?: string;
  title?: string;
}) {
  const classNameValue = className ? `xp-icon ${className}` : "xp-icon";
  return (
    <img
      className={classNameValue}
      src={assetUrl(`xp-icons/${ICON_ASSETS[name]}`)}
      width={size}
      height={size}
      alt={title ?? ""}
      aria-hidden={title ? undefined : true}
      draggable={false}
    />
  );
}
