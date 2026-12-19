/**
 * 与 astracup-backend 对接的最小类型集合（字段为 camelCase，与后端 to_json 一致）。
 * 完整定义见旧项目 astarcup-rewireweb/src/lib/types.ts。
 */

export interface OsuCover {
  customUrl?: string;
  url?: string;
}

export interface SessionUser {
  id: number;
  osuId: string;
  username: string;
  registeredAt: string | null;
  avatarUrl: string | null;
  pp?: number | null;
  globalRank?: number | null;
  countryRank?: number | null;
  country?: string | null;
  userGroup: string;
  registrationStatus: string;
  season?: string[] | null;
  cover?: OsuCover | null;
  /** g0v0 私服绑定 */
  guServerUserId?: string | null;
  guServerUsername?: string | null;
  /** g0v0 绑定时间（仅 /api/auth/me 返回） */
  guServerBindAt?: string | null;
  g0v0Bound?: boolean;
  qq?: string | null;
  accuracy?: number | null;
  stamina?: number | null;
  firstSight?: number | null;
  strategy?: number | null;
  experience?: number | null;
  customKey?: string | null;
  customValue?: number | null;
}

export interface Permissions {
  isplayer: boolean;
  isadmin: boolean;
}

export interface AuthMe {
  user: SessionUser | null;
  permissions: Permissions | null;
}

export interface SeasonInfo {
  name: string;
  status: string;
}

export interface Settings {
  tournament_name?: string;
  max_pp_for_registration?: string;
  min_pp_for_registration?: string;
  current_season?: string;
  current_season_stage?: string;
  registration_enabled?: string | boolean;
  mappool_visible?: string | boolean;
  use_gv0?: string | boolean;
  seasons?: Record<string, SeasonInfo>;
  availableSeasons?: { value: string; label: string; status?: string }[];
  [key: string]: unknown;
}

export interface NewsItem {
  id: number;
  slug: string;
  title: string;
  description: string;
  /** YYYY-MM-DD */
  date: string;
  published: boolean;
  updatedAt?: string;
}

export interface NewsDetail extends NewsItem {
  content: string;
  createdAt?: string;
}

export interface MatchRoom {
  id: number;
  roomName: string;
  roundNumber: number;
  matchDate: string | null;
  matchTime: string | null;
  matchNumber: number;
  maxParticipants: number;
  status: string;
  description?: string | null;
  season?: string | null;
  claimed?: boolean;
  schedules?: MatchSchedule[];
  scheduleIds?: number[];
  scoresCount?: number;
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface MatchSchedule {
  id: number;
  roomId: number | null;
  player1OsuId: string | null;
  player1Username: string | null;
  player2OsuId: string | null;
  player2Username: string | null;
  season?: string | null;
  redScore: number | null;
  blueScore: number | null;
  status: string;
  replayLink?: string | null;
  matchLink?: string | null;
  streamLink?: string | null;
  room?: MatchRoom | null;
}

export interface SeasonRule {
  season: string;
  content: string;
  updatedAt?: string;
}

export interface MapSelection {
  id: number;
  beatmapId: number;
  beatmapsetId: number | null;
  title: string;
  title_unicode?: string | null;
  artist?: string | null;
  artist_unicode?: string | null;
  version: string;
  creator?: string | null;
  starRating: number | null;
  bpm: number | null;
  totalLength: number | null;
  modGroup: string | null;
  modPosition?: number | string | null;
  /** osu! 标准 mod 数组，形状参照 OsuModsEntries.json */
  modRawJson?: RawMod[] | null;
  season?: string | null;
  category?: string | null;
  url?: string | null;
  coverUrl?: string | null;
  approved: boolean;
  padding?: boolean;
  isCustome?: boolean;
  isOrigin?: boolean;
  maxCombo?: number | null;
  ar?: number | null;
  cs?: number | null;
  od?: number | null;
  hp?: number | null;
  comment?: string | null;
  selectedBy?: string | null;
  selectedByUsername?: string | null;
  selectedByAvatar?: string | null;
  selectedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  /** 后端按 MOD 换算后的属性（含物件数） */
  moddedStats?: {
    totalHitObjects?: number | null;
    [key: string]: unknown;
  } | null;
}

export interface MapComment {
  id: number;
  mapSelectionId: number;
  userId: string;
  username: string;
  avatarUrl?: string | null;
  comment: string;
  createdAt?: string;
  updatedAt?: string;
}

/** osu! 标准 mod 条目（参照 OsuModsEntries.json） */
export interface RawMod {
  acronym: string;
  settings?: Record<string, unknown>;
}

export interface ModdedStats {
  ar?: number;
  cs?: number;
  od?: number;
  hp?: number;
  starRating?: number;
  bpm?: number;
  totalLength?: number;
  totalHitObjects?: number | null;
  [key: string]: unknown;
}

export const MODS_ORDER: readonly string[] = ["NM", "HD", "HR", "DT", "FM", "LZ", "TB"];

export interface StaffMember {
  id: number;
  osuId: string;
  name: string;
  avatarUrl: string;
  coverUrl: string;
  category: string;
  position: string;
  sortOrder: number;
}

export interface BeatmapInfo {
  id: number;
  beatmapsetId: number | null;
  title: string;
  title_unicode?: string | null;
  artist?: string | null;
  version: string;
  creator?: string | null;
  star_rating: number | null;
  bpm: number | null;
  total_length: number | null;
  maxCombo?: number | null;
  ar?: number | null;
  cs?: number | null;
  od?: number | null;
  hp?: number | null;
  url?: string | null;
  cover_url?: string | null;
}

export interface ModStatsResult {
  modStats: {
    ar: number;
    cs: number;
    od: number;
    hp: number;
    starRating: number;
    bpm: number;
    totalLength: number;
    maxCombo: number;
    totalHitObjects: number;
    [key: string]: unknown;
  };
  mods: string;
}

export interface NextMatch {
  id: number;
  opponent: { osuId: string; username: string; avatarUrl?: string | null };
  status: string;
  room?: MatchRoom | null;
}

export interface BotBinding {
  id: number;
  platform: string;
  platformUserId: string;
  osuId: string;
  displayName?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface BotBindCode {
  code: string;
  expiresAt: string;
  ttlMinutes: number;
  command: string;
}

export const CATEGORY_OPTIONS: { value: string; label: string }[] = [
  { value: "qualification", label: "QUA" },
  { value: "ro16", label: "RO16" },
  { value: "quarterfinals", label: "QF" },
  { value: "semifinals", label: "SF" },
  { value: "finals", label: "F" },
  { value: "grandfinals", label: "GF" },
];

export const CATEGORY_LABEL: Record<string, string> = Object.fromEntries(
  CATEGORY_OPTIONS.map((c) => [c.value, c.label]),
);

export const STAGE_TO_CATEGORY: Record<string, string> = {
  qua: "qualification",
  ro16: "ro16",
  qf: "quarterfinals",
  sf: "semifinals",
  f: "finals",
  gf: "grandfinals",
};

export const REG_STATUS_LABEL: Record<string, string> = {
  not_registered: "未报名",
  registered: "待审核",
  approved: "已通过",
};

export const SCHEDULE_STATUS_LABEL: Record<string, string> = {
  pending: "待确认",
  confirmed: "已确认",
  completed: "已完成",
  cancelled: "已取消",
};

/** 根据赛季 id 取显示名（设置里没有时退回原始 id） */
export function seasonLabel(settings: Settings | null | undefined, id?: string | null): string {
  if (!id) return "";
  const s = settings?.seasons?.[id];
  return (s && s.name) || id;
}

/** 赛季下拉选项：settings.seasons + availableSeasons */
export function seasonOptions(
  settings: Settings | null | undefined,
  seen?: (string | null | undefined)[],
  sort = false,
): { value: string; label: string; status?: string }[] {
  const map = new Map<string, { value: string; label: string; status?: string }>();
  for (const [id, s] of Object.entries(settings?.seasons ?? {})) {
    map.set(id.toLowerCase(), { value: id, label: s?.name || id, status: s?.status });
  }
  for (const s of settings?.availableSeasons ?? []) {
    if (!map.has(s.value.toLowerCase())) map.set(s.value.toLowerCase(), s);
  }
  for (const raw of seen ?? []) {
    const v = (raw ?? "").trim().toLowerCase();
    if (v && !map.has(v)) map.set(v, { value: v, label: v.toUpperCase() });
  }
  const list = Array.from(map.values());
  return sort
    ? list.sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true }))
    : list;
}

