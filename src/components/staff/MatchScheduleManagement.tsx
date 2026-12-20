import { useEffect, useMemo, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useFetch } from "@/hooks/useFetch";
import { useObjectState } from "@/hooks/useObjectState";
import { useSeasonFilter } from "@/hooks/useSeasonFilter";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { api, qs } from "@/lib/api";
import { SectionTitle, SectionHeader } from "@/components/paper/paper";
import { PaperTable, Thead, Th } from "@/components/paper/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogClose,
  DialogFooter,
} from "@/components/ui/dialog";
import { statusLabel, statusVariant, SCHEDULE_STATUS_META } from "@/lib/status";
import { useSeasonOptions } from "@/lib/seasons";
import { wallClockParts } from "@/lib/utils";
import type { MatchRoom, MatchSchedule, PlayerStub } from "@/lib/types";
import SeasonSelect from "@/components/staff/SeasonSelect";
import { PlayerSelect } from "@/components/staff/PlayerSelect";
import { twoPlayersReady } from "@/components/staff/playerUtils";
import { EmptyHint } from "@/components/staff/EmptyHint";

const STATUS_OPTIONS = Object.entries(SCHEDULE_STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

/** 后端把本地墙钟时间按 UTC 序列化（+00:00），按 +8 墙钟取原始组件展示 */
function wallClock(iso?: string | null): string {
  const p = wallClockParts(iso);
  if (!p) return "—";
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

/** 赛程所属赛季：自身没有时跟随房间 */
const seasonOfSchedule = (s: MatchSchedule) => (s.season ?? s.room?.season ?? "").toLowerCase();

type EditForm = {
  red: string;
  blue: string;
  season: string;
  link: string;
  stream: string;
  replay: string;
  status: string;
};

const EMPTY_EDIT: EditForm = {
  red: "",
  blue: "",
  season: "",
  link: "",
  stream: "",
  replay: "",
  status: "pending",
};

export default function MatchScheduleManagement() {
  const { data, loading, error, load } = useFetch<MatchSchedule[]>(() => api.get("/api/schedules"));
  const rooms = useFetch<MatchRoom[]>(() => api.get("/api/rooms"));
  const players = useFetch<PlayerStub[]>(() =>
    api.get("/api/players" + qs({ status: "approved" })),
  );
  const {
    season,
    setSeason,
    options,
    filtered: seasonSchedules,
    current: currentSeason,
    all,
  } = useSeasonFilter(data, seasonOfSchedule);
  // 赛季过滤后仍按房间比赛时间倒序（晚的在前）
  const schedules = useMemo(
    () =>
      [...seasonSchedules].sort((a, b) =>
        (b.room?.matchTime ?? "").localeCompare(a.room?.matchTime ?? ""),
      ),
    [seasonSchedules],
  );
  // 原有行为：默认跟随当前赛季，手动切换后保留用户选择
  const [seasonPicked, setSeasonPicked] = useState(false);
  useEffect(() => {
    if (!seasonPicked && currentSeason) setSeason(currentSeason);
  }, [currentSeason, seasonPicked, setSeason]);
  const activeSeason = season === all ? "all" : season;
  const onSeasonChange = (v: string) => {
    setSeasonPicked(true);
    setSeason(v === "all" ? all : v);
  };
  // 选项仍合并房间赛季（房间可能还没有赛程）
  const roomSeasonOptions = useSeasonOptions((rooms.data ?? []).map((r) => r.season));
  const seasonOptions = useMemo(() => {
    const byValue = new Map(options.map((o) => [o.value, o]));
    for (const o of roomSeasonOptions) if (!byValue.has(o.value)) byValue.set(o.value, o);
    return Array.from(byValue.values());
  }, [options, roomSeasonOptions]);

  /** 创建赛程时只列出当前筛选赛季的房间 */
  const roomChoices = useMemo(() => {
    const list = rooms.data ?? [];
    if (activeSeason === "all") return list;
    return list.filter((r) => (r.season ?? "").toLowerCase() === activeSeason);
  }, [rooms.data, activeSeason]);

  const [createOpen, setCreateOpen] = useState(false);
  const [roomId, setRoomId] = useState("");
  const [r1, setR1] = useState("");
  const [r2, setR2] = useState("");
  const [createBusy, setCreateBusy] = useState(false);
  const resetCreateForm = () => {
    setRoomId("");
    setR1("");
    setR2("");
  };

  const [editTarget, setEditTarget] = useState<MatchSchedule | null>(null);
  const [editForm, setEditForm, setEditField] = useObjectState<EditForm>(EMPTY_EDIT);
  const setEdit = (k: keyof EditForm, v: string) => setEditField(k)(v);
  const [saving, setSaving] = useState(false);

  const playerList = players.data ?? [];

  const create = async () => {
    if (!roomId || !twoPlayersReady(r1, r2)) {
      toast({ title: "请选择房间与两名不同选手" });
      return;
    }
    setCreateBusy(true);
    const a = playerList.find((p) => p.osuId === r1);
    const b = playerList.find((p) => p.osuId === r2);
    const res = await api.post("/api/schedules", {
      is_admin_create: true,
      roomId: Number(roomId),
      player1_osuId: r1,
      player1_username: a?.username ?? "",
      player2_osuId: r2,
      player2_username: b?.username ?? "",
    });
    setCreateBusy(false);
    if (res.ok) {
      toast({ title: "赛程已创建" });
      setCreateOpen(false);
      resetCreateForm();
      void load();
    } else {
      toast({ variant: "destructive", title: res.error.message || "创建失败" });
    }
  };

  const openEdit = (s: MatchSchedule) => {
    setEditTarget(s);
    setEditForm({
      red: s.redScore != null ? String(s.redScore) : "",
      blue: s.blueScore != null ? String(s.blueScore) : "",
      season: (s.season ?? s.room?.season ?? "").toLowerCase(),
      link: s.matchLink ?? "",
      stream: s.streamLink ?? "",
      replay: s.replayLink ?? "",
      status: s.status,
    });
  };

  const saveEdit = async () => {
    if (!editTarget) return;
    setSaving(true);
    const body = {
      season: editForm.season || undefined,
      clearSeason: !editForm.season,
      red_score: editForm.red === "" ? null : Number(editForm.red),
      blue_score: editForm.blue === "" ? null : Number(editForm.blue),
      match_link: editForm.link || null,
      stream_link: editForm.stream || null,
      replay_link: editForm.replay || null,
    };
    const res = await api.patch(`/api/schedules/${editTarget.id}/details`, body);
    let ok = res.ok;
    // 状态走独立接口，保证旧后端也能生效
    if (ok && editForm.status !== editTarget.status) {
      const r = await api.patch(`/api/schedules/${editTarget.id}`, { status: editForm.status });
      ok = r.ok;
    }
    setSaving(false);
    if (ok) {
      toast({ title: "赛程已更新" });
      setEditTarget(null);
      void load();
    } else {
      toast({ variant: "destructive", title: !res.ok ? res.error.message : "状态更新失败" });
    }
  };

  if (loading) return <LoadingBlock label="加载赛程中…" />;
  if (error || !data) return <ErrorBlock message={error || "没有数据"} onRetry={load} />;

  return (
    <div>
      <SectionHeader className="mb-6 gap-4">
        <SectionTitle className="mb-0">赛程安排</SectionTitle>
        <div className="flex items-center gap-2">
          <SeasonSelect
            value={activeSeason}
            onChange={onSeasonChange}
            options={seasonOptions}
            includeAll
            className="w-36"
          />
          <Dialog
            open={createOpen}
            onOpenChange={(open) => {
              setCreateOpen(open);
              if (!open) resetCreateForm();
            }}
          >
            <DialogTrigger asChild>
              <Button variant="primary">创建赛程</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>创建赛程</DialogTitle>
                <DialogDescription>选择房间与两名选手。</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3">
                <div className="grid gap-1.5">
                  <Label>房间</Label>
                  <Select value={roomId} onValueChange={setRoomId}>
                    <SelectTrigger>
                      <SelectValue placeholder="选择房间" />
                    </SelectTrigger>
                    <SelectContent>
                      {roomChoices.map((r) => (
                        <SelectItem key={r.id} value={String(r.id)}>
                          {r.roomName}
                          {r.season ? ` · ${r.season.toUpperCase()}` : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <PlayerSelect
                  players={playerList}
                  value1={r1}
                  onChange1={setR1}
                  value2={r2}
                  onChange2={setR2}
                  label1="选手一（红方）"
                  label2="选手二（蓝方）"
                />
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">取消</Button>
                </DialogClose>
                <Button variant="primary" onClick={create} disabled={createBusy}>
                  {createBusy ? "创建中…" : "创建"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </SectionHeader>

      {schedules.length === 0 ? (
        <EmptyHint>{activeSeason === "all" ? "还没有赛程。" : "当前赛季还没有赛程。"}</EmptyHint>
      ) : (
        <PaperTable minWidth={980}>
          <Thead>
            <tr>
              <Th>时间</Th>
              <Th>房间</Th>
              <Th>对阵</Th>
              <Th>比分</Th>
              <Th>赛季</Th>
              <Th>状态</Th>
              <Th className="text-right">操作</Th>
            </tr>
          </Thead>
          <tbody>
            {schedules.map((s) => {
              const room = s.room ?? null;
              const hasScore = s.redScore != null && s.blueScore != null;
              return (
                <tr
                  key={s.id}
                  className="border-b border-(--pc-border)/60 last:border-0 hover:bg-(--pc-paper)"
                >
                  <td className="whitespace-nowrap px-4 py-3 font-sans text-(--pc-slate)">
                    {wallClock(room?.matchTime ?? room?.matchDate)}
                  </td>
                  <td className="px-4 py-3 text-(--pc-ink)">{room?.roomName || "未分配房间"}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        hasScore && s.redScore! > s.blueScore!
                          ? "font-bold text-pc-primary"
                          : "text-pc-primary"
                      }
                    >
                      {s.player1Username || "?"}
                    </span>
                    <span className="mx-1.5 text-xs text-(--pc-faint)">vs</span>
                    <span
                      className={
                        hasScore && s.blueScore! > s.redScore!
                          ? "font-bold text-pc-blue"
                          : "text-pc-blue"
                      }
                    >
                      {s.player2Username || "?"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-sans font-bold text-(--pc-ink)">
                    {hasScore ? `${s.redScore} : ${s.blueScore}` : "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {s.season ? (
                      <Badge variant="outline">{s.season.toUpperCase()}</Badge>
                    ) : (
                      <span className="text-xs text-(--pc-faint)">未标注</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <Badge variant={statusVariant("schedule", s.status)}>
                      {statusLabel("schedule", s.status)}
                    </Badge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => openEdit(s)}>
                      编辑
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </PaperTable>
      )}

      {/* 编辑赛程 */}
      <Dialog open={editTarget !== null} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editTarget?.player1Username || "?"} vs {editTarget?.player2Username || "?"}
            </DialogTitle>
            <DialogDescription>
              房间：{editTarget?.room?.roomName || "未分配"} · 时间：
              {wallClock(editTarget?.room?.matchTime ?? editTarget?.room?.matchDate)}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label>红方比分</Label>
                <Input
                  type="number"
                  value={editForm.red}
                  onChange={(e) => setEdit("red", e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="grid gap-1.5">
                <Label>蓝方比分</Label>
                <Input
                  type="number"
                  value={editForm.blue}
                  onChange={(e) => setEdit("blue", e.target.value)}
                  placeholder="0"
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label>赛季</Label>
                {editForm.season && (
                  <button
                    type="button"
                    className="text-xs text-(--pc-faint) underline-offset-2 hover:text-pc-primary hover:underline"
                    onClick={() => setEdit("season", "")}
                  >
                    清除
                  </button>
                )}
              </div>
              <SeasonSelect
                value={editForm.season}
                onChange={(v) => setEdit("season", v)}
                options={seasonOptions}
                placeholder="未标注"
                className="w-full"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>比赛链接</Label>
              <Input
                value={editForm.link}
                onChange={(e) => setEdit("link", e.target.value)}
                placeholder="https://osu.ppy.sh/multiplayer/rooms/.../events"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>直播链接</Label>
              <Input
                value={editForm.stream}
                onChange={(e) => setEdit("stream", e.target.value)}
                placeholder="直播地址（可选）"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>回放链接</Label>
              <Input
                value={editForm.replay}
                onChange={(e) => setEdit("replay", e.target.value)}
                placeholder="回放地址（可选）"
              />
            </div>

            <div className="grid gap-1.5">
              <Label>状态</Label>
              <Select value={editForm.status} onValueChange={(v) => setEdit("status", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline">取消</Button>
            </DialogClose>
            <Button variant="primary" onClick={() => void saveEdit()} disabled={saving}>
              {saving ? "保存中…" : "保存"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
