import { useMemo, useState } from "react";
import { Search, BadgeCheck, Check, MoreHorizontal, Users, Trash2 } from "lucide-react";
import { useFetch } from "@/hooks/useFetch";
import { LoadingBlock, ErrorBlock } from "@/components/paper/feedback";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { copyText } from "@/lib/notify";
import { SectionTitle } from "@/components/paper/paper";
import { PaperTable, Thead, Th } from "@/components/paper/table";
import UserAvatar from "@/components/UserAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuGroup,
} from "@/components/ui/context-menu";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmDeleteDialog } from "@/components/ui/ConfirmDeleteDialog";
import { useCrudDelete } from "@/hooks/useCrudDelete";
import { formatDate, mapLimit } from "@/lib/utils";
import { REG_STATUS_OPTIONS, REG_STATUS_VARIANT, REG_STATUS_LABEL } from "@/lib/types";
import type { AdminUserStub } from "@/lib/types";

const GROUP_OPTIONS = [
  { value: "all", label: "全部分组" },
  { value: "player", label: "玩家" },
  { value: "admin", label: "管理员" },
];

export default function UserManagement() {
  const { data, loading, error, load } = useFetch<AdminUserStub[]>(() =>
    api.get("/api/admin/users"),
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminUserStub | null>(null);
  const [resetTargets, setResetTargets] = useState<AdminUserStub[] | null>(null);
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [seasonFilter, setSeasonFilter] = useState("all");

  const groupVariant = (g: string) => (g === "admin" ? "primary" : "teal");

  const allSeasons = useMemo(() => {
    const set = new Set<string>();
    for (const u of data ?? []) for (const s of u.season ?? []) set.add(s);
    return Array.from(set).sort();
  }, [data]);

  const run = async (action: string, fn: () => Promise<{ ok: boolean }>) => {
    setBusy(action);
    const res = await fn();
    setBusy(null);
    if (res.ok) {
      toast({ title: "操作成功" });
      void load();
    } else {
      toast({ variant: "destructive", title: "操作失败" });
    }
  };

  const approve = (u: AdminUserStub) =>
    run(`approve-${u.osuId}`, () => api.post(`/api/admin/users/${u.osuId}/approve`));

  const setGroup = (u: AdminUserStub, group: "player" | "admin") =>
    run(`group-${u.osuId}`, () => api.patch(`/api/admin/users/${u.osuId}`, { userGroup: group }));

  const setStatus = (u: AdminUserStub, status: string) =>
    run(`status-${u.osuId}`, () =>
      api.patch(`/api/admin/users/${u.osuId}`, { registrationStatus: status }),
    );

  // osuId 是字符串，useCrudDelete 的 id 用列表下标承载，映射回 osuId 发请求
  const userOsuIds = useMemo(() => (data ?? []).map((u) => u.osuId), [data]);
  const { busy: delBusy, remove: removeUser } = useCrudDelete({
    endpoint: (id) => `/api/admin/users/${userOsuIds[id]}`,
    okTitle: "用户已删除",
    failTitle: "删除失败",
    onDeleted: () => {
      void load();
    },
  });

  const batchResetStatus = async () => {
    const list = resetTargets ?? [];
    if (list.length === 0) return;
    setBusy("batch-reset");
    // 限制并发，避免一次性打爆后端
    const results = await mapLimit(list, 5, (u) =>
      api.patch(`/api/admin/users/${u.osuId}`, { registrationStatus: "not_registered" }),
    );
    const ok = results.filter((r) => r.ok).length;
    setBusy(null);
    toast(
      ok === list.length
        ? { title: `已将 ${list.length} 人改为未报名` }
        : { variant: "destructive", title: `部分操作失败（成功 ${ok}/${list.length}）` },
    );
    setResetTargets(null);
    void load();
  };

  const filtered = useMemo(() => {
    const list = data ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((u) => {
      if (groupFilter !== "all" && u.userGroup !== groupFilter) return false;
      if (seasonFilter !== "all" && !(u.season ?? []).includes(seasonFilter)) return false;
      if (!q) return true;
      return (
        u.username?.toLowerCase().includes(q) ||
        u.osuId?.toLowerCase().includes(q) ||
        u.qq?.toLowerCase().includes(q) ||
        u.userGroup?.toLowerCase().includes(q)
      );
    });
  }, [data, search, groupFilter, seasonFilter]);

  if (loading) return <LoadingBlock label="加载用户中…" />;
  if (error || !data) return <ErrorBlock message={error || "没有数据"} onRetry={load} />;

  return (
    <div>
      <SectionTitle>注册用户</SectionTitle>

      {/* 搜索与筛选 */}
      <div className="paper-toolbar mt-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-(--pc-faint)" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索用户名 / osuId / QQ / 分组…"
            className="w-72 pl-9"
          />
        </div>
        <Select value={seasonFilter} onValueChange={setSeasonFilter}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">全部赛季</SelectItem>
            {allSeasons.map((s) => (
              <SelectItem key={s} value={s}>
                {s}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={groupFilter} onValueChange={setGroupFilter}>
          <SelectTrigger className="w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {GROUP_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="text-xs text-(--pc-faint)">
          共 {data.length} 人 · 筛选出 {filtered.length} 人
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setResetTargets(filtered)}
          disabled={busy !== null || filtered.length === 0}
        >
          {busy === "batch-reset" ? "处理中…" : `将当前筛选的 ${filtered.length} 人改为未报名`}
        </Button>
      </div>

      <PaperTable minWidth={940} className="mt-4">
        <Thead>
          <tr>
            <Th>用户</Th>
            <Th>osuId</Th>
            <Th>QQ</Th>
            <Th>分组</Th>
            <Th>报名状态</Th>
            <Th>注册时间</Th>
            <Th className="text-right">操作</Th>
          </tr>
        </Thead>
        <tbody>
          {filtered.length === 0 && (
            <tr>
              <td colSpan={7} className="px-4 py-8 text-center text-sm text-(--pc-faint)">
                没有匹配的用户
              </td>
            </tr>
          )}
          {filtered.map((u) => {
            const regStatus = u.registrationStatus ?? "not_registered";
            return (
              <ContextMenu key={u.osuId}>
                <ContextMenuTrigger asChild>
                  <tr className="cursor-context-menu border-b border-(--pc-border) last:border-0">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <UserAvatar
                          username={u.username}
                          avatarUrl={u.avatarUrl}
                          osuId={u.osuId}
                          className="h-8 w-8"
                        />
                        <span className="font-bold text-(--pc-ink)">{u.username}</span>
                      </div>
                    </td>
                    <td
                      className="cursor-pointer px-4 py-3 font-mono text-xs text-(--pc-slate) transition-colors hover:text-pc-primary"
                      title="点击复制 osuId"
                      onClick={() => void copyText(u.osuId, "osuId")}
                    >
                      {u.osuId}
                    </td>
                    <td
                      className="cursor-pointer px-4 py-3 font-mono text-xs text-(--pc-slate) transition-colors hover:text-pc-primary"
                      title={u.qq ? "点击复制 QQ" : undefined}
                      onClick={() => u.qq && void copyText(u.qq, "QQ")}
                    >
                      {u.qq || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={groupVariant(u.userGroup)}>{u.userGroup}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={REG_STATUS_VARIANT[regStatus] ?? "outline"}>
                        {REG_STATUS_LABEL[regStatus] ?? regStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-(--pc-slate)">{formatDate(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-(--pc-slate)"
                            aria-label={`更多操作：${u.username}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          {regStatus !== "approved" && (
                            <DropdownMenuItem onSelect={() => approve(u)} disabled={busy !== null}>
                              <BadgeCheck className="mr-2 h-4 w-4 text-pc-teal" />
                              通过审核
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          {REG_STATUS_OPTIONS.map((o) => (
                            <DropdownMenuItem
                              key={o.value}
                              onSelect={() => setStatus(u, o.value)}
                              disabled={busy !== null}
                            >
                              {regStatus === o.value ? (
                                <Check className="mr-2 h-4 w-4 text-pc-primary" />
                              ) : (
                                <span className="mr-2 w-4" />
                              )}
                              {o.label}
                            </DropdownMenuItem>
                          ))}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() =>
                              setGroup(u, u.userGroup === "admin" ? "player" : "admin")
                            }
                            disabled={busy !== null}
                          >
                            <Users className="mr-2 h-4 w-4 text-pc-blue" />
                            设为{u.userGroup === "admin" ? "玩家" : "管理员"}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => setDeleteTarget(u)}
                            className="text-pc-primary"
                          >
                            <Trash2 className="mr-2 h-4 w-4" />
                            删除
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                </ContextMenuTrigger>
                <ContextMenuContent className="w-52">
                  {regStatus !== "approved" && (
                    <ContextMenuItem onSelect={() => approve(u)} disabled={busy !== null}>
                      <BadgeCheck className="mr-2 h-4 w-4 text-pc-teal" />
                      通过审核
                    </ContextMenuItem>
                  )}
                  <ContextMenuSeparator />
                  <ContextMenuGroup>
                    {REG_STATUS_OPTIONS.map((o) => (
                      <ContextMenuItem
                        key={o.value}
                        onSelect={() => setStatus(u, o.value)}
                        disabled={busy !== null}
                      >
                        {regStatus === o.value ? (
                          <Check className="mr-2 h-4 w-4 text-pc-primary" />
                        ) : (
                          <span className="mr-2 w-4" />
                        )}
                        {o.label}
                      </ContextMenuItem>
                    ))}
                  </ContextMenuGroup>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    onSelect={() => setGroup(u, u.userGroup === "admin" ? "player" : "admin")}
                    disabled={busy !== null}
                  >
                    <Users className="mr-2 h-4 w-4 text-pc-blue" />
                    设为{u.userGroup === "admin" ? "玩家" : "管理员"}
                  </ContextMenuItem>
                  <ContextMenuSeparator />
                  <ContextMenuItem
                    className="text-pc-primary focus:text-pc-primary"
                    onSelect={() => setDeleteTarget(u)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    删除
                  </ContextMenuItem>
                </ContextMenuContent>
                <ConfirmDeleteDialog
                  open={deleteTarget?.osuId === u.osuId}
                  onOpenChange={(o) => !o && setDeleteTarget(null)}
                  title="删除用户"
                  description={`确定删除用户「${u.username}」吗？此操作不可撤销。`}
                  busy={delBusy !== null}
                  onConfirm={() => {
                    void removeUser(userOsuIds.indexOf(u.osuId)).then(() => setDeleteTarget(null));
                  }}
                />
              </ContextMenu>
            );
          })}
        </tbody>
      </PaperTable>

      <ConfirmDeleteDialog
        open={resetTargets !== null}
        onOpenChange={(open) => {
          if (!open) setResetTargets(null);
        }}
        title="批量重置报名状态"
        description={
          <>
            将把当前筛选出的 <strong>{resetTargets?.length ?? 0}</strong>{" "}
            名用户的报名状态改为「未报名」。此操作不可撤销。
          </>
        }
        confirmText="确认重置"
        busyText="处理中…"
        busy={busy === "batch-reset"}
        onConfirm={() => void batchResetStatus()}
      />
    </div>
  );
}
