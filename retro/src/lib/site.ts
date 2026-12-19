/** 站点级常量（站点名、外链、联系方式） */
const MAIN_URL =
  import.meta.env.VITE_MAIN_URL?.trim() ||
  (import.meta.env.DEV ? "http://localhost:5173/" : "/");

export const site = {
  name: "AstarCup",
  tagline: "星域来了，好急好急。",
  urls: {
    main: MAIN_URL,
    osu: "https://osu.ppy.sh",
    osuUser: (id: number | string) => `https://osu.ppy.sh/users/${id}`,
    osuBeatmap: (id: number | string) => `https://osu.ppy.sh/beatmaps/${id}`,
    osuAvatar: (id: number | string) => `https://a.ppy.sh/${id}`,
    sayobot: (id: number | string) => `https://dl.sayobot.cn/beatmaps/download/full/${id}`,
    remote: "https://rino.ink",
    g0v0: "https://lazer.g0v0.top/",
    g0v0Repo: "https://github.com/GooGuTeam/g0v0/",
    g0v0Avatar: (id: number | string) => `https://a.g0v0.top/${encodeURIComponent(String(id))}`,
    oppRepo: "https://github.com/osuplusplus/OPP",
  },
  contact: {
    qqGroup: "https://qm.qq.com/q/sFydxoQtaw",
    qqGroupNumber: "1072271422",
    bilibili: "https://space.bilibili.com/11872433",
    bilibiliLive: "https://live.bilibili.com/725565",
  },
  footer: {
    sinceYear: 2025,
    icp: "闽ICP备2026007493号-1",
    police: "闽公网安备35063002000143号",
  },
} as const;
