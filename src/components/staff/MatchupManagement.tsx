import { useEffect, useState } from "react";
import { toast } from "@/hooks/use-toast";
import { useFetch, useAsync } from "@/hooks/useFetch";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { api, qs } from "@/lib/api";
import { SectionTitle, SectionHeader } from "@/components/paper/paper";
import UserAvatar from "@/components/UserAvatar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { ConfirmDeleteDialog } from "@/components/ui/ConfirmDeleteDialog";
import { useCrudDelete } from "@/hooks/useCrudDelete";
import { useSeasonFilter } from "@/hooks/useSeasonFilter";
import { statusLabel, statusVariant, MATCHUP_STATUS_META } from "@/lib/status";
import type { PlayerMatchup, PlayerStub } from "@/lib/types";
import SeasonSelect from "@/components/staff/SeasonSelect";
import { PlayerSelect } from "@/components/staff/PlayerSelect";
import { twoPlayersReady } from "@/components/staff/playerUtils";
import { EmptyHint } from "@/components/staff/EmptyHint";

const STATUS_OPTIONS = Object.entries(MATCHUP_STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export default function MatchupManagement() {
  const { data, loading, error, load } = useFetch<PlayerMatchup[]>(() => api.get("/api/matchups"));
  const players = useFetch<PlayerStub[]>(() =>
    api.get("/api/players" + qs({ status: "approved" })),
  );
  const {
    season,
    setSeason,
    options: seasonOptions,
    filtered: matchups,
    current: currentSeason,
    all,
  } = useSeasonFilter(data, (m) => m.season);
  // 原有行为：默认跟随当前赛季，只有用户手动切换后才保留其选择
  const [seasonPicked, setSeasonPicked] = useState(false);
  useEffect(() => {
    if (!seasonPicked && currentSeason) setSeason(currentSeason);
  }, [currentSeason, seasonPicked, setSeason]);
  const activeSeason = season === all ? "all" : season;
  const onSeasonChange = (v: string) => {
    setSeasonPicked(true);
    setSeason(v === "all" ? all : v);
  };

  const [createOpen, setCreateOpen] = useState(false);
  const [p1, setP1] = useState("");
  const [p2, setP2] = useState("");
  const [newSeason, setNewSeason] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PlayerMatchup | null>(null);
  const patch = useAsync<PlayerMatchup>();

  const { busy: delBusy, remove: removeMatchup } = useCrudDelete({
    endpoint: (id) => `/api/matchups/${id}`,
    okTitle: "对战已删除",
    failTitle: "删除失败",
    onDeleted: () => {
      void load();
    },
  });

  const playerList = players.data ?? [];
  const playerById = (id: string) => playerList.find((p) => p.osuId === id);
  const resetCreateForm = () => {
    setP1("");
    setP2("");
    setNewSeason("");
  };

  const createMatchup = async () => {
    if (!twoPlayersReady(p1, p2)) {
      toast({ title: "请选择两名不同选手" });
      return;
    }
    setBusy(true);
    const a = playerById(p1);
    const b = playerById(p2);
    const res = await api.post("/api/matchups", {
      player1OsuId: p1,
      player1Username: a?.username ?? "",
      player2OsuId: p2,
      player2Username: b?.username ?? "",
      season: newSeason || currentSeason || undefined,
    });
    setBusy(false);
    if (res.ok) {
      toast({ title: "对战已创建" });
      setCreateOpen(false);
      resetCreateForm();
      void load();
    } else {
      toast({ variant: "destructive", title: "创建失败" });
    }
  };

  /** 把对战改到另一个赛季 */
  const changeSeason = async (m: PlayerMatchup, season: string) => {
    if (!season || season === (m.season ?? "").toLowerCase()) return;
    const res = await api.patch(`/api/matchups/${m.id}`, { season });
    if (res.ok) {
      toast({ title: "对战赛季已更新" });
      void load();
    } else {
      toast({ variant: "destructive", title: "赛季更新失败" });
    }
  };

  const updateStatus = async (m: PlayerMatchup, status: string) => {
    const res = await patch.run(() => api.patch(`/api/matchups/${m.id}`, { status }));
    if (res?.ok) {
      toast({ title: "状态已更新" });
      void load();
    } else {
      toast({ variant: "destructive", title: "状态更新失败" });
    }
  };

  if (loading) return <LoadingBlock label="加载对战列表…" />;
  if (error || !data) return <ErrorBlock message={error || "没有数据"} onRetry={load} />;

  return (
    <div>
      <SectionHeader className="mb-6 gap-4">
        <SectionTitle className="mb-0">比赛对战</SectionTitle>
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
              <Button variant="primary">新建对战</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>新建对战</DialogTitle>
                <DialogDescription>从已过审选手中选择两名选手。</DialogDescription>
              </DialogHeader>
              <div className="grid gap-3">
                <PlayerSelect
                  players={playerList}
                  value1={p1}
                  onChange1={setP1}
                  value2={p2}
                  onChange2={setP2}
                />
                <div className="grid gap-1.5">
                  <Label>赛季</Label>
                  <SeasonSelect
                    value={newSeason || currentSeason}
                    onChange={setNewSeason}
                    options={seasonOptions}
                    className="w-full"
                  />
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="outline">取消</Button>
                </DialogClose>
                <Button variant="primary" onClick={createMatchup} disabled={busy}>
                  {busy ? "创建中…" : "创建"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </SectionHeader>

      {matchups.length === 0 ? (
        <EmptyHint>{activeSeason === "all" ? "还没有对战。" : "当前赛季还没有对战。"}</EmptyHint>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {matchups.map((m) => (
            <Card key={m.id} className="p-5">
              <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-(--pc-border) pb-3">
                <div className="flex flex-wrap items-center gap-1.5 text-sm">
                  <UserAvatar
                    username={m.player1Username}
                    osuId={m.player1OsuId}
                    className="h-8 w-8 shrink-0 border-2 border-(--pc-border) bg-(--pc-paper) object-cover"
                    fallbackClassName="bg-pc-yellow/30 text-xs font-bold text-(--pc-ink)"
                    uppercase
                  />
                  <span className="font-bold text-pc-primary">{m.player1Username || "?"}</span>
                  <span className="mx-0.5 rounded-[3px_3px_8px_3px] border-2 border-(--pc-border) bg-(--pc-white) px-1.5 py-0.5 text-[10px] font-black tracking-wide text-(--pc-faint) uppercase">
                    VS
                  </span>
                  <span className="font-bold text-pc-blue">{m.player2Username || "?"}</span>
                  <UserAvatar
                    username={m.player2Username}
                    osuId={m.player2OsuId}
                    className="h-8 w-8 shrink-0 border-2 border-(--pc-border) bg-(--pc-paper) object-cover"
                    fallbackClassName="bg-pc-yellow/30 text-xs font-bold text-(--pc-ink)"
                    uppercase
                  />
                </div>
                <Badge variant={statusVariant("matchup", m.status)} className="shrink-0">
                  {statusLabel("matchup", m.status)}
                </Badge>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Label className="mr-1 text-xs text-(--pc-faint)">状态</Label>
                <Select value={m.status} onValueChange={(v) => updateStatus(m, v)}>
                  <SelectTrigger className="h-9 w-32">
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
                <Label className="ml-2 text-xs text-(--pc-faint)">赛季</Label>
                <SeasonSelect
                  value={(m.season ?? "").toLowerCase()}
                  onChange={(v) => void changeSeason(m, v)}
                  options={seasonOptions}
                  className="h-9 w-24"
                />
                <Button
                  variant="destructive"
                  size="sm"
                  className="ml-auto"
                  onClick={() => setDeleteTarget(m)}
                >
                  删除
                </Button>
                <ConfirmDeleteDialog
                  open={deleteTarget?.id === m.id}
                  onOpenChange={(o) => !o && setDeleteTarget(null)}
                  title="删除对战"
                  description={`确定删除「${m.player1Username} vs ${m.player2Username}」？此操作不可撤销。`}
                  busy={delBusy !== null}
                  onConfirm={() => {
                    void removeMatchup(m.id).then(() => setDeleteTarget(null));
                  }}
                />
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