export interface NewsInput {
  slug: string;
  title: string;
  description: string;
  date: string;
  content: string;
  published: boolean;
}

export interface AdminUserStub {
  osuId: string;
  username: string;
  avatarUrl?: string | null;
  userGroup: string;
  registrationStatus?: string;
  season?: string[] | null;
  qq?: string | null;
  createdAt?: string;
}

export interface SeasonPlayerStat {
  totalRegistrations: number;
  approvedPlayers: number;
  unapprovedPlayers: number;
  replayCount: number;
}

export interface SeasonMappoolStat {
  category: string;
  label: string;
  avgStarRating: number;
  avgStarRatingTesting: number;
  avgStarRatingPending: number;
  avgLength: number;
  avgLengthTesting: number;
  avgLengthPending: number;
  avgAr: number;
  avgArTesting: number;
  avgArPending: number;
  avgCs: number;
  avgCsTesting: number;
  avgCsPending: number;
  avgOd: number;
  avgOdTesting: number;
  avgOdPending: number;
  avgHp: number;
  avgHpTesting: number;
  avgHpPending: number;
  avgBpm: number;
  avgBpmTesting: number;
  avgBpmPending: number;
  avgMaxCombo: number;
  avgMaxComboTesting: number;
  avgMaxComboPending: number;
  count: number;
  testingCount: number;
  pendingCount: number;
}

export interface StaffStats {
  approvedPlayers: number;
  matchRooms: number;
  mappoolSeasons: number;
  replayCount: number;
  totalRegistrations: number;
  totalSchedules: number;
  seasonMappoolStats: Record<string, SeasonMappoolStat[]>;
  seasonStats: Record<string, SeasonPlayerStat>;
  tournamentSettings: {
    currentSeason: string;
    currentSeasonStage: string;
    minPp: number;
    maxPp: number;
    registrationEnabled: boolean;
    mappoolVisible: boolean;
    adminCount: number;
  };
}

export interface ScheduledTask {
  name: string;
  title: string;
  enabled: boolean;
  intervalSecs: number;
  startTime: string;
  runAmount: number;
  params: Record<string, unknown>;
  lastRunAt: string | null;
  lastRunNote: string;
}

export interface PlayerMatchup {
  id: number;
  roomId: number | null;
  player1OsuId: string;
  player1Username: string;
  player2OsuId: string;
  player2Username: string;
  status: string;
  season?: string | null;
  createdAt?: string;
  updatedAt?: string;
  room?: MatchRoom | null;
}

export interface StaffRoomAssignment {
  id: number;
  roomId: number;
  staffOsuId: string;
  staffUsername: string;
  role: string;
  createdAt?: string;
  updatedAt?: string;
  room?: MatchRoom | null;
}
